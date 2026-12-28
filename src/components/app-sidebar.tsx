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
  Scale,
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
  ChevronDown,
  Tags,
} from "lucide-react";

import { EriksmindeLogo } from "./eriksminde-logo";
import { MobileLoginDialog } from "./mobile-login-dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./ui/collapsible";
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
      { label: "Difference", to: "/difference", icon: Scale },
      { label: "Prognose", to: "/prognose", icon: LineChart },
      { label: "Likviditet", to: "/likviditet", icon: Wallet },
      { label: "Kontoudtog", to: "/kontoudtog", icon: Landmark },
      { label: "Underkategorier", to: "/underkategorier", icon: Tags },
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

export function AppSidebar({
  onNavigate,
  isAdmin = false,
}: {
  onNavigate?: () => void;
  isAdmin?: boolean;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  async function handleSignOut() {
    await supabase.auth.signOut();
    window.location.href = "/auth";
  }

  return (
    <aside className="h-full w-64 shrink-0 border-r border-sidebar-border bg-sidebar flex flex-col">
      <div className="border-b border-sidebar-border px-4 py-6">
        <EriksmindeLogo />
      </div>

      <nav aria-label="Hovedmenu" className="flex-1 overflow-y-auto py-4 px-2">
        {sections.map((section) => (
          <Collapsible key={section.title} defaultOpen={false} className="mb-2">
            <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 rounded-md px-3 py-3 text-sm font-semibold text-sidebar-foreground hover:bg-[var(--brand-50)] focus-visible:outline-2 focus-visible:outline-ring">
              <span>{section.title}</span>
              <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="space-y-0.5 pb-2 pl-2">
                {section.items.map((item) => {
                  const active = pathname === item.to || pathname.startsWith(item.to + "/");
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={onNavigate}
                        aria-label={item.label}
                        aria-current={active ? "page" : undefined}
                        className={[
                          "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors border-l-2",
                          active
                            ? "border-l-[var(--brand-500)] bg-[var(--brand-50)] text-[var(--brand-900)] font-medium"
                            : "border-l-transparent text-sidebar-foreground hover:bg-[var(--brand-50)]/60",
                        ].join(" ")}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        ))}
      </nav>

      <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-sidebar-border">
        {isAdmin && <MobileLoginDialog />}
        <button
          onClick={handleSignOut}
          aria-label="Log ud"
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-[var(--brand-50)] hover:text-[var(--brand-900)] transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span>Log ud</span>
        </button>
      </div>
    </aside>
  );
}
