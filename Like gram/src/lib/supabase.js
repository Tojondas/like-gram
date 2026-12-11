import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes("your-project-id");

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export async function getFastUserId() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (data?.session?.user?.id) return data.session.user.id;
  const { data: userData } = await supabase.auth.getUser();
  return userData?.user?.id || null;
}
