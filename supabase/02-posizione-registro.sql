-- Fase 3: posizione GPS delle registrazioni del registro.
-- Da incollare in Supabase > SQL Editor e premere "Run" (una volta sola).
alter table public.logs add column if not exists lat double precision; -- latitudine
alter table public.logs add column if not exists lon double precision; -- longitudine
alter table public.logs add column if not exists acc real;             -- precisione dichiarata dal telefono, in metri
