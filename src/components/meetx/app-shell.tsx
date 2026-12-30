import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bot,
  CalendarDays,
  Heart,
  LayoutDashboard,
  MessageSquare,
  Settings,
  Users,
  Video,
} from "lucide-react";
import type { ReactNode } from "react";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useDocksStore } from "@/lib/meetx/docks-store";
import { cn } from "@/lib/utils";
import { MeetDocks } from "./meet-docks";
import { MeetXWordmark } from "./logo";

const NAV = [
  { kind: "link", to: "/", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { kind: "link", to: "/schedule", label: "Meetings", short: "Meet", icon: Video, search: { view: "list" as const } },
  { kind: "link", to: "/schedule", label: "Calendar", short: "Dates", icon: CalendarDays, search: { view: "calendar" as const } },
  { kind: "link", to: "/messages", label: "Conversations", short: "Chat", icon: MessageSquare },
  { kind: "link", to: "/contacts", label: "Contacts", short: "People", icon: Users },
  { kind: "link", to: "/family", label: "Family", short: "Family", icon: Heart },
  { kind: "link", to: "/settings", label: "Settings", short: "Setup", icon: Settings },
] as const;

export function AppShell({
  children,
  crumb,
  action,
}: {
  children: ReactNode;
  crumb?: string;
  action?: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const { isPending, user } = useCurrentUserState();
  const setAuraOpen = useDocksStore((s) => s.setAuraOpen);

  function openAura() {
    const panel = document.getElementById("aura");
    if (panel && window.matchMedia("(min-width: 1024px)").matches && pathname === "/") {
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    setAuraOpen(true);
  }

  function activeLink(item: (typeof NAV)[number]) {
    if (item.to === "/") return pathname === "/";
    if (item.to === "/schedule") {
      const calendar = search.includes("view=calendar");
      return pathname.startsWith("/schedule") && (item.search.view === "calendar" ? calendar : !calendar);
    }
    return pathname.startsWith(item.to);
  }

  const current = NAV.find((item) => activeLink(item));

  return (
    <div className="min-h-dvh bg-bg text-fg md:grid md:grid-cols-[17.5rem_1fr]">
      <aside className="hidden border-r border-border bg-surface md:flex md:flex-col">
        <div className="flex h-16 items-center px-5">
          <Link to="/" className="text-fg">
            <MeetXWordmark />
          </Link>
        </div>
        <p className="px-5 pb-2 text-xs font-medium uppercase tracking-wide text-subtle">Workspace</p>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map((item) => {
            const active = activeLink(item);
            return (
              <Link
                key={item.label}
                to={item.to}
                search={item.to === "/schedule" ? item.search : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium",
                  active ? "bg-tint-lilac text-primary" : "text-muted hover:bg-surface-2 hover:text-fg",
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={openAura}
            className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg"
          >
            <Bot className="size-4 text-primary" />
            AURA
          </button>
        </nav>
        <div className="border-t border-border p-4">
          <div className="rounded-xl border border-border bg-surface-2 px-3 py-3">
            <p className="text-xs uppercase tracking-wide text-subtle">Signed in</p>
            <p className="mt-1 truncate text-sm font-medium">
              {user?.displayName ?? user?.primaryEmail ?? "Account"}
            </p>
            <div className="mt-2">
              {isPending ? <div className="h-8 w-24 animate-pulse rounded-full bg-bg" /> : <UserButton />}
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg/90 px-4 backdrop-blur-sm md:h-16 md:px-6">
          <div className="min-w-0 md:hidden">
            <MeetXWordmark />
          </div>
          <p className="hidden truncate text-sm text-muted md:block">
            MeetX / {crumb ?? current?.label ?? "Workspace"}
          </p>
          <div className="ml-auto flex items-center gap-2">
            {action}
            <button
              type="button"
              onClick={openAura}
              className="grid size-10 place-items-center rounded-full text-primary hover:bg-surface"
              aria-label="Open AURA"
            >
              <Bot className="size-5" />
            </button>
          </div>
        </header>
        <main className="px-4 py-6 pb-28 md:px-8 md:pb-10">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 overflow-x-auto border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="flex min-w-max">
          {NAV.map((item) => {
            const active = activeLink(item);
            return (
              <Link
                key={item.label}
                to={item.to}
                search={item.to === "/schedule" ? item.search : undefined}
                className={cn(
                  "flex h-14 w-16 flex-col items-center justify-center gap-1 text-[10px] font-medium",
                  active ? "text-primary" : "text-muted",
                )}
              >
                <item.icon className="size-5" />
                {item.short}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={openAura}
            className="flex h-14 w-16 flex-col items-center justify-center gap-1 text-[10px] font-medium text-muted"
          >
            <Bot className="size-5 text-primary" />
            AURA
          </button>
        </div>
      </nav>
      <MeetDocks aboveNav />
    </div>
  );
}