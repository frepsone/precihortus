// Account e sincronizzazione con Supabase.
// - Login con link via email (nessuna password).
// - All'avvio, quando torni sull'app e quando torna la rete: invia la coda, poi scarica i dati aggiornati.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';
import { DEF, S, canEdit, donePending, enqueueAll, hasAnyData, onChange, pendingCount, pendingEntries, replaceFromServer, resetLocal, siteRef } from './store.js';

export const enabled = !!(SUPABASE_URL && SUPABASE_KEY);
const sb = enabled ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

let user = null;
let busy = false, again = false;
let lastError = '';
let serverEmpty = false; // primo accesso: online non c'è ancora niente
let listeners = [];

export const getUser = () => user;
export const onSyncState = fn => { listeners.push(fn); };
const notify = () => listeners.forEach(fn => fn());

// Testo per la riga di stato in alto
export function syncText() {
  if (!enabled) return 'Dati salvati su questo dispositivo';
  const n = pendingCount();
  if (!user) return 'Dati solo su questo dispositivo · accedi da Impostazioni per sincronizzarli';
  if (lastError) return `Sincronizzazione non riuscita (${lastError})${n ? ` · ${n} modifiche in attesa` : ''}`;
  if (!navigator.onLine) return `Senza rete${n ? ` · ${n} modifiche da sincronizzare` : ' · dati salvati sul dispositivo'}`;
  if (busy) return 'Sincronizzazione…';
  if (n) return `${n} modifiche da sincronizzare`;
  return 'Sincronizzato';
}
// Avviso ben visibile quando ci sono modifiche non ancora salvate online
export function syncBar() {
  const n = pendingCount();
  const own = S.sites.find(x => x.id === S.site);
  if (own?.owner && !canEdit()) return `👁️ Terreno condiviso con te in sola lettura: puoi guardare tutto ma non modificare.`;
  if (!enabled || !n) return '';
  const m = n === 1 ? '1 modifica' : n + ' modifiche';
  if (!user) return `⚠️ ${m} solo su questo dispositivo. <a href="#impostazioni">Accedi</a> per salvarle online.`;
  if (!navigator.onLine) return `📴 Senza rete: ${m} in attesa. Partiranno da sole quando torna la connessione.`;
  if (lastError) return `⚠️ ${m} non sincronizzate (${lastError}). <button type="button" onclick="document.getElementById('accSync').click()">Riprova</button>`;
  return '';
}
export const needsUpload = () => !!user && serverEmpty && hasAnyData();

/* ---------- Conversione tra il formato dell'app e le tabelle ---------- */
// (le colonne "site" e "feat" vengono da supabase/03-terreni.sql)
// I terreni condivisi con me online stanno nei dati del proprietario: user_id e id del terreno sono i suoi.
const own = local => { const r = siteRef(local); return { user_id: r.owner || user.id, site: r.sid }; };
const toRow = {
  sites: x => { const o = own(x.id); return { user_id: o.user_id, id: o.site, name: x.name || '', props: x.props || {} }; },
  config: c => ({ ...own(c.site), beds: c.beds, len: c.len, wid: c.wid, y0: c.y0, slope: c.slope ?? null }),
  // "n" (piante) solo se c'è: serve la colonna di supabase/05-piante-per-coltura.sql
  plantings: p => ({ ...own(p.site), id: p.id, bed: +p.bed || 0, crop: p.crop, cv: p.cv || '', date: p.date, ...(p.n ? { n: p.n } : {}) }),
  map_features: f => ({ ...own(f.site), id: f.id, kind: f.kind, name: f.name || '', geom: f.geom, props: f.props || {} }),
  logs: l => ({
    ...own(l.site), feat: l.feat || null, id: l.id, date: l.date, bed: +l.bed || 0, type: l.job ? `${l.t}:${l.job}` : l.t, q: l.q == null || l.q === '' ? null : +l.q, note: l.note || '', ts: l.ts ?? null,
    // la posizione solo se c'è (servono le colonne di supabase/02-posizione-registro.sql)
    ...(l.lat != null ? { lat: l.lat, lon: l.lon, acc: l.acc ?? null } : {}),
    // coltura e kg venduti solo se ci sono (servono le colonne di supabase/04-produzione.sql)
    ...(l.crop ? { pid: l.pid || null, crop: l.crop, cv: l.cv || '' } : {}),
    ...(l.kg != null ? { kg: l.kg } : {}),
  }),
};
const fromPlanting = r => ({ k: 'p', site: r.site, id: r.id, bed: r.bed, crop: r.crop, cv: r.cv, date: r.date, ...(r.n ? { n: r.n } : {}) });
const fromFeature = r => ({ site: r.site, id: r.id, kind: r.kind, name: r.name, geom: r.geom, props: r.props || {} });
const fromLog = r => ({
  k: 'l', site: r.site, ...(r.feat ? { feat: r.feat } : {}), id: r.id, date: r.date, bed: r.bed, t: String(r.type).split(':')[0], ...(String(r.type).includes(':') ? { job: r.type.split(':')[1] } : {}), q: r.q == null ? null : Number(r.q), note: r.note, ts: r.ts == null ? undefined : Number(r.ts),
  ...(r.lat != null ? { lat: r.lat, lon: r.lon, acc: r.acc } : {}),
  ...(r.crop ? { pid: r.pid || '', crop: r.crop, cv: r.cv || '' } : {}),
  ...(r.kg != null ? { kg: Number(r.kg) } : {}),
});

