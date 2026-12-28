import { Link, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { ArrowUpRight, Heart, Plus, Video } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createRoom, listMeetings, listMyRooms } from "@/lib/meetx/server";
import { PURPOSE_LABEL, type MeetMeeting, type MeetRoom } from "@/lib/meetx/types";
import { isRoomCode } from "@/lib/meetx/codes";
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
  const [rooms, setRooms] = useState<MeetRoom[] | null>(null);
  const [meetings, setMeetings] = useState<MeetMeeting[]>([]);
  const [joinCode, setJoinCode] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([listMyRooms(), listMeetings()])
      .then(([r, m]) => {
        if (!live) return;
        setRooms(r);
        setMeetings(m.filter((x) => new Date(x.startsAt).getTime() >= Date.now() - 3600_000));
      })
      .catch(() => {
        if (live) setRooms([]);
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

  const upcoming = meetings.slice(0, 4);
  const recent = (rooms ?? []).slice(0, 4);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <section className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-muted">{format(new Date(), "EEEE, MMMM d")}</p>
            <h1 className="mt-1 font-display text-3xl font-semibold">
              {greeting()}, {displayName}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {rooms === null
                ? "Loading your workspace."
                : `${rooms.length} room${rooms.length === 1 ? "" : "s"} · ${meetings.length} coming up`}
            </p>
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
            <h2 className="font-display text-lg font-semibold">Your rooms</h2>
            <Link to="/family" className="text-sm font-medium text-primary">
              Family
            </Link>
          </div>
          {rooms === null ? (
            <div className="h-16 animate-pulse rounded-xl bg-surface-2" />
          ) : recent.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted">
              No rooms yet. Start a meeting or open the family room.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {recent.map((room) => (
                <li key={room.id}>
                  <Link
                    to="/call/$code"
                    params={{ code: room.code }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 hover:bg-surface-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{room.name}</span>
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

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Schedule</h2>
            <Link to="/schedule" className="text-sm font-medium text-primary">
              See all
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted">
              Nothing scheduled. Add a meeting when you have a time.
            </p>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border bg-surface">
              {upcoming.map((m) => (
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
                      <p className="font-display text-xl font-semibold leading-none">
                        {format(new Date(m.startsAt), "d")}
                      </p>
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
          )}
        </section>
      </div>
      <div className="hidden lg:block">
        <AuraPanel />
      </div>
    </div>
  );
}
