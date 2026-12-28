import { useNavigate } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { interpretAura, type AuraAction, type AuraTurn } from "@/lib/meetx/aura";
import { markAutoJoin } from "@/lib/meetx/auto-join";
import { localAuraIntent, localCompanionReply } from "@/lib/meetx/aura-local";
import { useDocksStore } from "@/lib/meetx/docks-store";
import { formatPhone, toTelHref } from "@/lib/meetx/phone";
import { addContact, createRoom, listContacts, startNumberCall, updateContactRoom } from "@/lib/meetx/server";
import { useMeetSettings } from "@/lib/meetx/settings-store";
import { speak, speechSupported, startWakeListener } from "@/lib/meetx/speech";
import { captureVoiceprint, compareVoiceprints, loadVoiceprint } from "@/lib/meetx/voiceprint";

type Status = "idle" | "listening" | "command";

export type AuraSession = {
  status: Status;
  log: AuraTurn[];
  input: string;
  setInput: (value: string) => void;
  busy: boolean;
  send: (text?: string) => void;
  supported: boolean;
};

export function useAuraSession({
  inCall,
  onAction,
  openOnWake,
}: {
  inCall?: boolean;
  onAction?: (action: AuraAction) => void;
  openOnWake?: () => void;
}): AuraSession {
  const navigate = useNavigate();
  const { user } = useCurrentUserState();
  const auraListen = useMeetSettings((s) => s.auraListen);
  const voiceId = useMeetSettings((s) => s.voiceId);
  const [status, setStatus] = useState<Status>("idle");
  const [log, setLog] = useState<AuraTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const logRef = useRef(log);
  logRef.current = log;

  async function dispatch(action: AuraAction) {
    if (onAction) {
      const local = ["mute", "unmute", "camera_on", "camera_off", "leave", "open_chat"].includes(action.type);
      if (local) {
        onAction(action);
        return;
      }
    }
    if (action.type === "join_room") {
      navigate({ to: "/call/$code", params: { code: action.code } });
      return;
    }
    if (action.type === "start_call") {
      if (!user) {
        toast.message("Sign in to open a room.");
        navigate({ to: "/login" });
        return;
      }
      const room = await createRoom({
        data: {
          name: action.name || (action.media === "audio" ? "Audio room" : "Video room"),
          purpose: action.purpose ?? "meeting",
          media: action.media,
          persistent: action.purpose === "family",
        },
      });
      navigate({ to: "/call/$code", params: { code: room.code } });
      return;
    }
    if (action.type === "call_number" && action.media !== "video") {
      const link = document.createElement("a");
      link.href = toTelHref(action.phone);
      link.click();
      toast.message("Opening your phone so that number can ring.");
      if (user) {
        void addContact({ data: { phone: action.phone, name: formatPhone(action.phone) } }).catch(() => {});
      }
      return;
    }
    if (action.type === "call_number") {
      if (!user) {
        navigate({ to: "/login" });
        return;
      }
      const result = await startNumberCall({
        data: { phone: action.phone, media: action.media, save: true },
      });
      toast.message(
        result.ringing
          ? `Ringing ${result.contact.name} on MeetX.`
          : `Calling ${result.contact.name}. Share the invite so they can join MeetX.`,
      );
      markAutoJoin(result.room.code);
      navigate({ to: "/call/$code", params: { code: result.room.code } });
      return;
    }
    if (action.type === "call_contact") {
      if (!user) {
        navigate({ to: "/login" });
        return;
      }
      const contacts = await listContacts();
      const match =
        contacts.find((c) => c.name.toLowerCase() === action.name.toLowerCase()) ??
        contacts.find((c) => c.name.toLowerCase().includes(action.name.toLowerCase()));
      if (match?.phone && action.media !== "video") {
        const link = document.createElement("a");
        link.href = toTelHref(match.phone);
        link.click();
        toast.message(`Opening your phone to call ${match.name}.`);
        return;
      }
      if (match?.phone) {
        const result = await startNumberCall({
          data: { phone: match.phone, media: action.media, name: match.name, save: true },
        });
        markAutoJoin(result.room.code);
        navigate({ to: "/call/$code", params: { code: result.room.code } });
        return;
      }
      if (match?.roomCode) {
        navigate({ to: "/call/$code", params: { code: match.roomCode } });
        return;
      }
      const room = await createRoom({
        data: {
          name: `Call with ${match?.name ?? action.name}`,
          purpose: "family",
          media: action.media,
          persistent: true,
        },
      });
      if (match) {
        await updateContactRoom({ data: { id: match.id, roomCode: room.code } });
      } else {
        await addContact({
          data: { name: action.name.replace(/\b\w/g, (c) => c.toUpperCase()), roomCode: room.code },
        });
      }
      toast.message(`Opening a room for ${action.name}. Share the invite so they can join.`);
      markAutoJoin(room.code);
      navigate({ to: "/call/$code", params: { code: room.code } });
    }
  }

  async function runCommand(text: string, fromVoice: boolean) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setLog((l) => [...l, { role: "you", text: trimmed }]);
    setInput("");
    setBusy(true);

    if (/call by number|dial pad|dial a number/i.test(trimmed)) {
      useDocksStore.getState().setDialOpen(true);
      const reply = "Dial pad is open. Enter the number, then tap Call this phone.";
      setLog((l) => [...l, { role: "aura", text: reply }]);
      speak(reply);
      setBusy(false);
      return;
    }

    if (fromVoice && voiceId) {
      const stored = loadVoiceprint();
      if (stored) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const live = await captureVoiceprint(stream, 700);
          stream.getTracks().forEach((t) => t.stop());
          if (compareVoiceprints(stored, live) < 0.82) {
            const reply = "I did not recognize your voice. Please try again, or type the command.";
            setLog((l) => [...l, { role: "aura", text: reply }]);
            speak(reply);
            setBusy(false);
            return;
          }
        } catch {
          /* continue without voice check if mic blocked mid-command */
        }
      }
    }

    try {
      const result = user
        ? await interpretAura({
            data: { text: trimmed, inCall: Boolean(inCall), history: logRef.current.slice(-8) },
          })
        : { ok: true, reply: localCompanionReply(trimmed), action: localAuraIntent(trimmed) };
      setLog((l) => [...l, { role: "aura", text: result.reply }]);
      speak(result.reply);
      if (result.action) await dispatch(result.action);
    } catch {
      const action = localAuraIntent(trimmed);
      try {
        if (action) await dispatch(action);
      } catch {
        toast.error("I could not finish that.");
      }
      const reply = action ? "On it." : localCompanionReply(trimmed);
      setLog((l) => [...l, { role: "aura", text: reply }]);
      speak(reply);
    } finally {
      setBusy(false);
    }
  }

  const runRef = useRef(runCommand);
  runRef.current = runCommand;

  useEffect(() => {
    if (!auraListen || !speechSupported()) {
      setStatus("idle");
      return;
    }
    return startWakeListener({
      onWake: () => {
        openOnWake?.();
        speak("Yes?");
      },
      onCommand: (text) => void runRef.current(text, true),
      onStatus: setStatus,
    });
  }, [auraListen, openOnWake]);

  return {
    status,
    log,
    input,
    setInput,
    busy,
    send: (text) => void runCommand(text ?? input, false),
    supported: speechSupported(),
  };
}

