import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn("WARNING: Supabase credentials missing in backend environment.");
}

export const supabaseAdmin = createClient(supabaseUrl, supabaseKey);
