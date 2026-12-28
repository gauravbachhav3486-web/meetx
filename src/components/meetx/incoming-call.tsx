import { useNavigate } from "@tanstack/react-router";
import { Phone, PhoneOff, Video } from "lucide-react";
import { useEffect, useState } from "react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { markAutoJoin } from "@/lib/meetx/auto-join";
import { answerRing, listIncoming } from "@/lib/meetx/server";
import type { IncomingRing } from "@/lib/meetx/types";

function startRingTone(): () => void {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return () => {};
  const ctx = new Ctx();
  let stopped = false;
  const blip = (freq: number, at: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.05, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.3);
  };
  const pair = () => {
    if (stopped) return;
    const now = ctx.currentTime;
    blip(480, now);
    blip(620, now + 0.34);
  };
  void ctx.resume().then(pair).catch(() => {});
  const id = window.setInterval(pair, 2400);
  return () => {
    stopped = true;
    window.clearInterval(id);
    void ctx.close();
  };
}

export function IncomingCall() {
  const { user } = useCurrentUserState();
  const navigate = useNavigate();
  const [ring, setRing] = useState<IncomingRing | null>(null);

  useEffect(() => {
    if (!user) return;
    let live = true;
    async function poll() {
      try {
        const rows = await listIncoming();
        if (live) setRing(rows[0] ?? null);
      } catch {
        /* keep the last ring if the network blips */
      }
    }
    void poll();
    const id = window.setInterval(() => void poll(), 2000);
    return () => {
      live = false;
      window.clearInterval(id);
    };
  }, [user]);

  useEffect(() => {
    if (!ring) return;
    return startRingTone();
  }, [ring?.id]);

  if (!user || !ring) return null;

  async function respond(accept: boolean) {
    const current = ring;
    if (!current) return;
    setRing(null);
    try {
      const result = await answerRing({ data: { id: current.id, accept } });
      if (accept && result.ok) {
        markAutoJoin(result.roomCode);
        navigate({ to: "/call/$code", params: { code: result.roomCode } });
      }
    } catch {
      setRing(current);
    }
  }

  const video = ring.media === "video";

  return (
    <div
      role="dialog"
      aria-label="Incoming call"
      className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 w-[min(calc(100vw-2rem),18rem)] rounded-xl border border-border bg-surface p-3 shadow-soft md:bottom-6"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-tint-lilac text-primary">
          {video ? <Video className="size-5" /> : <Phone className="size-5" />}
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted">{video ? "Video call" : "Audio call"}</p>
          <p className="truncate font-medium">{ring.fromName}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => void respond(false)}
          className="grid size-11 place-items-center rounded-full bg-danger text-fg"
          aria-label="Decline"
        >
          <PhoneOff className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => void respond(true)}
          className="grid size-11 place-items-center rounded-full bg-success text-fg"
          aria-label="Accept"
        >
          <Phone className="size-4" />
        </button>
      </div>
    </div>
  );
}