export function AuraConversation({
  session,
  compact,
  suggestions = [],
}: {
  session: AuraSession;
  compact?: boolean;
  suggestions?: string[];
}) {
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [session.log, session.busy]);

  return (
    <div className={compact ? "flex max-h-96 flex-col" : "flex min-h-0 flex-1 flex-col"}>
      <div ref={scroller} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3">
        {session.log.length === 0 ? (
          <div className="space-y-2">
            <p className="text-sm text-muted">
              {session.status === "listening"
                ? "Listening. Say ok AURA, then the number or the name."
                : "Ask me to call a number, open a room, or just talk."}
            </p>
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => session.send(item)}
                className="block w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-left text-sm hover:bg-tint-lilac"
              >
                {item}
              </button>
            ))}
          </div>
        ) : (
          session.log.map((turn, i) => (
            <p
              key={`${turn.role}-${i}`}
              className={
                turn.role === "you"
                  ? "ml-8 rounded-lg bg-primary px-3 py-2 text-sm text-primary-fg"
                  : "mr-8 rounded-lg bg-surface-2 px-3 py-2 text-sm text-fg"
              }
            >
              {turn.text}
            </p>
          ))
        )}
      </div>
      <form
        className="flex gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          session.send();
        }}
      >
        <input
          value={session.input}
          onChange={(e) => session.setInput(e.target.value)}
          placeholder="Message AURA"
          aria-label="Message AURA"
          className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        />
        <Button type="submit" size="icon" disabled={session.busy || !session.input.trim()} aria-label="Send">
          <Send className="size-4" />
        </Button>
      </form>
    </div>
  );
}
