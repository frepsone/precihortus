-- PreciHortus, Fase 5: più terreni (siti) separati.
-- Da incollare in Supabase > SQL Editor e premere "Run" (una volta sola).
-- I dati che hai già finiscono nel terreno "s1" (il primo), senza perdere niente.

-- Elenco dei terreni
create table if not exists public.sites (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null,
  name       text not null default '',
  props      jsonb not null default '{}',   -- note, comune, ecc.
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Ogni dato ricorda il suo terreno
alter table public.plantings    add column if not exists site text not null default 's1';
alter table public.logs         add column if not exists site text not null default 's1';
alter table public.map_features add column if not exists site text not null default 's1';
-- Il registro può riferirsi a un elemento della mappa (un campo, un frutteto…)
alter table public.logs         add column if not exists feat text;

-- Configurazione: una riga per terreno invece che una per utente
alter table public.config add column if not exists site text not null default 's1';
alter table public.config add column if not exists slope numeric;   -- pendenza media delle aiuole del piano (%)
alter table public.config drop constraint if exists config_pkey;
alter table public.config add primary key (user_id, site);

-- Sicurezza della nuova tabella: uguale alle altre
drop trigger if exists set_updated_at on public.sites;
create trigger set_updated_at before update on public.sites for each row execute function public.set_updated_at();
alter table public.sites enable row level security;
revoke all on table public.sites from anon, authenticated;
grant select, insert, update, delete on table public.sites to authenticated;
drop policy if exists "leggo i miei dati" on public.sites;
drop policy if exists "aggiungo i miei dati" on public.sites;
drop policy if exists "modifico i miei dati" on public.sites;
drop policy if exists "cancello i miei dati" on public.sites;
create policy "leggo i miei dati" on public.sites for select to authenticated using ((select auth.uid()) = user_id);
create policy "aggiungo i miei dati" on public.sites for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "modifico i miei dati" on public.sites for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "cancello i miei dati" on public.sites for delete to authenticated using ((select auth.uid()) = user_id);
