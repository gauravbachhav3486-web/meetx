import { Link } from "@tanstack/react-router";
import { Mic, Shield, Sparkles, Video } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isRoomCode } from "@/lib/meetx/codes";
import { MeetDocks } from "./meet-docks";
import { MeetXWordmark } from "./logo";

export function Landing() {
  const [code, setCode] = useState("");
  const valid = isRoomCode(code.trim());

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <MeetXWordmark />
        <Button asChild variant="secondary" size="sm">
          <Link to="/login">Sign in</Link>
        </Button>
      </header>
      <main className="mx-auto grid max-w-6xl gap-12 px-4 py-10 pb-28 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <p className="text-sm font-medium text-muted">Video and audio rooms, on your terms</p>
          <h1 className="mt-3 max-w-xl font-display text-4xl font-semibold sm:text-5xl">
            MeetX is the room. AURA is the host who actually listens.
          </h1>
          <p className="mt-4 max-w-lg text-muted">
            Family rooms that stay. Meetings for class, business, and commercial work. Chat when
            cameras are off. Works in a phone, tablet, or desktop browser.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild>
              <Link to="/login">Start a room</Link>
            </Button>
            <form
              className="flex flex-1 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
              }}
            >
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Have a code?"
                aria-label="Join with code"
              />
              {valid ? (
                <Button asChild variant="secondary">
                  <Link to="/call/$code" params={{ code: code.trim() }}>
                    Join
                  </Link>
                </Button>
              ) : (
                <Button type="button" variant="secondary" disabled>
                  Join
                </Button>
              )}
            </form>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Feature icon={Video} title="Stage rooms" body="Video or audio, up to eight people, invite by link." />
          <Feature icon={Mic} title="Quiet chat" body="Turn cameras and mics off. Keep talking in the sidebar." />
          <Feature icon={Sparkles} title="AURA" body="Say ok AURA to start a room or call someone by name." />
          <Feature icon={Shield} title="Your permissions" body="Camera, microphone, and an optional voice check stay in your control." />
        </div>
      </main>
      <MeetDocks forceAuraFab />
    </div>
  );
}

function Feature({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof Video;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <Icon className="size-5 text-primary" />
      <p className="mt-3 font-display text-lg font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">{body}</p>
    </div>
  );
}
