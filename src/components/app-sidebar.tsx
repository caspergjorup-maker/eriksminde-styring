import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Sprout,
  Building2,
  Tractor,
  Crosshair,
  Layers,
  Trees,
  ClipboardList,
  Landmark,
  LineChart,
  FileText,
  Calculator,
  Users,
  Truck,
  FolderOpen,
  Wrench,
  ListTodo,
  LogOut,
  Wallet,
  BookOpen,
  Smartphone,
  FileSignature,
  Receipt,
  Flame,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import { EriksmindeLogo } from "./eriksminde-logo";
import { MobileLoginDialog } from "./mobile-login-dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { supabase } from "@/integrations/supabase/client";

type NavItem = { label: string; to: string; icon: React.ComponentType<{ className?: string }> };
type Section = { title: string; items: NavItem[] };

const sections: Section[] = [
  {
    title: "Drift",
    items: [
      { label: "Overblik", to: "/overblik", icon: LayoutDashboard },
      { label: "Landbrugsjord & Marker", to: "/landbrugsjord", icon: Sprout },
      { label: "Bygninger", to: "/bygninger", icon: Building2 },
      { label: "Aftaler", to: "/aftaler", icon: FileSignature },
      { label: "Maskiner", to: "/maskiner", icon: Tractor },
      { label: "Vidensbank", to: "/vidensbank", icon: BookOpen },
      { label: "Mobilside", to: "/mobil", icon: Smartphone },
    ],
  },
  {
    title: "Produktion & Salg",
    items: [
      { label: "Halm", to: "/halm", icon: Layers },
      { label: "Skov & hugst", to: "/skov", icon: Trees },
      { label: "Brænde", to: "/braende", icon: Flame },
      { label: "Jagtleje", to: "/jagtleje", icon: Crosshair },
    ],
  },
  {
    title: "Økonomi",
    items: [
      { label: "Budget", to: "/budget", icon: Calculator },
      { label: "Faktisk", to: "/faktisk", icon: ClipboardList },
      { label: "Prognose", to: "/prognose", icon: LineChart },
      { label: "Likviditet", to: "/likviditet", icon: Wallet },
      { label: "Kontoudtog", to: "/kontoudtog", icon: Landmark },
      { label: "Kvitteringer", to: "/kvitteringer", icon: Receipt },
      { label: "Fakturakladder", to: "/fakturakladder", icon: FileText },
    ],
  },
  {
    title: "Kontakter",
    items: [
      { label: "Kunder", to: "/kunder", icon: Users },
      { label: "Leverandører", to: "/leverandoerer", icon: Truck },
    ],
  },
  {
    title: "Andet",
    items: [
      { label: "Opgaver", to: "/opgaver", icon: ListTodo },
      { label: "Dokumenter", to: "/dokumenter", icon: FolderOpen },
      { label: "Vedligehold", to: "/vedligehold", icon: Wrench },
    ],
  },
];

/** Small stand-in for the wordmark while the menu is only as wide as its icons. */
function SidebarMark() {
  return (
    <span
      aria-hidden
      className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--brand-50)] font-serif text-lg text-[var(--brand-900)]"
    >
      E
    </span>
  );
}

export function AppSidebar({
  onNavigate,
  isAdmin = false,
  collapsed = false,
  onToggle,
}: {
  onNavigate?: () => void;
  isAdmin?: boolean;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  async function handleSignOut() {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  }

  return (
    <aside
      className={[
        "h-full shrink-0 border-r border-sidebar-border bg-sidebar flex flex-col transition-[width] duration-200",
        collapsed ? "w-16" : "w-64",
      ].join(" ")}
    >
      <div className={["border-b border-sidebar-border", collapsed ? "px-2 py-4" : "px-4 py-6"].join(" ")}>
        {collapsed ? (
          <div className="flex flex-col items-center gap-3">
            <SidebarMark />
            {onToggle && (
              <button
                onClick={onToggle}
                title="Vis menu"
                aria-label="Vis menu"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-[var(--brand-50)] hover:text-[var(--brand-900)] transition-colors"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <EriksmindeLogo />
            {onToggle && (
              <button
                onClick={onToggle}
                title="Skjul menu"
                aria-label="Skjul menu"
                className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-[var(--brand-50)] hover:text-[var(--brand-900)] transition-colors"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-2">
        <TooltipProvider delayDuration={150}>
          {sections.map((section, index) => (
            <div key={section.title} className={collapsed && index > 0 ? "mb-6 border-t border-sidebar-border pt-5" : "mb-6"}>
              {!collapsed && (
                <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {section.title}
                </div>
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const active = pathname === item.to || pathname.startsWith(item.to + "/");
                  const link = (
                    <Link
                      to={item.to}
                      onClick={onNavigate}
                      aria-label={item.label}
                      className={[
                        "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors relative",
                        "border-l-2",
                        collapsed ? "justify-center px-0" : "",
                        active
                          ? "border-l-[var(--brand-500)] bg-[var(--brand-50)] text-[var(--brand-900)] font-medium"
                          : "border-l-transparent text-sidebar-foreground hover:bg-[var(--brand-50)]/60",
                      ].join(" ")}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>{item.label}</span>}
                    </Link>
                  );

                  return (
                    <li key={item.to}>
                      {collapsed ? (
                        <Tooltip>
                          <TooltipTrigger asChild>{link}</TooltipTrigger>
                          <TooltipContent side="right" sideOffset={10} className="px-3 py-2">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider opacity-70">
                              {section.title}
                            </span>
                            <span className="block text-sm font-medium">{item.label}</span>
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        link
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </TooltipProvider>
      </nav>

      <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-sidebar-border">
        {isAdmin &&
          (collapsed ? (
            <MobileLoginDialog
              trigger={
                <button
                  title="Mobil-login"
                  aria-label="Mobil-login"
                  className="w-full flex justify-center rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-[var(--brand-50)] hover:text-[var(--brand-900)] transition-colors"
                >
                  <Smartphone className="h-4 w-4" />
                </button>
              }
            />
          ) : (
            <MobileLoginDialog />
          ))}
        <button
          onClick={handleSignOut}
          title={collapsed ? "Log ud" : undefined}
          aria-label="Log ud"
          className={[
            "w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-[var(--brand-50)] hover:text-[var(--brand-900)] transition-colors",
            collapsed ? "justify-center px-0" : "",
          ].join(" ")}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && <span>Log ud</span>}
        </button>
      </div>
    </aside>
  );
}
