-- PreciHortus: tabelle del database e regole di sicurezza.
-- Da incollare una volta sola in Supabase > SQL Editor e premere "Run".
-- Ogni riga ha un user_id: con la Row Level Security ogni utente vede e modifica solo i suoi dati.

-- Dimensioni del campo (una riga per utente)
create table if not exists public.config (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  beds       int     not null default 40,
  len        numeric not null default 25,
  wid        numeric not null default 0.75,
  y0         int     not null,
  updated_at timestamptz not null default now()
);

-- Colture pianificate nelle aiuole
create table if not exists public.plantings (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null,               -- es. "p_lx3k9a2b", lo stesso id della vecchia app
  bed        int  not null,
  crop       text not null,
  cv         text not null default '',
  date       date not null,               -- data di semina o trapianto in campo
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Registro di campo: irrigazione, fertirrigazione, raccolto, vendite, trattamenti, osservazioni
create table if not exists public.logs (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null,
  date       date not null,
  bed        int  not null default 0,     -- 0 = tutto l'orto
  type       text not null,               -- irr, fert, racc, vend, tratt, oss
  q          numeric,
  note       text not null default '',
  ts         bigint,                      -- momento della registrazione (ms)
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Elementi della mappa (Fase 2): aiuole, siepi, alberi, linee irrigue… in formato GeoJSON
create table if not exists public.map_features (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null default gen_random_uuid()::text,
  kind       text not null,
  name       text not null default '',
  geom       jsonb not null,
  props      jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Aggiorna updated_at a ogni modifica
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Sicurezza, uguale per tutte e quattro le tabelle:
-- 1. RLS attiva; 2. nessun accesso per chi non ha fatto il login (anon);
-- 3. chi ha fatto il login può leggere/scrivere SOLO le righe col proprio user_id.
do $$
declare t text;
begin
  foreach t in array array['config', 'plantings', 'logs', 'map_features'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);

    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);

    execute format('drop policy if exists "leggo i miei dati" on public.%I', t);
    execute format('drop policy if exists "aggiungo i miei dati" on public.%I', t);
    execute format('drop policy if exists "modifico i miei dati" on public.%I', t);
    execute format('drop policy if exists "cancello i miei dati" on public.%I', t);
    execute format('create policy "leggo i miei dati" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "aggiungo i miei dati" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "modifico i miei dati" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "cancello i miei dati" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
