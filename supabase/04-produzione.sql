-- Scheda Produzione: a quale coltura si riferisce una registrazione e i kg venduti.
-- Da incollare in Supabase > SQL Editor e premere "Run" (una volta sola).
alter table public.logs add column if not exists pid  text;    -- coltura del piano (id)
alter table public.logs add column if not exists crop text;    -- specie
alter table public.logs add column if not exists cv   text;    -- cultivar
alter table public.logs add column if not exists kg   numeric; -- kg venduti (nelle vendite)
