import { Link, useNavigate } from "@tanstack/react-router";
import {
  Copy,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useP2PRoom } from "@/lib/multiplayer";
import type { AuraAction } from "@/lib/meetx/aura";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { consumeAutoJoin } from "@/lib/meetx/auto-join";
import { requestMedia, setTrackEnabled, stopStream, polishTracks, QUALITY_LABEL, type CallQuality } from "@/lib/meetx/media";
import { incomingVideoRole } from "@/lib/meetx/screen-role";
import { useMeetSettings } from "@/lib/meetx/settings-store";
import { getRoomByCode, outgoingRing } from "@/lib/meetx/server";
import type { ChatMessage, ChatPayload, MeetRoom, PresencePayload } from "@/lib/meetx/types";
import { cn } from "@/lib/utils";
import { MeetDocks } from "./meet-docks";
import { MeetXWordmark } from "./logo";

const GUEST_KEY = "meetx.guest-name";

export function CallPage({ code }: { code: string }) {
  const { user, isPending } = useCurrentUserState();
  const [room, setRoom] = useState<MeetRoom | null | undefined>(undefined);
  const [guestName, setGuestName] = useState("");
  const [ready, setReady] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const autoStarted = useRef(false);
  const callQuality = useMeetSettings((s) => s.callQuality);
  const noiseSuppression = useMeetSettings((s) => s.noiseSuppression);

  useEffect(() => {
    const saved = sessionStorage.getItem(GUEST_KEY) ?? "";
    setGuestName(saved);
    void getRoomByCode({ data: code }).then(setRoom).catch(() => setRoom(null));
  }, [code]);

  const media: "audio" | "video" = room?.media ?? "video";

  async function enter(name = guestName) {
    setError(null);
    const display = name.trim() || "Guest";
    setGuestName(display);
    sessionStorage.setItem(GUEST_KEY, display);
    try {
      const s = await requestMedia(media === "audio" ? "audio" : "video", {
        quality: callQuality,
        noiseSuppression,
      });
      setTrackEnabled(s, "audio", mic);
      if (media === "video") setTrackEnabled(s, "video", cam);
      setStream(s);
      setReady(true);
    } catch {
      setError("Camera or microphone was blocked. Allow access, or join with chat only.");
      setStream(new MediaStream());
      setReady(true);
    }
  }

  useEffect(() => {
    if (!room || isPending || autoStarted.current) return;
    if (!consumeAutoJoin(code)) return;
    autoStarted.current = true;
    const name = user?.displayName || sessionStorage.getItem(GUEST_KEY) || "You";
    void enter(name);
    // enter is recreated each render; this should run once per call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, code, user, isPending]);

  if (room === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg text-muted">
        Opening room…
      </div>
    );
  }

  if (!ready) {
    return (
      <Lobby
        code={code}
        room={room}
        guestName={guestName}
        setGuestName={setGuestName}
        mic={mic}
        cam={cam}
        setMic={setMic}
        setCam={setCam}
        error={error}
        quality={callQuality}
        onJoin={() => void enter()}
      />
    );
  }

  return (
    <InCall
      code={code}
      room={room}
      name={guestName.trim() || "Guest"}
      stream={stream}
      initialMic={mic}
      initialCam={media === "video" ? cam : false}
      quality={callQuality}
    />
  );
}

function OutgoingStatus({ code }: { code: string }) {
  const { user } = useCurrentUserState();
  const [state, setState] = useState("none");

  useEffect(() => {
    if (!user) return;
    let live = true;
    async function poll() {
      try {
        const row = await outgoingRing({ data: code });
        if (live) setState(row.state);
      } catch {
        /* status is optional */
      }
    }
    void poll();
    const id = window.setInterval(() => void poll(), 2000);
    return () => {
      live = false;
      window.clearInterval(id);
    };
  }, [user, code]);

  const copy =
    state === "ringing"
      ? "Ringing them in MeetX. Their screen shows a call popup while the app is open."
      : state === "accepted"
        ? "They accepted. You are on the same internet call."
        : state === "declined"
          ? "They declined the call."
          : state === "missed"
            ? "They did not answer."
            : "Internet call. A popup appears on their MeetX only if this number is saved in their settings and the app is open.";

  return <p className="mt-2 text-sm text-muted">{copy}</p>;
}

function Lobby({
  code,
  room,
  guestName,
  setGuestName,
  mic,
  cam,
  setMic,
  setCam,
  error,
  quality,
  onJoin,
}: {
  code: string;
  room: MeetRoom | null;
  guestName: string;
  setGuestName: (v: string) => void;
  mic: boolean;
  cam: boolean;
  setMic: (v: boolean) => void;
  setCam: (v: boolean) => void;
  error: string | null;
  quality: CallQuality;
  onJoin: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const preview = useRef<MediaStream | null>(null);
  const isVideo = (room?.media ?? "video") === "video";
  const setCallQuality = useMeetSettings((s) => s.setCallQuality);
  const noiseSuppression = useMeetSettings((s) => s.noiseSuppression);

  useEffect(() => {
    if (!isVideo || !cam) return;
    let cancelled = false;
    requestMedia("video", { quality, noiseSuppression })
      .then((s) => {
        if (cancelled) {
          stopStream(s);
          return;
        }
        s.getAudioTracks().forEach((t) => t.stop());
        preview.current = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      stopStream(preview.current);
      preview.current = null;
    };
  }, [isVideo, cam, quality, noiseSuppression]);

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="mx-auto flex h-14 max-w-lg items-center px-4">
        <Link to="/" className="text-fg">
          <MeetXWordmark />
        </Link>
      </header>
      <main className="mx-auto w-full max-w-lg space-y-5 px-4 py-6">
        <div>
          <p className="text-sm text-muted">{isVideo ? "Video room" : "Audio room"}</p>
          <h1 className="font-display text-3xl font-semibold">{room?.name ?? "MeetX room"}</h1>
          <p className="mt-1 font-mono text-sm text-subtle">{code}</p>
          <OutgoingStatus code={code} />
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          {isVideo && cam ? (
            <video
              ref={videoRef}
              className="aspect-video w-full scale-x-[-1] object-cover"
              autoPlay
              muted
              playsInline
            />
          ) : (
            <div className="grid aspect-video place-items-center text-muted">
              {isVideo ? "Camera is off" : "Audio room"}
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-muted" htmlFor="display-name">
            Your name
          </label>
          <Input
            id="display-name"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="How others will see you"
          />
        </div>
        <div className="flex gap-2">
          <Button type="button" variant={mic ? "secondary" : "outline"} onClick={() => setMic(!mic)}>
            {mic ? <Mic className="size-4" /> : <MicOff className="size-4" />}
            {mic ? "Mic on" : "Mic off"}
          </Button>
          {isVideo ? (
            <Button type="button" variant={cam ? "secondary" : "outline"} onClick={() => setCam(!cam)}>
              {cam ? <Video className="size-4" /> : <VideoOff className="size-4" />}
              {cam ? "Camera on" : "Camera off"}
            </Button>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-muted">Call quality</p>
          <div className="grid grid-cols-3 gap-2">
            {(["hd", "balanced", "saver"] as const).map((q) => (
              <Button
                key={q}
                type="button"
                variant={quality === q ? "default" : "secondary"}
                onClick={() => setCallQuality(q)}
              >
                {QUALITY_LABEL[q]}
              </Button>
            ))}
          </div>
          <p className="text-xs text-subtle">HD uses a sharper camera and a cleaner voice path.</p>
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button className="w-full" onClick={onJoin}>
          Join room
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={() => {
            const link = `${window.location.origin}/call/${code}`;
            void navigator.clipboard.writeText(link).then(
              () => toast.success("Invite copied. Send it so they can join this room."),
              () => toast.error("Could not copy the invite."),
            );
          }}
        >
          <Copy className="size-4" />
          Copy invite
        </Button>
      </main>
    </div>
  );
}

function linkLabel(
  peers: { connectionState: string }[],
  joined: boolean,
): string {
  if (peers.some((p) => p.connectionState === "connected")) return "Media connected";
  if (peers.some((p) => p.connectionState === "failed")) return "Media failed";
  if (peers.length > 0) return "Connecting media…";
  if (joined) return "Waiting for the other person";
  return "Connecting…";
}

function InCall({
  code,
  room,
  name,
  stream,
  initialMic,
  initialCam,
  quality,
}: {
  code: string;
  room: MeetRoom | null;
  name: string;
  stream: MediaStream | null;
  initialMic: boolean;
  initialCam: boolean;
  quality: CallQuality;
}) {
  const navigate = useNavigate();
  const localRef = useRef<HTMLVideoElement>(null);
  const [mic, setMic] = useState(initialMic);
  const [cam, setCam] = useState(initialCam);
  const [chatOpen, setChatOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [presence, setPresence] = useState<Record<string, { name: string; mic: boolean; cam: boolean }>>({});
  const [remotes, setRemotes] = useState<Record<string, MediaStream>>({});
  const [screens, setScreens] = useState<Record<string, MediaStream>>({});
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const cameraSeen = useRef<Record<string, boolean>>({});
  const isVideo = (room?.media ?? "video") === "video";
  const setCallQuality = useMeetSettings((s) => s.setCallQuality);
  const noiseSuppression = useMeetSettings((s) => s.noiseSuppression);
  const promptedChat = useRef(false);

  useEffect(() => {
    if (!mic && !cam && !promptedChat.current) {
      promptedChat.current = true;
      setChatOpen(true);
    }
  }, [mic, cam]);

  const p2p = useP2PRoom({
    room: code,
    name,
    localStream: stream ?? undefined,
    mediaQuality: quality,
    onTrack: (from, event) => {
      const track = event.track;
      if (track.kind === "video") {
        const role = incomingVideoRole({
          roomMedia: isVideo ? "video" : "audio",
          remoteAlreadyHasCamera: Boolean(cameraSeen.current[from]),
        });
        if (role === "screen") {
          const screen = new MediaStream([track]);
          track.addEventListener("ended", () => {
            setScreens((cur) => {
              const next = { ...cur };
              delete next[from];
              return next;
            });
          });
          setScreens((cur) => ({ ...cur, [from]: screen }));
          return;
        }
        cameraSeen.current[from] = true;
      }
      const incoming = event.streams[0] ?? new MediaStream([track]);
      setRemotes((cur) => {
        const existing = cur[from];
        if (existing) {
          incoming.getTracks().forEach((t) => {
            if (!existing.getTracks().some((x) => x.id === t.id)) existing.addTrack(t);
          });
          return { ...cur, [from]: existing };
        }
        return { ...cur, [from]: incoming };
      });
    },
  });

  useEffect(() => {
    if (localRef.current && stream) localRef.current.srcObject = stream;
  }, [stream]);

  useEffect(() => {
    p2p.setLocalStream(stream);
  }, [stream, p2p.setLocalStream]);

  useEffect(() => {
    if (!stream) return;
    void polishTracks(stream, { quality, noiseSuppression });
    p2p.setMediaQuality(quality);
  }, [quality, noiseSuppression, stream, p2p.setMediaQuality]);

  useEffect(() => {
    return () => stopStream(stream);
  }, [stream]);

  useEffect(() => {
    return p2p.onMessage((_from, data) => {
      const msg = data as ChatPayload | PresencePayload | null;
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "chat") {
        setMessages((cur) =>
          cur.some((m) => m.id === msg.id)
            ? cur
            : [...cur, { id: msg.id, fromId: _from, fromName: msg.fromName, text: msg.text, at: msg.at }],
        );
      } else if (msg.t === "presence") {
        setPresence((cur) => ({ ...cur, [_from]: { name: msg.name, mic: msg.mic, cam: msg.cam } }));
      }
    });
  }, [p2p.onMessage]);

  useEffect(() => {
    if (!p2p.joined) return;
    const payload: PresencePayload = { t: "presence", name, mic, cam };
    p2p.send(payload);
  }, [p2p.joined, p2p.send, mic, cam, name]);

  const tiles = useMemo(() => {
    const list: { id: string; name: string; stream: MediaStream | null; local?: boolean; mic: boolean; cam: boolean; screen?: boolean }[] = [
      { id: "local", name: `${name} (you)`, stream, local: true, mic, cam },
    ];
    if (screenStream) {
      list.push({ id: "local-screen", name: "Your screen", stream: screenStream, local: true, mic: false, cam: true, screen: true });
    }
    for (const peer of p2p.peers) {
      const p = presence[peer.id];
      list.push({
        id: peer.id,
        name: p?.name || peer.name || "Guest",
        stream: remotes[peer.id] ?? null,
        mic: p?.mic ?? true,
        cam: p?.cam ?? true,
      });
      const shared = screens[peer.id];
      if (shared) {
        list.push({
          id: `${peer.id}-screen`,
          name: `${p?.name || peer.name || "Guest"}'s screen`,
          stream: shared,
          mic: false,
          cam: true,
          screen: true,
        });
      }
    }
    return list;
  }, [p2p.peers, remotes, screens, screenStream, presence, stream, name, mic, cam]);

  const featured = tiles.find((tile) => tile.screen) ?? null;
  const peopleTiles = featured ? tiles.filter((tile) => tile.id !== featured.id) : tiles;
  const peopleCount = 1 + p2p.peers.length;

  function toggleMic() {
    const next = !mic;
    setMic(next);
    setTrackEnabled(stream, "audio", next);
  }
  function toggleCam() {
    if (!isVideo) return;
    const next = !cam;
    setCam(next);
    setTrackEnabled(stream, "video", next);
  }
  async function toggleShare() {
    if (screenStream) {
      p2p.setScreenTrack(null);
      setScreenStream(null);
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast.error("This browser cannot share a screen.");
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = display.getVideoTracks()[0];
      if (!track) throw new Error("No screen track");
      track.contentHint = "detail";
      track.addEventListener("ended", () => {
        p2p.setScreenTrack(null);
        setScreenStream(null);
      });
      p2p.setScreenTrack(track);
      setScreenStream(display);
    } catch {
      toast.error("Screen sharing was cancelled or blocked.");
    }
  }
  function leave() {
    p2p.setScreenTrack(null);
    stopStream(stream);
    navigate({ to: "/" });
  }
  function sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const payload: ChatPayload = {
      t: "chat",
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromName: name,
      text: trimmed,
      at: Date.now(),
    };
    p2p.send(payload);
    setMessages((cur) => [
      ...cur,
      { id: payload.id, fromId: p2p.selfId, fromName: name, text: trimmed, at: payload.at },
    ]);
    setDraft("");
  }

  function onAura(action: AuraAction) {
    if (action.type === "mute") {
      if (mic) toggleMic();
    } else if (action.type === "unmute") {
      if (!mic) toggleMic();
    } else if (action.type === "camera_on") {
      if (!cam) toggleCam();
    } else if (action.type === "camera_off") {
      if (cam) toggleCam();
    } else if (action.type === "leave") leave();
    else if (action.type === "open_chat") setChatOpen(true);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Invite copied");
    } catch {
      toast.message(window.location.href);
    }
  }

  return (
    <div className="call-stage flex min-h-dvh flex-col bg-bg text-fg">
      <header className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-semibold">{room?.name ?? "MeetX room"}</p>
          <p className="text-xs text-muted">
            {linkLabel(p2p.peers, p2p.joined)} · {peopleCount} here · {QUALITY_LABEL[quality]} · {code}
          </p>
          {p2p.peers.some((p) => p.connectionState === "failed") ? (
            <p className="text-xs text-danger">
              Media failed. MeetX uses public STUN only. A locked-down network can block the call because no TURN relay is configured.
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const order: CallQuality[] = ["hd", "balanced", "saver"];
              const next = order[(order.indexOf(quality) + 1) % order.length]!;
              setCallQuality(next);
            }}
          >
            {QUALITY_LABEL[quality]}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void copyLink()}>
            <Copy className="size-4" />
            Invite
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
        {featured ? (
          <ParticipantTile tile={featured} isVideo />
        ) : null}
        <div
          className={cn(
            "grid flex-1 gap-2",
            peopleTiles.length === 1 && "grid-cols-1",
            peopleTiles.length === 2 && "grid-cols-1 md:grid-cols-2",
            peopleTiles.length > 2 && "grid-cols-2 lg:grid-cols-3",
          )}
        >
          {peopleTiles.map((tile) => (
            <ParticipantTile key={tile.id} tile={tile} isVideo={isVideo || Boolean(tile.screen)} />
          ))}
        </div>
      </div>

      <div className="sticky bottom-0 z-20 border-t border-border bg-bg/95 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-lg items-center justify-center gap-2">
          <Button type="button" size="icon" variant={mic ? "secondary" : "outline"} onClick={toggleMic} aria-label={mic ? "Mute" : "Unmute"}>
            {mic ? <Mic className="size-5" /> : <MicOff className="size-5" />}
          </Button>
          {isVideo ? (
            <Button type="button" size="icon" variant={cam ? "secondary" : "outline"} onClick={toggleCam} aria-label={cam ? "Camera off" : "Camera on"}>
              {cam ? <Video className="size-5" /> : <VideoOff className="size-5" />}
            </Button>
          ) : null}
          <Button type="button" size="icon" variant={screenStream ? "default" : "secondary"} onClick={() => void toggleShare()} aria-label={screenStream ? "Stop sharing" : "Share screen"}>
            <MonitorUp className="size-5" />
          </Button>
          <Button type="button" size="icon" variant="secondary" onClick={() => setPeopleOpen(true)} aria-label="People">
            <Users className="size-5" />
          </Button>
          <Button type="button" size="icon" variant="secondary" onClick={() => setChatOpen(true)} aria-label="Open chat">
            <MessageSquare className="size-5" />
          </Button>
          <Button type="button" size="icon" variant="danger" onClick={leave} aria-label="Leave">
            <PhoneOff className="size-5" />
          </Button>
        </div>
        {!mic && !cam ? (
          <p className="mt-2 text-center text-xs text-muted">Mic and camera are off. Use chat to keep talking.</p>
        ) : null}
      </div>

      <Sheet open={peopleOpen} onOpenChange={setPeopleOpen}>
        <SheetContent title="People" side="bottom">
          <ul className="max-h-[50vh] space-y-2 overflow-y-auto">
            <li className="rounded-md bg-surface-2 px-3 py-2 text-sm">
              <p className="font-medium">{name} (you)</p>
              <p className="text-xs text-muted">
                {mic ? "Mic on" : "Mic off"} · {cam && isVideo ? "Camera on" : "Camera off"}
                {screenStream ? " · Sharing screen" : ""}
              </p>
            </li>
            {p2p.peers.length === 0 ? (
              <li className="text-sm text-muted">No one else is in this room yet.</li>
            ) : (
              p2p.peers.map((peer) => {
                const p = presence[peer.id];
                return (
                  <li key={peer.id} className="rounded-md bg-surface-2 px-3 py-2 text-sm">
                    <p className="font-medium">{p?.name || peer.name || "Guest"}</p>
                    <p className="text-xs text-muted">
                      {peer.connectionState}
                      {peer.candidateType ? ` · ${peer.candidateType}` : ""}
                      {peer.rttMs != null ? ` · ${peer.rttMs} ms` : ""}
                      {" · "}
                      {p?.mic === false ? "Mic off" : "Mic on"}
                      {screens[peer.id] ? " · Sharing screen" : ""}
                    </p>
                  </li>
                );
              })
            )}
          </ul>
        </SheetContent>
      </Sheet>

      <Sheet open={chatOpen} onOpenChange={setChatOpen}>
        <SheetContent title="Room chat" side="bottom">
          <div className="flex h-[50vh] flex-col">
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="text-sm text-muted">No messages yet. This stays in the room, even with mics off.</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="rounded-md bg-surface-2 px-3 py-2">
                    <p className="text-xs font-medium text-muted">{m.fromName}</p>
                    <p className="text-sm">{m.text}</p>
                  </div>
                ))
              )}
            </div>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                sendChat(draft);
              }}
            >
              <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Message the room" />
              <Button type="submit">Send</Button>
            </form>
          </div>
        </SheetContent>
      </Sheet>

      <MeetDocks inCall onAction={onAura} notes={messages.map((m) => `${m.fromName}: ${m.text}`)} />
    </div>
  );
}

