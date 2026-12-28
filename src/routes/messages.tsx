import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/meetx/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { createRoom, listMyRooms, listRoomMessages, sendRoomMessage } from "@/lib/meetx/server";
import type { MeetRoom, RoomMessage } from "@/lib/meetx/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/messages")({ component: MessagesPage });

function MessagesPage() {
  const { user, isPending } = useCurrentUserState();
  const [rooms, setRooms] = useState<MeetRoom[] | null>(null);
  const [active, setActive] = useState<string>("");
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    void listMyRooms()
      .then((rows) => {
        const family = rows.filter((r) => r.purpose === "family");
        setRooms(family.length ? family : rows);
        setActive((cur) => cur || family[0]?.code || rows[0]?.code || "");
      })
      .catch(() => setRooms([]));
  }, [user]);

  useEffect(() => {
    if (!active) return;
    void listRoomMessages({ data: active })
      .then(setMessages)
      .catch(() => setMessages([]));
  }, [active]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages]);

  if (isPending) return <AppShell><div className="h-32 animate-pulse rounded-xl bg-surface" /></AppShell>;
  if (!user) return <RedirectToSignIn />;

  async function ensureRoom() {
    try {
      const room = await createRoom({
        data: { name: "Family room", purpose: "family", media: "video", persistent: true },
      });
      setRooms([room]);
      setActive(room.code);
    } catch {
      toast.error("Could not open a family chat.");
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || !active) return;
    try {
      const row = await sendRoomMessage({ data: { roomCode: active, text } });
      setMessages((cur) => [...cur, row]);
      setDraft("");
    } catch {
      toast.error("Could not send that note.");
    }
  }

  const current = rooms?.find((r) => r.code === active);

  return (
    <AppShell crumb="Messages">
      <div className="space-y-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Stay in the loop</p>
          <h1 className="font-display text-4xl font-semibold">Messages</h1>
          <p className="mt-1 text-muted">A place for quick notes when it is not a good time to call.</p>
        </div>
        {!rooms || rooms.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-6">
            <p className="text-sm text-muted">Start a family room to keep a quiet thread going.</p>
            <Button className="mt-4" onClick={() => void ensureRoom()}>
              Create family chat
            </Button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-subtle">Conversation</p>
                <p className="font-display text-lg font-semibold">{current?.name ?? "Family room chat"}</p>
              </div>
              {rooms.length > 1 ? (
                <select
                  className="h-10 rounded-md border border-border bg-surface px-2 text-sm"
                  value={active}
                  onChange={(e) => setActive(e.target.value)}
                  aria-label="Choose room thread"
                >
                  {rooms.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
            <div ref={scroller} className="flex min-h-80 flex-col gap-2 overflow-y-auto px-4 py-4">
              {messages.length === 0 ? (
                <p className="text-sm text-muted">No notes yet. Write something for the family.</p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      "max-w-[80%] rounded-lg px-3 py-2 text-sm",
                      m.mine ? "self-end bg-primary text-primary-fg" : "self-start bg-tint-lilac text-fg",
                    )}
                  >
                    {m.text}
                  </div>
                ))
              )}
            </div>
            <form
              className="flex gap-2 border-t border-border p-3"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message…"
                aria-label="Write a message"
              />
              <Button type="submit" disabled={!draft.trim()}>
                Send
              </Button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
