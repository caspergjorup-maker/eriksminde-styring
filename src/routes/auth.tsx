import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { EriksmindeLogo } from "@/components/eriksminde-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mobileAuthPassword, usernameToEmail } from "@/lib/access";
import { lovable } from "@/integrations/lovable";
import { oauthReturnPath } from "@/lib/oauth-return-path";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { next?: string } =>
    typeof s["next"] === "string" ? { next: s["next"] } : {},
  head: () => ({
    meta: [
      { title: "Log ind — Eriksminde" },
      { name: "description", content: "Log ind på Eriksminde med brugernavn og kode eller din Google-konto." },
      { property: "og:title", content: "Log ind — Eriksminde" },
      { property: "og:description", content: "Log ind på Eriksminde med brugernavn og kode eller din Google-konto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { next } = Route.useSearch();
  const target = next ? oauthReturnPath(next) : "/overblik";
  const go = () =>
    target === "/overblik"
      ? navigate({ to: "/overblik", replace: true })
      : (window.location.replace(target), Promise.resolve());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  async function handlePasswordSignIn() {
    setError(null);
    const email = usernameToEmail(username);
    if (!email || !password) {
      setError("Skriv brugernavn og kode.");
      return;
    }
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: mobileAuthPassword(password),
      });
      if (signInError) throw new Error("Forkert brugernavn eller kode.");
      // The protected app sends phone-only accounts on to the phone page.
      await go();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Noget gik galt");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active && data.user) void go();
    });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, target]);

  async function handleGoogleSignIn() {
    setError(null);
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri:
          window.location.origin +
          "/auth" +
          (target !== "/overblik" ? "?next=" + encodeURIComponent(target) : ""),
      });
      if (result?.error) throw result.error;
      if (result?.redirected) return;
      const { data, error: sessionError } = await supabase.auth.getUser();
      if (sessionError || !data.user) {
        throw new Error("Login blev ikke gennemført. Prøv igen med Google.");
      }
      await go();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Noget gik galt");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[var(--brand-50)]/40">
      <div className="w-full max-w-sm bg-card border border-border rounded-xl shadow-sm p-8">
        <div className="flex justify-center mb-6">
          <EriksmindeLogo />
        </div>
        <h1 className="text-center text-lg font-semibold text-[var(--brand-900)] mb-1">
          Log ind
        </h1>
        <p className="text-center text-sm text-muted-foreground mb-6">
          Adgang til gårdens styringssystem
        </p>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void handlePasswordSignIn();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="username">Brugernavn</Label>
            <Input
              id="username"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="h-12 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Kode</Label>
            <Input
              id="password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="h-12 text-base"
            />
          </div>
          <Button type="submit" className="w-full h-12 text-base" disabled={loading}>
            Log ind
          </Button>
        </form>
        {error && <p role="alert" className="mt-4 text-sm text-destructive text-center">{error}</p>}
        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          eller
          <span className="h-px flex-1 bg-border" />
        </div>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={loading}
          onClick={handleGoogleSignIn}
        >
          Fortsæt med Google
        </Button>
      </div>
    </div>
  );
}
