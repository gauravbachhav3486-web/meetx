import { Link, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { ArrowUpRight, Bell, Heart, MessageSquare, Plus, Video } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { isRoomCode } from "@/lib/meetx/codes";
import { useDocksStore } from "@/lib/meetx/docks-store";
import { createRoom, listContacts, listIncoming, listMeetings, listMyRooms } from "@/lib/meetx/server";
import { PURPOSE_LABEL, type IncomingRing, type MeetContact, type MeetMeeting, type MeetRoom } from "@/lib/meetx/types";
import { AuraPanel } from "./aura-panel";
import { CreateRoomForm } from "./create-room-form";
import { CallByNumberCard } from "./dial-pad";
import { InstallOnDevice } from "./install-app";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function HomeDashboard({ displayName }: { displayName: string }) {
  const navigate = useNavigate();
  const setAuraOpen = useDocksStore((s) => s.setAuraOpen);
  const [rooms, setRooms] = useState<MeetRoom[] | null>(null);
  const [meetings, setMeetings] = useState<MeetMeeting[] | null>(null);
  const [contacts, setContacts] = useState<MeetContact[] | null>(null);
  const [rings, setRings] = useState<IncomingRing[]>([]);
  const [joinCode, setJoinCode] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([listMyRooms(), listMeetings(), listContacts(), listIncoming()])
      .then(([roomRows, meetingRows, contactRows, ringRows]) => {
        if (!live) return;
        setRooms(roomRows);
        setMeetings(meetingRows);
        setContacts(contactRows);
        setRings(ringRows);
      })
      .catch(() => {
        if (!live) return;
        setRooms([]);
        setMeetings([]);
        setContacts([]);
        toast.error("Could not load your workspace.");
      });
    return () => {
      live = false;
    };
  }, []);

  async function startFamily() {
    const existing = rooms?.find((r) => r.purpose === "family");
    if (existing) {
      navigate({ to: "/call/$code", params: { code: existing.code } });
      return;
    }
    try {
      const room = await createRoom({
        data: { name: "Family room", purpose: "family", media: "video", persistent: true },
      });
      navigate({ to: "/call/$code", params: { code: room.code } });
    } catch {
      toast.error("Could not start the family room.");
    }
  }

  const now = Date.now();
  const upcoming = (meetings ?? [])
    .filter((m) => new Date(m.startsAt).getTime() >= now - 3600_000)
    .slice(0, 4);
  const recentMeetings = (meetings ?? [])
    .filter((m) => new Date(m.startsAt).getTime() < now - 3600_000)
    .slice(-4)
    .reverse();
  const recentRooms = (rooms ?? []).slice(0, 4);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <section className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-muted">{format(new Date(), "EEEE, MMMM d")}</p>
            <h1 className="mt-1 font-display text-3xl font-semibold">
              {greeting()}, {displayName}
            </h1>
            <p className="mt-1 text-sm text-muted">Your rooms, meetings, and AURA in one workspace.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                New meeting
                <Plus className="size-4" />
              </Button>
            </DialogTrigger>
            <DialogContent title="New meeting">
              <CreateRoomForm onDone={() => setOpen(false)} />
            </DialogContent>
          </Dialog>
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          <Stat label="Rooms" value={rooms === null ? "…" : String(rooms.length)} href="/" />
          <Stat label="Coming up" value={meetings === null ? "…" : String(upcoming.length)} href="/schedule" search={{ view: "list" }} />
          <Stat label="Contacts" value={contacts === null ? "…" : String(contacts.length)} href="/contacts" />
        </section>

        <InstallOnDevice />

        <section className="grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => void startFamily()}
            className="flex min-h-32 flex-col justify-between rounded-xl border border-border bg-surface p-4 text-left shadow-border transition-colors duration-150 hover:bg-surface-2"
          >
            <span className="grid size-10 place-items-center rounded-lg bg-surface-2 text-primary">
              <Heart className="size-4" />
            </span>
            <span>
              <span className="block font-medium">Family room</span>
              <span className="mt-0.5 block text-sm text-muted">Open the standing family call</span>
            </span>
          </button>
          <form
            className="flex min-h-32 flex-col justify-between rounded-xl border border-border bg-surface p-4 shadow-border"
            onSubmit={(e) => {
              e.preventDefault();
              const code = joinCode.trim().replace(/^.*[/=]/, "");
              if (!isRoomCode(code)) {
                toast.error("Enter a valid room code.");
                return;
              }
              navigate({ to: "/call/$code", params: { code } });
            }}
          >
            <p className="font-medium">Join with a code</p>
            <Input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Code"
              aria-label="Join with code"
              className="mt-3"
            />
            <Button type="submit" size="sm" variant="secondary" className="mt-2 w-full">
              Join
            </Button>
          </form>
          <CallByNumberCard />
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Bell className="size-4 text-primary" />
              Notifications
            </h2>
          </div>
          {rings.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted">
              No live calls waiting. An incoming MeetX call appears here and as a popup.
            </p>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border bg-surface">
              {rings.map((ring) => (
                <li key={ring.id} className="border-b border-border last:border-b-0">
                  <Link
                    to="/call/$code"
                    params={{ code: ring.roomCode }}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2"
                  >
                    <span>
                      <span className="block font-medium">{ring.fromName} is calling</span>
                      <span className="block text-sm text-muted">{ring.media === "audio" ? "Audio" : "Video"}</span>
                    </span>
                    <ArrowUpRight className="size-4 text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Upcoming meetings</h2>
            <Link to="/schedule" search={{ view: "list" }} className="text-sm font-medium text-primary">
              See all
            </Link>
          </div>
          {meetings === null ? (
            <div className="h-16 animate-pulse rounded-xl bg-surface-2" />
          ) : upcoming.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted">
              Nothing scheduled. Add a meeting when you have a time.
            </p>
          ) : (
            <MeetingList items={upcoming} />
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recent meetings</h2>
            <Link to="/schedule" search={{ view: "calendar" }} className="text-sm font-medium text-primary">
              Calendar
            </Link>
          </div>
          {meetings === null ? (
            <div className="h-16 animate-pulse rounded-xl bg-surface-2" />
          ) : recentMeetings.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted">
              No earlier meetings yet.
            </p>
          ) : (
            <MeetingList items={recentMeetings} />
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recent conversations</h2>
            <Link to="/messages" className="text-sm font-medium text-primary">
              Messages
            </Link>
          </div>
          {rooms === null ? (
            <div className="h-16 animate-pulse rounded-xl bg-surface-2" />
          ) : recentRooms.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted">
              No rooms yet. Start a meeting, then notes and call chat stay with that room.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {recentRooms.map((room) => (
                <li key={room.id}>
                  <Link
                    to="/messages"
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 hover:bg-surface-2"
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-medium">
                        <MessageSquare className="size-4 shrink-0 text-primary" />
                        <span className="truncate">{room.name}</span>
                      </span>
                      <span className="block text-sm text-muted">
                        {PURPOSE_LABEL[room.purpose]} · {room.code}
                      </span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div id="aura" className="hidden lg:block">
        <AuraPanel />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  href,
  search,
}: {
  label: string;
  value: string;
  href: "/" | "/schedule" | "/contacts";
  search?: { view: "list" | "calendar" };
}) {
  return (
    <Link
      to={href}
      search={search}
      className="rounded-xl border border-border bg-surface px-4 py-4 shadow-border hover:bg-surface-2"
    >
      <p className="text-xs uppercase tracking-wide text-subtle">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold text-primary">{value}</p>
    </Link>
  );
}

function MeetingList({ items }: { items: MeetMeeting[] }) {
  return (
    <ul className="overflow-hidden rounded-xl border border-border bg-surface">
      {items.map((m) => (
        <li key={m.id} className="border-b border-border last:border-b-0">
          <Link
            to="/call/$code"
            params={{ code: m.roomCode }}
            className="flex items-center gap-4 px-4 py-3 hover:bg-surface-2"
          >
            <div className="w-14 shrink-0 text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                {format(new Date(m.startsAt), "MMM")}
              </p>
              <p className="font-display text-xl font-semibold leading-none">{format(new Date(m.startsAt), "d")}</p>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{m.title}</p>
              <p className="text-sm text-muted">
                {format(new Date(m.startsAt), "p")} · {PURPOSE_LABEL[m.purpose]}
              </p>
            </div>
            <Video className="size-4 shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}