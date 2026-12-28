import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { AppSidebar } from "@/components/app-sidebar";
import { isMobileOnly, mobileOnlyMayOpen } from "@/lib/access";
import { fetchMyRoles } from "@/lib/my-roles";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    const user = data.user;
    const roles = await context.queryClient.fetchQuery({
      queryKey: ["my-roles", user.id],
      queryFn: () => fetchMyRoles(user.id),
      staleTime: 5 * 60_000,
    });
    // Phone-only accounts never see the full app; the database refuses its data to them as well.
    const mobileOnly = isMobileOnly(roles);
    if (mobileOnly && !mobileOnlyMayOpen(location.pathname)) throw redirect({ to: "/mobil" });
    return { user, mobileOnly, isAdmin: roles.includes("admin") };
  },
  component: AuthenticatedLayout,
});

const SIDEBAR_COLLAPSED_KEY = "eriksminde-sidebar-collapsed";

function AuthenticatedLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  // The menu starts as a narrow icon rail so the pages get the whole width.
  const [collapsed, setCollapsed] = useState(true);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { isAdmin } = Route.useRouteContext();

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "0") setCollapsed(false);
    } catch {
      /* A blocked storage still gets the default narrow menu. */
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0");
    } catch {
      /* Nothing to remember when storage is blocked. */
    }
  }, [collapsed]);

  // The dedicated phone page brings its own full-screen layout.
  if (pathname.startsWith("/mobil")) return <Outlet />;

  return (
    <div className="min-h-screen flex w-full bg-background">
      {/* Desktop sidebar */}
      <div className="hidden lg:block">
        <AppSidebar isAdmin={isAdmin} collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      </div>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0">
            <AppSidebar isAdmin={isAdmin} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden h-14 flex items-center px-3 border-b border-border bg-card">
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="p-2 rounded-md hover:bg-muted"
            aria-label="Åbn menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="ml-2 font-serif text-[var(--brand-900)]" style={{ letterSpacing: "0.2em" }}>
            ERIKSMINDE
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
