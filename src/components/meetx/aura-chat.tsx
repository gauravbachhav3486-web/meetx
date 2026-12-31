import { useNavigate } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { interpretAura, type AuraAction, type AuraTurn } from "@/lib/meetx/aura";
import { markAutoJoin } from "@/lib/meetx/auto-join";
import { localAuraIntent } from "@/lib/meetx/aura-local";
import { planCommand, summarizeChat } from "@/lib/meetx/aura-commands";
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
  notes = [],
}: {
  inCall?: boolean;
  onAction?: (action: AuraAction) => void;
  openOnWake?: () => void;
  notes?: string[];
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
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const lastActionRef = useRef<AuraAction | null>(null);

  const busyRef = useRef(false);

  async function dispatch(action: AuraAction): Promise<string> {
    if (onAction) {
      const local = ["mute", "unmute", "camera_on", "camera_off", "leave", "open_chat"].includes(action.type);
      if (local) {
        onAction(action);
        if (action.type === "mute") return "Microphone is off.";
        if (action.type === "unmute") return "Microphone is on.";
        if (action.type === "camera_off") return "Camera is off.";
        if (action.type === "camera_on") return "Camera is on.";
        if (action.type === "leave") return "Leaving the call.";
        return "Chat is open.";
      }
    }
    if (action.type === "help") return "I can open a room, call a saved person, open a section, or open the dial pad.";
    if (action.type === "open_page") {
      if (action.page === "home") navigate({ to: "/" });
      if (action.page === "contacts") navigate({ to: "/contacts" });
      if (action.page === "settings") navigate({ to: "/settings" });
      if (action.page === "schedule") navigate({ to: "/schedule", search: { view: "list" } });
      if (action.page === "family") navigate({ to: "/family" });
      if (action.page === "messages") navigate({ to: "/messages" });
      return `Opened ${action.page}.`;
    }
    if (action.type === "join_room") {
      navigate({ to: "/call/$code", params: { code: action.code } });
      return `Opening room ${action.code}.`;
    }
    if (!user && action.type !== "call_number") {
      navigate({ to: "/login" });
      return "Sign in first, then ask me again.";
    }
    if (action.type === "start_call") {
      const room = await createRoom({
        data: {
          name: action.name || (action.media === "audio" ? "Audio room" : "Video room"),
          purpose: action.purpose ?? "meeting",
          media: action.media,
          persistent: action.purpose === "family",
        },
      });
      markAutoJoin(room.code);
      navigate({ to: "/call/$code", params: { code: room.code } });
      return `Room ${room.code} is open.`;
    }
    if (action.type === "call_number" && action.media !== "video") {
      const link = document.createElement("a");
      link.href = toTelHref(action.phone);
      link.click();
      if (user) {
        void addContact({ data: { phone: action.phone, name: formatPhone(action.phone) } }).catch(() => {});
      }
      return "Opening the phone dialer. The SIM call starts only if this device has a phone app.";
    }
    if (action.type === "call_number") {
      if (!user) {
        navigate({ to: "/login" });
        return "Sign in before a MeetX video call.";
      }
      const result = await startNumberCall({
        data: { phone: action.phone, media: action.media, save: true },
      });
      markAutoJoin(result.room.code);
      navigate({ to: "/call/$code", params: { code: result.room.code } });
      return result.ringing
        ? `Ringing ${result.contact.name} inside MeetX.`
        : `${result.contact.name} is not on MeetX with this number. The room is open. Copy the invite.`;
    }
    if (action.type === "call_contact") {
      const contacts = await listContacts();
      const match =
        contacts.find((c) => c.name.toLowerCase() === action.name.toLowerCase()) ??
        contacts.find((c) => c.name.toLowerCase().includes(action.name.toLowerCase()));
      if (match?.phone && action.media !== "video") {
        const link = document.createElement("a");
        link.href = toTelHref(match.phone);
        link.click();
        return `Opening the phone dialer for ${match.name}.`;
      }
      if (match?.phone) {
        const result = await startNumberCall({
          data: { phone: match.phone, media: action.media, name: match.name, save: true },
        });
        markAutoJoin(result.room.code);
        navigate({ to: "/call/$code", params: { code: result.room.code } });
        return result.ringing
          ? `Ringing ${result.contact.name} inside MeetX.`
          : `Room opened for ${result.contact.name}. They see a popup only if MeetX is open and this number is saved in their settings.`;
      }
      if (match?.roomCode) {
        markAutoJoin(match.roomCode);
        navigate({ to: "/call/$code", params: { code: match.roomCode } });
        return `Opening the saved room for ${match.name}.`;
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
      markAutoJoin(room.code);
      navigate({ to: "/call/$code", params: { code: room.code } });
      return `Room opened for ${action.name}. Share the invite. They are not ringing yet.`;
    }
    return "I could not match that to a MeetX action.";
  }

  function finish(reply: string) {
    setLog((l) => [...l, { role: "aura", text: reply }]);
    speak(reply);
    busyRef.current = false;
    setBusy(false);
  }

  async function apply(action: AuraAction): Promise<string> {
    lastActionRef.current = action;
    if (action.type === "stop_listening") {
      useMeetSettings.getState().setAuraListen(false);
      return "I stopped listening. Turn voice back on in Settings when you want the wake phrase.";
    }
    if (action.type === "summarize") {
      return summarizeChat(notesRef.current);
    }
    return dispatch(action);
  }

  async function runCommand(text: string, fromVoice: boolean) {
    const trimmed = text.trim();
    if (!trimmed || busyRef.current) return;
    busyRef.current = true;
    setLog((l) => [...l, { role: "you", text: trimmed }]);
    setInput("");
    setBusy(true);

    if (/call by number|dial pad|dial a number/i.test(trimmed)) {
      useDocksStore.getState().setDialOpen(true);
      finish("Dial pad is open. Enter the number, then choose MeetX video or MeetX audio.");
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
            finish("I did not recognize your voice. Try again, or type the command.");
            return;
          }
        } catch {
          /* continue without voice check if mic blocked mid-command */
        }
      }
    }

    const planned = planCommand(trimmed, {
      inCall: Boolean(inCall),
      signedIn: Boolean(user),
      lastAction: lastActionRef.current,
      chatLines: notesRef.current,
    });
    if (planned.kind === "ask") {
      finish(planned.question);
      return;
    }
    if (planned.kind === "say") {
      finish(planned.text);
      return;
    }
    if (planned.kind === "run") {
      try {
        finish(await apply(planned.action));
      } catch (err) {
        finish(err instanceof Error ? err.message : "I could not finish that.");
      }
      return;
    }

    let acted = false;
    try {
      const result = user
        ? await interpretAura({
            data: { text: trimmed, inCall: Boolean(inCall), history: logRef.current.slice(-8) },
          })
        : { ok: false, reply: "", action: localAuraIntent(trimmed) };
      const action = result.action ?? (!result.ok ? localAuraIntent(trimmed) : null);
      if (action && action.type !== "help") {
        acted = true;
        finish(await apply(action));
        return;
      }
      if (!result.ok) {
        finish("The hosted assistant is unavailable. Say a direct command, such as call Tanmay or open the dial pad.");
        return;
      }
      finish(result.reply || "I'm here.");
    } catch (err) {
      if (acted) {
        finish(err instanceof Error ? err.message : "I could not finish that.");
        return;
      }
      const action = localAuraIntent(trimmed);
      if (!action) {
        finish("I could not reach the assistant, and that was not a command I can run.");
        return;
      }
      try {
        finish(await apply(action));
      } catch (inner) {
        finish(inner instanceof Error ? inner.message : "I could not finish that.");
      }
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
