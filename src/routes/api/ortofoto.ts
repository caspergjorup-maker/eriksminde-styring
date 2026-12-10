import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

// Signed-in proxy for the official Danish aerial photos (GeoDanmark Ortofoto),
// so the Datafordeler key never reaches the browser.
const MAX_ZOOM = 20;

function tileNumber(value: string | null) {
  if (!value || !/^\d{1,7}$/.test(value)) return null;
  return Number(value);
}

export const Route = createFileRoute("/api/ortofoto")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const authorization = request.headers.get("Authorization");
        if (!authorization?.startsWith("Bearer "))
          return new Response("Log ind for at se luftfotos.", { status: 401 });
        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        const apiKey = process.env["DATAFORDELER_API_KEY"];
        if (!url || !key || !apiKey)
          return new Response("Adgang til luftfotos mangler.", { status: 503 });

        const supabase = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await supabase.auth.getClaims(authorization.slice(7));
        if (error || !data?.claims?.sub)
          return new Response("Log ind igen for at se luftfotos.", { status: 401 });

        const params = new URL(request.url).searchParams;
        const z = tileNumber(params.get("z"));
        const x = tileNumber(params.get("x"));
        const y = tileNumber(params.get("y"));
        if (z == null || x == null || y == null || z > MAX_ZOOM || x >= 2 ** z || y >= 2 ** z)
          return new Response("Ugyldig kortflise.", { status: 400 });

        const upstream = new URL(
          "https://wmts.datafordeler.dk/GeoDanmarkOrto/orto_foraar_webm/1.0.0/WMTS",
        );
        const query: Record<string, string> = {
          apikey: apiKey,
          SERVICE: "WMTS",
          REQUEST: "GetTile",
          VERSION: "1.0.0",
          STYLE: "default",
          FORMAT: "image/jpeg",
          TILEMATRIXSET: "DFD_GoogleMapsCompatible",
          TILEMATRIX: String(z),
          TILEROW: String(y),
          TILECOL: String(x),
          Layer: "orto_foraar_webm",
        };
        for (const [name, value] of Object.entries(query)) upstream.searchParams.set(name, value);

        try {
          const res = await fetch(upstream, { signal: AbortSignal.timeout(15_000) });
          const type = res.headers.get("content-type") ?? "";
          if (!res.ok || !type.startsWith("image/")) {
            console.error("Datafordeler ortofoto status", res.status);
            return new Response("Luftfoto kunne ikke hentes.", { status: 502 });
          }
          return new Response(res.body, {
            headers: { "Content-Type": type, "Cache-Control": "private, max-age=604800" },
          });
        } catch (err) {
          // Never log the error itself: it can contain the key-bearing upstream URL.
          console.error("Datafordeler ortofoto failed", err instanceof Error ? err.name : "Error");
          return new Response("Luftfoto kunne ikke hentes.", { status: 502 });
        }
      },
    },
  },
});
