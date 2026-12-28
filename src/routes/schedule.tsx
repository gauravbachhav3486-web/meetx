import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/meetx/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { deleteMeeting, listMeetings, scheduleMeeting, createRoom } from "@/lib/meetx/server";
import { PURPOSE_LABEL, PURPOSES, type MeetMeeting, type MediaKind, type RoomPurpose } from "@/lib/meetx/types";

export const Route = createFileRoute("/schedule")({ component: SchedulePage });

function SchedulePage() {
  const { user, isPending } = useCurrentUserState();
  const navigate = useNavigate();
  const [rows, setRows] = useState<MeetMeeting[] | null>(null);
  const [title, setTitle] = useState("");
  const [purpose, setPurpose] = useState<RoomPurpose>("meeting");
  const [media, setMedia] = useState<MediaKind>("video");
  const [startsAt, setStartsAt] = useState("");

  useEffect(() => {
    if (!user) return;
    void listMeetings()
      .then(setRows)
      .catch(() => setRows([]));
  }, [user]);

  if (isPending) return <AppShell><div className="h-32 animate-pulse rounded-xl bg-surface" /></AppShell>;
  if (!user) return <RedirectToSignIn />;

  async function startNow(purpose: RoomPurpose) {
    try {
      const room = await createRoom({
        data: {
          name: PURPOSE_LABEL[purpose],
          purpose,
          media: "video",
          persistent: true,
        },
      });
      navigate({ to: "/call/$code", params: { code: room.code } });
    } catch {
      toast.error("Could not open that room.");
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-semibold">Meetings</h1>
          <p className="mt-1 text-sm text-muted">
            Start an education, business, or commercial room now, or schedule one and share the code.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["education", "business", "commercial"] as const).map((purpose) => (
            <button
              key={purpose}
              type="button"
              onClick={() => void startNow(purpose)}
              className="rounded-xl border border-border bg-surface px-4 py-4 text-left hover:bg-surface-2"
            >
              <p className="font-medium">{PURPOSE_LABEL[purpose]}</p>
              <p className="mt-1 text-sm text-muted">Open a video room now</p>
            </button>
          ))}
        </div>
        <form
          className="grid gap-3 rounded-xl border border-border bg-surface p-4 md:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!startsAt) {
              toast.error("Pick a start time.");
              return;
            }
            try {
              const row = await scheduleMeeting({
                data: { title, purpose, media, startsAt: new Date(startsAt).toISOString() },
              });
              setRows((cur) => [...(cur ?? []), row].sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
              setTitle("");
            } catch {
              toast.error("Could not schedule that meeting.");
            }
          }}
        >
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Parent-teacher review" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="purpose">Purpose</Label>
            <select
              id="purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as RoomPurpose)}
              className="h-11 w-full rounded-md border border-border bg-bg px-3 text-sm"
            >
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {PURPOSE_LABEL[p]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="when">Starts</Label>
            <Input id="when" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </div>
          <div className="flex gap-2 md:col-span-2">
            <Button type="button" variant={media === "video" ? "default" : "secondary"} onClick={() => setMedia("video")}>
              Video
            </Button>
            <Button type="button" variant={media === "audio" ? "success" : "secondary"} onClick={() => setMedia("audio")}>
              Audio
            </Button>
            <Button type="submit" className="ml-auto">
              Schedule
            </Button>
          </div>
        </form>
        {rows === null ? (
          <div className="h-24 animate-pulse rounded-xl bg-surface" />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted">Nothing scheduled. Create a session and share the room from the call screen.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
            {rows.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-medium">{m.title}</p>
                  <p className="text-sm text-muted">
                    {PURPOSE_LABEL[m.purpose]} · {format(new Date(m.startsAt), "EEE, MMM d · p")} · {m.roomCode}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button asChild size="sm" variant="secondary">
                    <Link to="/call/$code" params={{ code: m.roomCode }}>
                      Open
                    </Link>
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      void deleteMeeting({ data: m.id });
                      setRows((cur) => (cur ?? []).filter((x) => x.id !== m.id));
                    }}
                    aria-label="Remove meeting"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
