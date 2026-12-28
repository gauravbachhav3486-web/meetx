import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Heart, Plus, UserPlus, Video } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/meetx/app-shell";
import { Button } from "@/components/ui/button";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useDocksStore } from "@/lib/meetx/docks-store";
import { createRoom, listContacts, listMyRooms } from "@/lib/meetx/server";
import { formatPhone } from "@/lib/meetx/phone";
import type { MeetContact, MeetRoom } from "@/lib/meetx/types";

export const Route = createFileRoute("/family")({ component: FamilyPage });

function FamilyPage() {
  const { user, isPending } = useCurrentUserState();
  const navigate = useNavigate();
  const openDial = useDocksStore((s) => s.setDialOpen);
  const [rooms, setRooms] = useState<MeetRoom[] | null>(null);
  const [people, setPeople] = useState<MeetContact[]>([]);

  useEffect(() => {
    if (!user) return;
    void Promise.all([listMyRooms(), listContacts()])
      .then(([r, p]) => {
        setRooms(r.filter((x) => x.purpose === "family"));
        setPeople(p);
      })
      .catch(() => {
        setRooms([]);
        setPeople([]);
      });
  }, [user]);

  if (isPending) return <AppShell><div className="h-32 animate-pulse rounded-xl bg-surface" /></AppShell>;
  if (!user) return <RedirectToSignIn />;

  async function startFamily() {
    const existing = rooms?.[0];
    if (existing) {
      navigate({ to: "/call/$code", params: { code: existing.code } });
      return;
    }
    try {
      const room = await createRoom({
        data: { name: "Your family room", purpose: "family", media: "video", persistent: true },
      });
      navigate({ to: "/call/$code", params: { code: room.code } });
    } catch {
      toast.error("Could not open a family room.");
    }
  }

  const room = rooms?.[0];

  return (
    <AppShell crumb="Family rooms">
      <div className="space-y-8">
        <div>
          <h1 className="font-display text-4xl font-semibold">Family rooms</h1>
          <p className="mt-1 text-muted">A familiar place to catch up, share a moment, and feel close.</p>
        </div>
        <section className="overflow-hidden rounded-xl bg-tint-mint px-6 py-8 sm:flex sm:items-center sm:gap-8">
          <div className="grid size-28 place-items-center rounded-xl bg-surface text-success shadow-border">
            <Heart className="size-10" />
          </div>
          <div className="mt-5 sm:mt-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Room preview</p>
            <h2 className="font-display text-2xl font-semibold">{room?.name ?? "Your family room"}</h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              Keep family conversations in one easy-to-find place. Same invite, every time.
            </p>
            <Button className="mt-4" onClick={() => void startFamily()}>
              Start a family call
            </Button>
          </div>
        </section>
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">Your circle</h2>
            <Link to="/contacts" className="text-sm font-medium text-primary">
              Manage people
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {people.slice(0, 7).map((person, i) => (
              <div key={person.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="grid size-10 place-items-center rounded-full bg-tint-lilac font-display text-sm font-semibold">
                  {i + 1}
                </div>
                <p className="mt-3 font-medium">{person.name}</p>
                <p className="text-sm text-muted">{person.phone ? formatPhone(person.phone) : person.note || "Family"}</p>
              </div>
            ))}
            <button
              type="button"
              onClick={() => openDial(true)}
              className="rounded-xl border border-dashed border-border bg-surface p-4 text-left hover:bg-surface-2"
            >
              <div className="grid size-10 place-items-center rounded-full bg-tint-lilac text-primary">
                <Plus className="size-5" />
              </div>
              <p className="mt-3 font-medium">Invite family</p>
              <p className="text-sm text-muted">Save a number, then call</p>
            </button>
          </div>
        </section>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <Link to="/contacts">
              <UserPlus className="size-4" />
              Add a number
            </Link>
          </Button>
          {room ? (
            <Button asChild variant="secondary">
              <Link to="/call/$code" params={{ code: room.code }}>
                <Video className="size-4" />
                Open room {room.code}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
