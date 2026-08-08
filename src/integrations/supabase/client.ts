import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = "https://vasmyecnnzoqqblrndeh.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZhc215ZWNubnpvcXFibHJuZGVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgzMjI0MDcsImV4cCI6MjA5Mzg5ODQwN30.yHLJ-cgVRAY_REuYwS7_dw9CEPw2qpIxBOS4S-HCinQ";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});