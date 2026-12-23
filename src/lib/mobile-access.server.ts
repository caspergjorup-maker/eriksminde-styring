import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { MOBILE_ROLE, MOBILE_USERNAME, mobileAuthPassword, usernameDisplayName, usernameToEmail } from "./access";

function mobileEmail(): string {
  const email = usernameToEmail(MOBILE_USERNAME);
  if (!email) throw new Error("Brugernavnet er ugyldigt.");
  return email;
}

/** Only an administrator may create the phone account or change its password. */
export async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || data !== true) throw new Error("Kun en administrator kan styre mobil-login.");
}

async function findMobileUserId(admin: SupabaseClient<Database>): Promise<string | null> {
  const { data, error } = await admin.from("profiles").select("id").eq("email", mobileEmail()).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}

export async function mobileLoginExists(): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return (await findMobileUserId(supabaseAdmin)) !== null;
}

/** Creates the phone account the first time and sets its password every time; call only after assertAdmin. */
export async function saveMobileLogin(password: string): Promise<{ created: boolean }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let userId = await findMobileUserId(supabaseAdmin);
  const created = userId === null;
  const authPassword = mobileAuthPassword(password);
  if (userId) {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password: authPassword });
    if (error) throw new Error(passwordMessage(error.message));
  } else {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: mobileEmail(),
      password: authPassword,
      email_confirm: true,
      user_metadata: { full_name: usernameDisplayName(MOBILE_USERNAME) },
    });
    if (error || !data.user) throw new Error(passwordMessage(error?.message ?? "Brugeren kunne ikke oprettes."));
    userId = data.user.id;
  }
  const roles = await supabaseAdmin.from("user_roles").select("id").eq("user_id", userId).eq("role", MOBILE_ROLE);
  if (roles.error) throw new Error(roles.error.message);
  if (roles.data.length === 0) {
    const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: MOBILE_ROLE });
    if (error) throw new Error(error.message);
  }
  return { created };
}

function passwordMessage(message: string): string {
  console.error("mobile login save failed:", message);
  return /password/i.test(message)
    ? "Koden blev afvist. Vælg en længere eller mindre almindelig kode."
    : "Mobil-login kunne ikke gemmes. Prøv igen.";
}
