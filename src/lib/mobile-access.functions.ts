import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MOBILE_USERNAME } from "./access";
import { assertAdmin, mobileLoginExists, saveMobileLogin } from "./mobile-access.server";

export const getMobileLogin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    return { username: MOBILE_USERNAME, exists: await mobileLoginExists() };
  });

export const setMobileLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ password: z.string().min(8).max(72) }).parse(v))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    return saveMobileLogin(data.password);
  });
