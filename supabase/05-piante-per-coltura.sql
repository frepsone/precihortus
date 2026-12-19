-- Numero di piante di una coltura del piano (quando non occupa tutta l'aiuola).
-- Da incollare in Supabase > SQL Editor e premere "Run" (una volta sola).
alter table public.plantings add column if not exists n int; -- piante (vuoto = aiuola piena)
