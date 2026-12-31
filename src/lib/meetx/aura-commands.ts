import type { AuraAction } from "./aura";
import { localAuraIntent } from "./aura-local.ts";

export const AURA_REGISTRY = [
  { type: "start_call", auth: true, inCall: false, summary: "Open a new audio or video room" },
  { type: "join_room", auth: false, inCall: false, summary: "Join a room by its code" },
  { type: "call_contact", auth: true, inCall: false, summary: "Call a saved person" },
  { type: "call_number", auth: false, inCall: false, summary: "Call a mobile number" },
  { type: "mute", auth: false, inCall: true, summary: "Turn the microphone off" },
  { type: "unmute", auth: false, inCall: true, summary: "Turn the microphone on" },
  { type: "camera_on", auth: false, inCall: true, summary: "Turn the camera on" },
  { type: "camera_off", auth: false, inCall: true, summary: "Turn the camera off" },
  { type: "leave", auth: false, inCall: true, summary: "Leave the meeting" },
  { type: "open_chat", auth: false, inCall: true, summary: "Open meeting chat" },
  { type: "open_page", auth: false, inCall: false, summary: "Open a MeetX section" },
  { type: "summarize", auth: false, inCall: true, summary: "Read back the chat already on screen" },
  { type: "stop_listening", auth: false, inCall: false, summary: "Stop the wake-word microphone" },
  { type: "help", auth: false, inCall: false, summary: "List what AURA can do" },
] as const;

export type AuraContext = {
  inCall: boolean;
  signedIn: boolean;
  lastAction: AuraAction | null;
  chatLines: string[];
};

export type AuraPlan =
  | { kind: "run"; action: AuraAction }
  | { kind: "ask"; question: string }
  | { kind: "say"; text: string }
  | { kind: "chat" };

const IN_CALL = new Set(["mute", "unmute", "camera_on", "camera_off", "leave", "open_chat", "summarize"]);

export function planCommand(text: string, ctx: AuraContext): AuraPlan {
  const t = text.toLowerCase().trim();
  if (/stop listening|cancel listening|stop aura/.test(t)) {
    return { kind: "run", action: { type: "stop_listening" } };
  }
  if (/\bsummar|\bwhat did we say\b|meeting notes/.test(t)) {
    if (!ctx.inCall) {
      return {
        kind: "say",
        text: "I can summarize chat only while you are in the meeting. MeetX does not record the audio.",
      };
    }
    if (ctx.chatLines.length === 0) {
      return {
        kind: "say",
        text: "There is no chat in this meeting yet, so there is nothing to summarize. I do not transcribe the call.",
      };
    }
    return { kind: "run", action: { type: "summarize" } };
  }
  const mediaSwitch = t.match(/^(?:make it |switch to )?(audio|video)(?: instead)?$/);
  if (mediaSwitch && ctx.lastAction) {
    const media = mediaSwitch[1] === "audio" ? "audio" : "video";
    const last = ctx.lastAction;
    if (last.type === "call_contact" || last.type === "call_number" || last.type === "start_call") {
      return { kind: "run", action: { ...last, media } };
    }
  }
  if (/^(?:please\s+)?(?:call|dial|phone)(?:\s+(?:someone|them|him|her))?$/.test(t)) {
    return { kind: "ask", question: "Who should I call? Say a saved name or a mobile number." };
  }
  const action = localAuraIntent(text);
  if (!action) return { kind: "chat" };
  if (IN_CALL.has(action.type) && !ctx.inCall) {
    return { kind: "say", text: "That control works after you join a meeting." };
  }
  return { kind: "run", action };
}

export function summarizeChat(lines: string[]): string {
  const shown = lines.map((line) => line.trim()).filter(Boolean).slice(-8);
  if (shown.length === 0) return "There is no chat to summarize.";
  return `From the chat on screen, not a recording: ${shown.join(" | ")}`;
}
