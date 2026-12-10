import { supabase } from "@/integrations/supabase/client";

export async function requestMatrikel() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Log ind for at hente matrikler.");
  const response = await fetch("/api/matrikel", {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Kunne ikke hente matrikeldata.");
  }
  return response.json();
}

let tokenCache: { token: string; at: number } | null = null;

/** Access token for the many small map-tile requests; re-read at most every 30 s. */
export async function mapAccessToken(): Promise<string> {
  if (tokenCache && Date.now() - tokenCache.at < 30_000) return tokenCache.token;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Log ind for at se luftfotos.");
  tokenCache = { token: session.access_token, at: Date.now() };
  return session.access_token;
}