// Supabase restituisce al massimo 1000 righe per volta: scarico a pagine.
async function fetchAll(table) {
  const out = [], step = 1000;
  for (let from = 0; ; from += step) {
    const { data, error } = await sb.from(table).select('*').order(table === 'config' ? 'site' : 'id').range(from, from + step - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < step) return out;
  }
}

/* ---------- Invio della coda ---------- */
async function flush() {
  const entries = pendingEntries();
  const key = { config: 'site', sites: 'id', plantings: 'id', logs: 'id', map_features: 'id' };
  for (const table of ['sites', 'config', 'plantings', 'logs', 'map_features']) {
    const mine = entries.filter(e => e.table === table);
    const ups = mine.filter(e => e.op === 'up'), dels = mine.filter(e => e.op === 'del');
    // a gruppi per proprietario: i miei dati e quelli di ogni terreno condiviso con me
    const owners = [...new Set(mine.map(e => e.o || null))];
    for (const o of owners) {
      const gu = ups.filter(e => (e.o || null) === o), gd = dels.filter(e => (e.o || null) === o);
      try {
        for (let i = 0; i < gu.length; i += 500) {
          const part = gu.slice(i, i + 500);
          const { error } = await sb.from(table).upsert(part.map(e => toRow[table](e.item)), { onConflict: 'user_id,' + key[table] });
          if (error) throw error;
          part.forEach(e => donePending(e.key, e.seq));
        }
        for (let i = 0; i < gd.length; i += 200) {
          const part = gd.slice(i, i + 200);
          // cancello solo nei dati di quel proprietario (gli id dei terreni non sono unici tra utenti)
          const ids = part.map(e => (table === 'sites' || table === 'config') ? (e.s || e.id) : e.id);
          const { error } = await sb.from(table).delete().eq('user_id', o || user.id).in(key[table], ids);
          if (error) throw error;
          part.forEach(e => donePending(e.key, e.seq));
        }
      } catch (e) {
        // terreno condiviso in cui non posso più scrivere (ruolo cambiato o tolto): scarto le modifiche
        if (o && (e.code === '42501' || /row-level security/i.test(e.message || ''))) {
          gu.concat(gd).forEach(x => donePending(x.key, x.seq));
          dropped = true;
        } else throw e;
      }
    }
  }
}

let dropped = false; // modifiche scartate perché il terreno è ora in sola lettura

/* ---------- Scaricamento dei dati ---------- */
// Chi partecipa ai terreni (tabella di supabase/06-condivisione.sql; se manca, niente condivisione)
async function fetchMembers() {
  const { data, error } = await sb.from('site_members').select('owner,site,email,role');
  return error ? [] : data;
}
async function pull() {
  const [sites, cfgRows, plantings, logs, features, mem] = await Promise.all([...['sites', 'config', 'plantings', 'logs', 'map_features'].map(fetchAll), fetchMembers()]);
  // id sul dispositivo: i miei terreni tengono il loro id, quelli condivisi diventano "proprietario/id"
  const me = user.id, mail = (user.email || '').toLowerCase();
  const loc = (uid, site) => uid === me ? site : uid + '/' + site;
  // "vuoto" = online non c'è ancora niente di MIO (i terreni condivisi con me non contano)
  serverEmpty = ![sites, cfgRows, plantings, logs, features].some(t => t.some(x => x.user_id === me));
  if (serverEmpty && hasAnyData()) return; // niente di mio online: tengo i dati del dispositivo finché non li carichi
  const cfgs = {};
  for (const c of cfgRows) cfgs[loc(c.user_id, c.site)] = { ...DEF, beds: c.beds, len: Number(c.len), wid: Number(c.wid), y0: c.y0, slope: c.slope == null ? null : Number(c.slope) };
  replaceFromServer({
    sites: sites.map(x => x.user_id === me ? { id: x.id, name: x.name, props: x.props || {} }
      : { id: loc(x.user_id, x.id), name: x.name, props: x.props || {}, owner: x.user_id, sid: x.id, role: mem.find(m => m.owner === x.user_id && m.site === x.id && m.email === mail)?.role || 'viewer' })
      .sort((a, b) => !!a.owner - !!b.owner || a.id.localeCompare(b.id)),
    cfgs,
    plants: plantings.map(r => ({ ...fromPlanting(r), site: loc(r.user_id, r.site) })),
    logs: logs.map(r => ({ ...fromLog(r), site: loc(r.user_id, r.site) })),
    features: features.map(r => ({ ...fromFeature(r), site: loc(r.user_id, r.site) })),
  });
}

