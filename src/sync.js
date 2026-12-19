// Account e sincronizzazione con Supabase.
// - Login con link via email (nessuna password).
// - All'avvio, quando torni sull'app e quando torna la rete: invia la coda, poi scarica i dati aggiornati.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';
import { DEF, donePending, enqueueAll, hasAnyData, onChange, pendingCount, pendingEntries, replaceFromServer, resetLocal } from './store.js';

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
const toRow = {
  sites: x => ({ user_id: user.id, id: x.id, name: x.name || '', props: x.props || {} }),
  config: c => ({ user_id: user.id, site: c.site, beds: c.beds, len: c.len, wid: c.wid, y0: c.y0, slope: c.slope ?? null }),
  // "n" (piante) solo se c'è: serve la colonna di supabase/05-piante-per-coltura.sql
  plantings: p => ({ user_id: user.id, site: p.site, id: p.id, bed: +p.bed || 0, crop: p.crop, cv: p.cv || '', date: p.date, ...(p.n ? { n: p.n } : {}) }),
  map_features: f => ({ user_id: user.id, site: f.site, id: f.id, kind: f.kind, name: f.name || '', geom: f.geom, props: f.props || {} }),
  logs: l => ({
    user_id: user.id, site: l.site, feat: l.feat || null, id: l.id, date: l.date, bed: +l.bed || 0, type: l.t, q: l.q == null || l.q === '' ? null : +l.q, note: l.note || '', ts: l.ts ?? null,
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
  k: 'l', site: r.site, ...(r.feat ? { feat: r.feat } : {}), id: r.id, date: r.date, bed: r.bed, t: r.type, q: r.q == null ? null : Number(r.q), note: r.note, ts: r.ts == null ? undefined : Number(r.ts),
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
    for (let i = 0; i < ups.length; i += 500) {
      const part = ups.slice(i, i + 500);
      const { error } = await sb.from(table).upsert(part.map(e => toRow[table](e.item)), { onConflict: 'user_id,' + key[table] });
      if (error) throw error;
      part.forEach(e => donePending(e.key, e.seq));
    }
    for (let i = 0; i < dels.length; i += 200) {
      const part = dels.slice(i, i + 200);
      const { error } = await sb.from(table).delete().in(key[table], part.map(e => e.id));
      if (error) throw error;
      part.forEach(e => donePending(e.key, e.seq));
    }
  }
}

/* ---------- Scaricamento dei dati ---------- */
async function pull() {
  const [sites, cfgRows, plantings, logs, features] = await Promise.all(['sites', 'config', 'plantings', 'logs', 'map_features'].map(fetchAll));
  serverEmpty = !sites.length && !cfgRows.length && !plantings.length && !logs.length && !features.length;
  if (serverEmpty) return; // niente online: tengo i dati del dispositivo
  const cfgs = {};
  for (const c of cfgRows) cfgs[c.site] = { ...DEF, beds: c.beds, len: Number(c.len), wid: Number(c.wid), y0: c.y0, slope: c.slope == null ? null : Number(c.slope) };
  replaceFromServer({
    sites: sites.map(x => ({ id: x.id, name: x.name, props: x.props || {} })).sort((a, b) => a.id.localeCompare(b.id)),
    cfgs,
    plants: plantings.map(fromPlanting),
    logs: logs.map(fromLog),
    features: features.map(fromFeature),
  });
}

// Invia la coda e poi scarica. Se viene chiamata mentre lavora già, ripete alla fine.
export async function syncNow() {
  if (!enabled || !user) { notify(); return; }
  if (busy) { again = true; return; }
  if (!navigator.onLine) { notify(); return; }
  busy = true; lastError = ''; notify();
  try {
    await flush();
    await pull();
  } catch (e) {
    lastError = e?.message || 'errore di rete';
    console.error('Sincronizzazione', e);
  }
  busy = false; notify();
  if (again) { again = false; syncNow(); }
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
