-- PreciHortus: condividere un terreno con i colleghi, con ruoli.
-- Da incollare in Supabase > SQL Editor e premere "Run" (una volta sola). Non cancella dati.
--
-- Ruoli:
--   proprietario   = chi ha creato il terreno (i dati restano "suoi": user_id). Può fare tutto, anche eliminarlo.
--   admin          = amministratore: modifica tutto e decide chi entra e con che ruolo.
--   editor         = collaboratore: modifica piano, registro, mappa e dati del terreno.
--   viewer         = lettore: vede tutto ma non modifica niente.
-- Si invita una persona con la sua email: quando entra nell'app con quella email vede il terreno.

-- Chi partecipa a quale terreno
create table if not exists public.site_members (
  owner      uuid not null,                      -- proprietario del terreno
  site       text not null,                      -- id del terreno (dentro i dati del proprietario)
  email      text not null check (email = lower(email)),
  role       text not null check (role in ('admin', 'editor', 'viewer')),
  added_by   uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (owner, site, email),
  foreign key (owner, site) references public.sites (user_id, id) on delete cascade
);

-- Funzione di controllo, in uno schema non esposto dall'API (consiglio della documentazione Supabase):
-- che ruolo ho io sul terreno (owner, site)? null = nessuno.
create schema if not exists private;
grant usage on schema private to authenticated;
create or replace function private.site_role(o uuid, s text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when o = auth.uid() then 'owner'
    else (select m.role from public.site_members m
          where m.owner = o and m.site = s
            and m.email = (select lower(u.email) from auth.users u where u.id = auth.uid()))
  end
$$;
revoke execute on function private.site_role(uuid, text) from public, anon;
grant execute on function private.site_role(uuid, text) to authenticated;

-- La mia email (per uscire da un terreno condiviso)
create or replace function private.my_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u where u.id = auth.uid()
$$;
revoke execute on function private.my_email() from public, anon;
grant execute on function private.my_email() to authenticated;

-- Dati del terreno: leggono tutti i partecipanti, scrivono proprietario, admin e collaboratori.
do $$
declare t text;
begin
  foreach t in array array['config', 'plantings', 'logs', 'map_features'] loop
    execute format('drop policy if exists "leggo i miei dati" on public.%I', t);
    execute format('drop policy if exists "aggiungo i miei dati" on public.%I', t);
    execute format('drop policy if exists "modifico i miei dati" on public.%I', t);
    execute format('drop policy if exists "cancello i miei dati" on public.%I', t);
    execute format('create policy "leggo i miei dati" on public.%I for select to authenticated using (private.site_role(user_id, site) is not null)', t);
    execute format('create policy "aggiungo i miei dati" on public.%I for insert to authenticated with check (private.site_role(user_id, site) in (''owner'', ''admin'', ''editor''))', t);
    execute format('create policy "modifico i miei dati" on public.%I for update to authenticated using (private.site_role(user_id, site) in (''owner'', ''admin'', ''editor'')) with check (private.site_role(user_id, site) in (''owner'', ''admin'', ''editor''))', t);
    execute format('create policy "cancello i miei dati" on public.%I for delete to authenticated using (private.site_role(user_id, site) in (''owner'', ''admin'', ''editor''))', t);
  end loop;
end $$;

-- Terreni: li crea ognuno per sé; li modificano proprietario, admin e collaboratori; li elimina solo il proprietario.
drop policy if exists "leggo i miei dati" on public.sites;
drop policy if exists "aggiungo i miei dati" on public.sites;
drop policy if exists "modifico i miei dati" on public.sites;
drop policy if exists "cancello i miei dati" on public.sites;
create policy "leggo i miei dati" on public.sites for select to authenticated using (private.site_role(user_id, id) is not null);
-- (chi crea un terreno lo crea per sé; un salvataggio di un terreno condiviso passa anche da qui,
--  perché l'app usa "inserisci o aggiorna": per i terreni altrui serve essere admin o collaboratore)
create policy "aggiungo i miei dati" on public.sites for insert to authenticated with check (private.site_role(user_id, id) in ('owner', 'admin', 'editor'));
create policy "modifico i miei dati" on public.sites for update to authenticated using (private.site_role(user_id, id) in ('owner', 'admin', 'editor')) with check (private.site_role(user_id, id) in ('owner', 'admin', 'editor'));
create policy "cancello i miei dati" on public.sites for delete to authenticated using ((select auth.uid()) = user_id);

-- Partecipanti: li vedono tutti quelli del terreno; li gestiscono proprietario e admin; ognuno può uscire da solo.
alter table public.site_members enable row level security;
revoke all on table public.site_members from anon, authenticated;
grant select, insert, update, delete on table public.site_members to authenticated;
drop policy if exists "vedo chi partecipa" on public.site_members;
drop policy if exists "invito" on public.site_members;
drop policy if exists "cambio ruolo" on public.site_members;
drop policy if exists "tolgo o esco" on public.site_members;
create policy "vedo chi partecipa" on public.site_members for select to authenticated using (private.site_role(owner, site) is not null);
create policy "invito" on public.site_members for insert to authenticated with check (private.site_role(owner, site) in ('owner', 'admin'));
create policy "cambio ruolo" on public.site_members for update to authenticated using (private.site_role(owner, site) in ('owner', 'admin')) with check (private.site_role(owner, site) in ('owner', 'admin'));
create policy "tolgo o esco" on public.site_members for delete to authenticated using (private.site_role(owner, site) in ('owner', 'admin') or email = private.my_email());