function ParticipantTile({
  tile,
  isVideo,
}: {
  tile: { id: string; name: string; stream: MediaStream | null; local?: boolean; mic: boolean; cam: boolean; screen?: boolean };
  isVideo: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const showVideo = Boolean(tile.stream?.getVideoTracks().some((t) => t.readyState === "live")) && (tile.screen || (isVideo && tile.cam));

  useEffect(() => {
    if (ref.current) ref.current.srcObject = showVideo ? tile.stream : null;
    if (audioRef.current && !tile.local) audioRef.current.srcObject = tile.stream;
  }, [tile.stream, showVideo, tile.local]);

  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-surface">
      {showVideo ? (
        <video
          ref={ref}
          className={cn("aspect-video h-full w-full object-cover", tile.local && !tile.screen && "scale-x-[-1]")}
          autoPlay
          playsInline
          muted={tile.local}
        />
      ) : (
        <div className="grid aspect-video place-items-center">
          <div className="grid size-16 place-items-center rounded-full bg-surface-2 font-display text-2xl font-semibold">
            {tile.name.charAt(0).toUpperCase()}
          </div>
        </div>
      )}
      {!tile.local && !showVideo ? <audio ref={audioRef} autoPlay /> : null}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-bg/70 px-3 py-2 text-xs">
        <span className="truncate">{tile.name}</span>
        <span className="flex items-center gap-2 text-muted">
          {tile.mic ? <Mic className="size-3.5" /> : <MicOff className="size-3.5" />}
          {isVideo ? tile.cam ? <Video className="size-3.5" /> : <VideoOff className="size-3.5" /> : null}
        </span>
      </div>
    </div>
  );
}
