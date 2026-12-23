/* ══════════════════════════════════════════
   Tvara — Cloud settings.
   Fill these in once the Supabase project exists (Project settings → API).
   The anon key is meant to be public: row level security in
   supabase/migrations decides what each signed-in learner may read or write.
   While SUPABASE_URL is empty, accounts are hidden and progress stays on
   the device only.
   ══════════════════════════════════════════ */

export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

/* Sign-in methods shown on the progress page. Each needs its provider
   switched on in Supabase → Authentication → Providers. */
export const AUTH_METHODS = { google: true, emailCode: true };

export const cloudEnabled = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
