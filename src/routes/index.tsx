import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/meetx/app-shell";
import { HomeDashboard } from "@/components/meetx/home-dashboard";
import { Landing } from "@/components/meetx/landing";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { user, isPending } = useCurrentUserState();

  if (isPending) {
    return (
      <div className="min-h-dvh bg-bg p-6">
        <div className="mx-auto h-10 w-40 animate-pulse rounded-md bg-surface-2" />
        <div className="mx-auto mt-10 grid max-w-6xl gap-3 sm:grid-cols-3">
          <div className="h-28 animate-pulse rounded-xl bg-surface" />
          <div className="h-28 animate-pulse rounded-xl bg-surface" />
          <div className="h-28 animate-pulse rounded-xl bg-surface" />
        </div>
      </div>
    );
  }

  if (!user) return <Landing />;

  return (
    <AppShell>
      <HomeDashboard displayName={user.displayName ?? user.primaryEmail ?? "there"} />
    </AppShell>
  );
}
