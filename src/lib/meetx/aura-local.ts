import type { AuraAction } from "./aura";

export function localAuraIntent(text: string): AuraAction | null {
  const t = text.toLowerCase();
  if (/\b(mute|silence)\b/.test(t) && !/unmute/.test(t)) return { type: "mute" };
  if (/\bunmute\b/.test(t)) return { type: "unmute" };
  if (/camera off|stop video|hide (my )?camera/.test(t)) return { type: "camera_off" };
  if (/camera on|start video|show (my )?camera/.test(t)) return { type: "camera_on" };
  if (/\bleave\b|\bhang up\b|\bend (the )?call\b/.test(t)) return { type: "leave" };
  if (/open (my )?(messages|notes)|messages page/.test(t)) return { type: "open_page", page: "messages" };
  if (/open (my )?(contacts|people)|contacts page|people page/.test(t)) return { type: "open_page", page: "contacts" };
  if (/open settings|settings page/.test(t)) return { type: "open_page", page: "settings" };
  if (/open (my )?(meetings|schedule)|schedule page/.test(t)) return { type: "open_page", page: "schedule" };
  if (/open (my )?family|family page/.test(t)) return { type: "open_page", page: "family" };
  if (/open (the )?(dashboard|home)/.test(t)) return { type: "open_page", page: "home" };
  if (/\bchat\b|\bmessage\b/.test(t)) return { type: "open_chat" };
  const number = t.match(/(?:call|dial|phone)\s*(?:\+|00)?(\d[\d\s-]{6,16}\d)/i) ?? t.match(/(\+?\d[\d\s-]{8,16}\d)/);
  if (number?.[1] && /\d{7,}/.test(number[1].replace(/\D/g, ""))) {
    return {
      type: "call_number",
      phone: number[1],
      media: /video/.test(t) ? "video" : "audio",
    };
  }
  const hindi = t.match(/([a-z][a-z0-9 .'-]{1,40}?)\s+ko\s+(?:video\s+|audio\s+|awaaz\s+)?call/i);
  if (hindi?.[1]) {
    const name = hindi[1].replace(/\b(please|ok|okay|hey|aura)\b/gi, "").trim();
    if (name) return { type: "call_contact", name, media: /audio|awaaz/.test(t) ? "audio" : "video" };
  }
  const call = t.match(/(?:please\s+)?call(?:\s+karo)?\s+([a-z][a-z0-9 .'-]{1,40})/i);
  if (call?.[1] && !/^(by|a|the|me|karo)$/i.test(call[1])) {
    return {
      type: "call_contact",
      name: call[1].replace(/\b(please|karo)\b/gi, "").trim(),
      media: /audio|awaaz/.test(t) ? "audio" : "video",
    };
  }
  if (/audio call|voice call|start (an? )?audio/.test(t)) return { type: "start_call", media: "audio" };
  if (/video call|start (an? )?(video )?(meeting|room|call)|new meeting/.test(t))
    return { type: "start_call", media: "video" };
  const join = t.match(/join\s+([a-z0-9_-]{4,32})/i);
  if (join?.[1]) return { type: "join_room", code: join[1] };
  return null;
}

export function localCompanionReply(text: string): string {
  const t = text.toLowerCase();
  if (/namaste|namaskar/.test(t)) return "Namaste. Main yahin hoon. Bol, kya chahiye?";
  if (/kaise ho|kya haal|kaisa hai/.test(t)) return "Main theek hoon, aapke saath. Aap kaise ho?";
  if (/baat karo|saath raho|akela|lonely|bored|udaas/.test(t))
    return "I'm here with you. Tell me what's on your mind.";
  if (/thank|shukriya|dhanyavad/.test(t)) return "Anytime. I'm not going anywhere.";
  if (/^(hi|hello|hey|hii+|yo)\b/.test(t)) return "Hey. I'm with you. How are you doing?";
  if (localAuraIntent(text)) return "On it.";
  return "I'm listening. Talk to me, or tell me who to call — sign in if you want me to open the room.";
}