// Invia la coda e poi scarica. Se viene chiamata mentre lavora già, ripete alla fine.
export async function syncNow() {
  if (!enabled || !user) { notify(); return; }
  if (busy) { again = true; return; }
  if (!navigator.onLine) { notify(); return; }
  busy = true; lastError = ''; notify();
  try {
    dropped = false;
    await flush();
    await pull();
    if (dropped) lastError = 'alcune modifiche a un terreno condiviso sono state scartate: ora sei in sola lettura';
  } catch (e) {
    lastError = e?.message || 'errore di rete';
    console.error('Sincronizzazione', e);
  }
  busy = false; notify();
  if (again) { again = false; syncNow(); }
}

/* ---------- Condivisione dei terreni ---------- */
// Errori in parole semplici
function shareErr(e) {
  if (e.code === '23503') return new Error('il terreno non è ancora online: aspetta "Sincronizzato" e riprova');
  if (e.code === '42P01' || e.code === 'PGRST205' || /site_members/.test(e.message || '')) return new Error('manca la tabella della condivisione: esegui supabase/06-condivisione.sql in Supabase');
  if (e.code === '42501' || /row-level security/i.test(e.message || '')) return new Error('non hai il permesso di farlo');
  return e;
}
const key = local => { const r = siteRef(local); return { owner: r.owner || user.id, site: r.sid }; };
export async function members(local) {
  const k = key(local);
  const { data, error } = await sb.from('site_members').select('email,role').eq('owner', k.owner).eq('site', k.site).order('email');
  if (error) throw shareErr(error);
  return data;
}
export async function invite(local, email, role) {
  const { error } = await sb.from('site_members').upsert({ ...key(local), email: email.trim().toLowerCase(), role }, { onConflict: 'owner,site,email' });
  if (error) throw shareErr(error);
}
export async function removeMember(local, email) {
  const { error } = await sb.from('site_members').delete().match({ ...key(local), email });
  if (error) throw shareErr(error);
}
// Esco da un terreno condiviso con me
export async function leaveSite(local) {
  await removeMember(local, (user.email || '').toLowerCase());
  await syncNow();
}

/* ---------- Account ---------- */
export async function sendLink(email) {
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: location.origin + import.meta.env.BASE_URL },
  });
  if (error) throw error;
}

// Accesso con il codice a 6 cifre dell'email (serve sull'app installata su iPhone,
// dove il link dell'email si aprirebbe in Safari e non nell'app)
export async function verifyCode(email, token) {
  const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

export async function signOut() {
  await sb.auth.signOut();
  resetLocal(); // i dati restano online; da questo dispositivo spariscono
  user = null; serverEmpty = false;
  notify();
}

// Carica online i dati già presenti sul dispositivo (primo accesso)
export function uploadLocal() {
  serverEmpty = false;
  enqueueAll();
}

// Messaggio d'errore se il link nell'email è scaduto o già usato
export function linkError() {
  const p = new URLSearchParams(location.hash.slice(1) || location.search.slice(1));
  const code = p.get('error_code') || p.get('error');
  if (!code) return '';
  history.replaceState(null, '', location.pathname);
  return code === 'otp_expired' ? 'Il link di accesso è scaduto o è già stato usato: chiedine uno nuovo.' : 'Accesso non riuscito: ' + (p.get('error_description') || code);
}

export function initSync() {
  if (!enabled) { notify(); return; }
  sb.auth.onAuthStateChange((event, session) => {
    const was = user?.id;
    user = session?.user || null;
    // Dopo il login, pulisco l'indirizzo dai dati del link
    if (user && location.hash.includes('access_token')) { history.replaceState(null, '', location.pathname + '#impostazioni'); dispatchEvent(new HashChangeEvent('hashchange')); }
    notify();
    // Le chiamate a Supabase si fanno fuori da questa funzione (consiglio della documentazione)
    if (user && user.id !== was) setTimeout(syncNow, 0);
  });
  onChange(() => syncNow());
  addEventListener('online', () => syncNow());
  addEventListener('offline', () => notify());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
}
