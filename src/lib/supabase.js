import { createClient } from '@supabase/supabase-js';

// The publishable key is designed to be public; row-level security protects data.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://pyygvzpncuadtbbnoica.supabase.co';
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_Xy1MTzVlwqWy_rmr9Xbm0g_Pvmqxo7O';

export const db = createClient(url, key, { auth: { flowType: 'pkce' } });

export const friendly = (error) => (/fetch|network/i.test(error?.message || '')
  ? 'Cannot reach the account service. Check your connection and try again.'
  : error?.message || 'Something went wrong.');
