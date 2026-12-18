// בוחר את מקור הנתונים: Supabase אם הוגדר, אחרת מצב הדגמה מקומי.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const mod = SUPABASE_URL && SUPABASE_ANON_KEY
  ? await import('./api-supabase.js')
  : await import('./api-demo.js');

export const api = mod.api;
