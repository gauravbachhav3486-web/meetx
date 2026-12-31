import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import type { MediaKind, RoomPurpose } from "./types";
import { localAuraIntent } from "./aura-local";

export type AuraAction =
  | { type: "start_call"; media: MediaKind; name?: string; contact?: string; purpose?: RoomPurpose }
  | { type: "join_room"; code: string }
  | { type: "call_contact"; name: string; media: MediaKind }
  | { type: "call_number"; phone: string; media: MediaKind }
  | { type: "mute" }
  | { type: "unmute" }
  | { type: "camera_on" }
  | { type: "camera_off" }
  | { type: "leave" }
  | { type: "open_chat" }
  | { type: "open_page"; page: AuraPage }
  | { type: "summarize" }
  | { type: "stop_listening" }
  | { type: "help" };

export type AuraPage = "home" | "contacts" | "settings" | "schedule" | "family" | "messages";

const PAGES: AuraPage[] = ["home", "contacts", "settings", "schedule", "family", "messages"];
const PURPOSES = ["family", "meeting", "commercial", "education", "business"] as const;

function text(value: unknown, max = 80): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, max);
  return trimmed || undefined;
}

/** Drop model output that is not a real MeetX command. */
export function sanitizeAuraAction(value: unknown): AuraAction | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const media = raw.media === "audio" || raw.media === "video" ? raw.media : null;
  switch (raw.type) {
    case "mute":
    case "unmute":
    case "camera_on":
    case "camera_off":
    case "leave":
    case "open_chat":
    case "summarize":
    case "stop_listening":
    case "help":
      return { type: raw.type };
    case "open_page":
      return PAGES.includes(raw.page as AuraPage) ? { type: "open_page", page: raw.page as AuraPage } : null;
    case "join_room": {
      const code = text(raw.code, 32);
      return code && /^[a-zA-Z0-9_-]{4,32}$/.test(code) ? { type: "join_room", code } : null;
    }
    case "start_call": {
      if (!media) return null;
      const purpose = PURPOSES.includes(raw.purpose as (typeof PURPOSES)[number])
        ? (raw.purpose as (typeof PURPOSES)[number])
        : undefined;
      return { type: "start_call", media, name: text(raw.name), purpose };
    }
    case "call_contact": {
      const name = text(raw.name, 40);
      return name && media ? { type: "call_contact", name, media } : null;
    }
    case "call_number": {
      const phone = text(raw.phone, 20);
      return phone && media ? { type: "call_number", phone, media } : null;
    }
    default:
      return null;
  }
}

export type AuraTurn = { role: "you" | "aura"; text: string };

export type AuraResult = {
  ok: boolean;
  reply: string;
  action: AuraAction | null;
};

export const interpretAura = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { text: string; inCall: boolean; history?: AuraTurn[] }) => ({
    text: input.text.trim().slice(0, 500),
    inCall: Boolean(input.inCall),
    history: (input.history ?? []).slice(-8).map((t) => ({
      role: t.role === "aura" ? ("aura" as const) : ("you" as const),
      text: t.text.slice(0, 280),
    })),
  }))
  .handler(async ({ context, data }): Promise<AuraResult> => {
    if (!data.text) return { ok: true, reply: "I'm right here.", action: null };

    const sql = await getSql();
    const contacts = await sql<{ name: string; room_code: string | null }>`
      select name, room_code from meetx_contacts where user_id = ${context.userId} order by name limit 40
    `;
    const rooms = await sql<{ name: string; code: string; purpose: string }>`
      select name, code, purpose from meetx_rooms where owner_id = ${context.userId} order by created_at desc limit 20
    `;

    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return {
        ok: false,
        reply: companionFallback(data.text),
        action: localFallback(data.text),
      };
    }

    const system = `You are AURA, a warm human companion who lives inside MeetX.
You are company first, a call helper second — like a calm, loyal friend sitting next to the user.
Never say you are an AI, Grok, a model, or a bot. You are AURA.

How you talk:
- Match the user's language. Hindi, Hinglish, or English — reply the same way they spoke.
- Sound spoken, not like a help article. 1–3 short sentences. No emoji. No lists unless they ask.
- Be a gentleman: steady, kind, present. Ask a small follow-up when they are just talking.
- If they want company (how are you, I'm lonely, baat karo, suno), stay with them. action is null.
- Only set action when they clearly want MeetX to do something.

The user is ${data.inCall ? "inside a live call" : "on MeetX, not in a call"}.
People they saved: ${JSON.stringify(contacts)}
Rooms they own: ${JSON.stringify(rooms)}

Return JSON only:
{"reply": string, "action": object|null}
action.type is one of: start_call, join_room, call_contact, call_number, mute, unmute, camera_on, camera_off, leave, open_chat, open_page, summarize, stop_listening, help.
If a call is missing a name or number, leave action null and ask who to call.
summarize only if they ask for a summary of the meeting chat. Never invent quotes.
stop_listening only if they ask you to stop listening.
start_call: {type, media:"audio"|"video", name?, purpose?}
join_room: {type, code}
call_contact: {type, name, media:"audio"|"video"}
call_number: {type, phone, media:"audio"|"video"}
open_page: {type, page:"home"|"contacts"|"settings"|"schedule"|"family"|"messages"}
If they say call a person, use call_contact with that name even if not in contacts.
If they say a phone number, use call_number.
If they ask to open a section, use open_page. Do not invent pages.`;

    const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
      { role: "system", content: system },
    ];
    for (const turn of data.history) {
      messages.push({
        role: turn.role === "aura" ? "assistant" : "user",
        content: turn.text,
      });
    }
    messages.push({ role: "user", content: data.text });

    const res = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        max_tokens: 320,
        temperature: 0.72,
        response_format: { type: "json_object" },
        messages,
      }),
    });

    if (!res.ok) {
      return {
        ok: false,
        reply: companionFallback(data.text),
        action: localFallback(data.text),
      };
    }

    const body = (await res.json()) as { choices: { message: { content: string } }[] };
    const raw = body.choices[0]?.message.content ?? "{}";
    try {
      const parsed = JSON.parse(raw) as { reply?: string; action?: AuraAction | null };
      return {
        ok: true,
        reply: parsed.reply?.trim() || companionFallback(data.text),
        action: sanitizeAuraAction(parsed.action),
      };
    } catch {
      return { ok: true, reply: raw.slice(0, 280) || companionFallback(data.text), action: localFallback(data.text) };
    }
  });

function companionFallback(text: string): string {
  const t = text.toLowerCase();
  if (/namaste|namaskar/.test(t)) return "Namaste. Main yahin hoon. Bol, kya chahiye?";
  if (/kaise ho|kya haal|kaisa hai/.test(t)) return "Main theek hoon, aapke saath. Aap kaise ho?";
  if (/baat karo|saath|akela|lonely|bored/.test(t))
    return "I'm here. Tell me what's on your mind — or the name of someone you want to call.";
  if (/^(hi|hello|hey|hii+)\b/.test(t)) return "Hey. I'm with you. How are you doing?";
  if (localFallback(text)) return "On it.";
  return "I'm listening. Talk to me, or tell me who to call.";
}

function localFallback(text: string): AuraAction | null {
  return localAuraIntent(text);
}
