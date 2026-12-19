// Collegamento al progetto Supabase.
// Questi due valori sono pubblici per natura: finiscono comunque nel browser di chi apre l'app.
// I dati restano protetti dalla Row Level Security (vedi supabase/schema.sql).
// NON mettere mai qui la chiave "secret" (sb_secret_…) o la vecchia "service_role".

export const SUPABASE_URL = '';
export const SUPABASE_KEY = ''; // chiave "publishable" (sb_publishable_…)
