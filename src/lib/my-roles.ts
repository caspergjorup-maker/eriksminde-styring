import { supabase } from "@/integrations/supabase/client";

/** The signed-in person's own roles; the database only shows a person their own rows. */
export async function fetchMyRoles(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => row.role);
}
