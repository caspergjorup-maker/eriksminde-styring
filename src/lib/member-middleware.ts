import { createMiddleware } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * For server functions whose data does not pass through the database's own access rules
 * (Dinero, files fetched with admin rights): signing in is not enough, the caller must be
 * a member, so phone-only accounts and unknown sign-ins get nothing.
 */
export const requireMember = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { data, error } = await context.supabase.rpc("is_member", { _user_id: context.userId });
    if (error || data !== true) throw new Error("Du har ikke adgang til dette.");
    return next();
  });
