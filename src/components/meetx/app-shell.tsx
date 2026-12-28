import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarClock, Heart, Home, MessageSquare, Settings, Users } from "lucide-react";
import type { ReactNode } from "react";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { cn } from "@/lib/utils";
import { MeetDocks } from "./meet-docks";
import { MeetXWordmark } from "./logo";

const NAV = [
  { to: "/", label: "Overview", short: "Home", icon: Home },
  { to: "/family", label: "Family rooms", short: "Family", icon: Heart },
  { to: "/schedule", label: "Meetings", short: "Meet", icon: CalendarClock },
  { to: "/contacts", label: "People", short: "People", icon: Users },
  { to: "/messages", label: "Messages", short: "Chat", icon: MessageSquare },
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
  const { isPending } = useCurrentUserState();
  const current = NAV.find((item) => (item.to === "/" ? pathname === "/" : pathname.startsWith(item.to)));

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
            const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium",
                  active ? "bg-tint-lilac text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-3 p-4">
          <div className="rounded-xl bg-tint-cream px-4 py-3 text-sm">
            A little closer, wherever you are.
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
            <Link to="/settings" className="text-sm font-medium text-muted hover:text-fg">
              Settings
            </Link>
            {isPending ? <div className="h-8 w-20 animate-pulse rounded-full bg-surface-2" /> : <UserButton />}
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
            <Link
              to="/settings"
              className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface md:hidden"
              aria-label="Settings"
            >
              <Settings className="size-5" />
            </Link>
          </div>
        </header>
        <main className="px-4 py-6 pb-28 md:px-8 md:pb-10">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((item) => {
            const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 text-xs font-medium",
                  active ? "text-primary" : "text-muted",
                )}
              >
                <item.icon className="size-5" />
                {item.short}
              </Link>
            );
          })}
        </div>
      </nav>
      <MeetDocks aboveNav />
    </div>
  );
}
