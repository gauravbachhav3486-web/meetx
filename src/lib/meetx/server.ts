import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { makeRoomCode } from "./codes";
import { isValidPhone, normalizePhone, phonesMatch } from "./phone";
import {
  PURPOSES,
  type IncomingRing,
  type MediaKind,
  type MeetContact,
  type MeetMeeting,
  type MeetRoom,
  type RoomMessage,
  type RoomPurpose,
} from "./types";

function asPurpose(value: string): RoomPurpose {
  return (PURPOSES as readonly string[]).includes(value) ? (value as RoomPurpose) : "meeting";
}

function asMedia(value: string): MediaKind {
  return value === "audio" ? "audio" : "video";
}

function mapRoom(row: {
  id: number;
  code: string;
  owner_id: string;
  name: string;
  purpose: string;
  media: string;
  persistent: boolean;
  created_at: string;
}): MeetRoom {
  return {
    id: row.id,
    code: row.code,
    ownerId: row.owner_id,
    name: row.name,
    purpose: asPurpose(row.purpose),
    media: asMedia(row.media),
    persistent: Boolean(row.persistent),
    createdAt: row.created_at,
  };
}

export const getRoomByCode = createServerFn({ method: "GET" })
  .validator((code: string) => code.trim())
  .handler(async ({ data: code }) => {
    if (!code) return null;
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      code: string;
      owner_id: string;
      name: string;
      purpose: string;
      media: string;
      persistent: boolean;
      created_at: string;
    }>`select id, code, owner_id, name, purpose, media, persistent, created_at from meetx_rooms where code = ${code} limit 1`;
    return rows[0] ? mapRoom(rows[0]) : null;
  });

export const listMyRooms = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      code: string;
      owner_id: string;
      name: string;
      purpose: string;
      media: string;
      persistent: boolean;
      created_at: string;
    }>`select id, code, owner_id, name, purpose, media, persistent, created_at from meetx_rooms where owner_id = ${context.userId} order by created_at desc`;
    return rows.map(mapRoom);
  });

export const createRoom = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { name: string; purpose: RoomPurpose; media: MediaKind; persistent?: boolean }) => ({
    name: input.name.trim().slice(0, 80) || "Untitled room",
    purpose: asPurpose(input.purpose),
    media: asMedia(input.media),
    persistent: Boolean(input.persistent ?? input.purpose === "family"),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    for (let i = 0; i < 6; i++) {
      const code = makeRoomCode();
      try {
        const rows = await sql<{
          id: number;
          code: string;
          owner_id: string;
          name: string;
          purpose: string;
          media: string;
          persistent: boolean;
          created_at: string;
        }>`insert into meetx_rooms (code, owner_id, name, purpose, media, persistent)
           values (${code}, ${context.userId}, ${data.name}, ${data.purpose}, ${data.media}, ${data.persistent})
           returning id, code, owner_id, name, purpose, media, persistent, created_at`;
        if (rows[0]) return mapRoom(rows[0]);
      } catch {
        // unique collision — retry
      }
    }
    throw new Error("Could not allocate a room code");
  });

export const deleteRoom = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => id)
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await sql`delete from meetx_rooms where id = ${id} and owner_id = ${context.userId}`;
    return { ok: true as const };
  });

export const listContacts = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      name: string;
      note: string;
      room_code: string | null;
      phone: string;
    }>`select id, name, note, room_code, phone from meetx_contacts where user_id = ${context.userId} order by name`;
    return rows.map(
      (r): MeetContact => ({
        id: r.id,
        name: r.name,
        note: r.note,
        roomCode: r.room_code,
        phone: r.phone ?? "",
      }),
    );
  });

export const addContact = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { name?: string; note?: string; roomCode?: string; phone?: string }) => ({
    name: (input.name ?? "").trim().slice(0, 80),
    note: (input.note ?? "").trim().slice(0, 160),
    roomCode: input.roomCode?.trim() || null,
    phone: normalizePhone(input.phone ?? ""),
  }))
  .handler(async ({ context, data }) => {
    const name = data.name || data.phone;
    if (!name) throw new Error("Name or number is required");
    if (data.phone && !isValidPhone(data.phone)) throw new Error("Enter a valid mobile number");
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      name: string;
      note: string;
      room_code: string | null;
      phone: string;
    }>`insert into meetx_contacts (user_id, name, note, room_code, phone)
       values (${context.userId}, ${name}, ${data.note}, ${data.roomCode}, ${data.phone})
       returning id, name, note, room_code, phone`;
    const r = rows[0]!;
    return {
      id: r.id,
      name: r.name,
      note: r.note,
      roomCode: r.room_code,
      phone: r.phone ?? "",
    } satisfies MeetContact;
  });

export const updateContactRoom = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: number; roomCode: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await sql`update meetx_contacts set room_code = ${data.roomCode} where id = ${data.id} and user_id = ${context.userId}`;
    return { ok: true as const };
  });

export const deleteContact = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => id)
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await sql`delete from meetx_contacts where id = ${id} and user_id = ${context.userId}`;
    return { ok: true as const };
  });

export const listMeetings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      title: string;
      purpose: string;
      media: string;
      room_code: string;
      starts_at: string;
    }>`select id, title, purpose, media, room_code, starts_at from meetx_meetings where owner_id = ${context.userId} order by starts_at`;
    return rows.map(
      (r): MeetMeeting => ({
        id: r.id,
        title: r.title,
        purpose: asPurpose(r.purpose),
        media: asMedia(r.media),
        roomCode: r.room_code,
        startsAt: r.starts_at,
      }),
    );
  });

export const scheduleMeeting = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { title: string; purpose: RoomPurpose; media: MediaKind; startsAt: string }) => ({
    title: input.title.trim().slice(0, 80) || "Scheduled meeting",
    purpose: asPurpose(input.purpose),
    media: asMedia(input.media),
    startsAt: input.startsAt,
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    let code = "";
    for (let i = 0; i < 6; i++) {
      code = makeRoomCode();
      try {
        await sql`insert into meetx_rooms (code, owner_id, name, purpose, media, persistent)
           values (${code}, ${context.userId}, ${data.title}, ${data.purpose}, ${data.media}, true)`;
        break;
      } catch {
        code = "";
      }
    }
    if (!code) throw new Error("Could not allocate a room code");
    const rows = await sql<{
      id: number;
      title: string;
      purpose: string;
      media: string;
      room_code: string;
      starts_at: string;
    }>`insert into meetx_meetings (owner_id, title, purpose, media, room_code, starts_at)
       values (${context.userId}, ${data.title}, ${data.purpose}, ${data.media}, ${code}, ${data.startsAt})
       returning id, title, purpose, media, room_code, starts_at`;
    const r = rows[0]!;
    return {
      id: r.id,
      title: r.title,
      purpose: asPurpose(r.purpose),
      media: asMedia(r.media),
      roomCode: r.room_code,
      startsAt: r.starts_at,
    } satisfies MeetMeeting;
  });

export const deleteMeeting = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: number) => id)
  .handler(async ({ context, data: id }) => {
    const sql = await getSql();
    await sql`delete from meetx_meetings where id = ${id} and owner_id = ${context.userId}`;
    return { ok: true as const };
  });

export const startNumberCall = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { phone: string; media: MediaKind; name?: string; save?: boolean }) => ({
    phone: normalizePhone(input.phone),
    media: asMedia(input.media),
    name: (input.name ?? "").trim().slice(0, 80),
    save: input.save !== false,
  }))
  .handler(async ({ context, data }) => {
    if (!isValidPhone(data.phone)) throw new Error("Enter a valid mobile number");
    const sql = await getSql();
    const contacts = await sql<{
      id: number;
      name: string;
      note: string;
      room_code: string | null;
      phone: string;
    }>`select id, name, note, room_code, phone from meetx_contacts where user_id = ${context.userId}`;
    const match = contacts.find((c) => phonesMatch(c.phone, data.phone));
    const label = data.name || match?.name || data.phone;
    let code = match?.room_code ?? "";
    if (code) {
      const rooms = await sql<{ media: string }>`select media from meetx_rooms where code = ${code} and owner_id = ${context.userId} limit 1`;
      if (!rooms[0] || rooms[0].media !== data.media) code = "";
    }
    if (!code) {
      for (let i = 0; i < 6; i++) {
        const next = makeRoomCode();
        try {
          await sql`insert into meetx_rooms (code, owner_id, name, purpose, media, persistent)
             values (${next}, ${context.userId}, ${`Call ${label}`}, ${"family"}, ${data.media}, true)`;
          code = next;
          break;
        } catch {
          code = "";
        }
      }
    }
    if (!code) throw new Error("Could not start the call");
    let contact: MeetContact;
    if (match) {
      await sql`update meetx_contacts set room_code = ${code}, phone = ${data.phone} where id = ${match.id} and user_id = ${context.userId}`;
      contact = {
        id: match.id,
        name: match.name,
        note: match.note,
        roomCode: code,
        phone: data.phone,
      };
    } else if (data.save) {
      const rows = await sql<{
        id: number;
        name: string;
        note: string;
        room_code: string | null;
        phone: string;
      }>`insert into meetx_contacts (user_id, name, note, room_code, phone)
         values (${context.userId}, ${label}, ${""}, ${code}, ${data.phone})
         returning id, name, note, room_code, phone`;
      const r = rows[0]!;
      contact = { id: r.id, name: r.name, note: r.note, roomCode: r.room_code, phone: r.phone };
    } else {
      contact = { id: 0, name: label, note: "", roomCode: code, phone: data.phone };
    }
    const roomRows = await sql<{
      id: number;
      code: string;
      owner_id: string;
      name: string;
      purpose: string;
      media: string;
      persistent: boolean;
      created_at: string;
    }>`select id, code, owner_id, name, purpose, media, persistent, created_at from meetx_rooms where code = ${code} limit 1`;
    const reaches = await sql<{ user_id: string; phone: string }>`
      select user_id, phone from meetx_reach where user_id <> ${context.userId}
    `;
    const hit = reaches.find((row) => phonesMatch(row.phone, data.phone));
    let ringing = false;
    if (hit) {
      const names = await sql<{ name: string }>`select name from "user" where id = ${context.userId} limit 1`;
      const fromName = names[0]?.name || "Someone on MeetX";
      await sql`update meetx_rings set status = 'missed'
        where to_user_id = ${hit.user_id} and from_user_id = ${context.userId} and status = 'ringing'`;
      await sql`insert into meetx_rings (from_user_id, from_name, to_user_id, to_phone, room_code, media)
        values (${context.userId}, ${fromName}, ${hit.user_id}, ${data.phone}, ${code}, ${data.media})`;
      ringing = true;
    }
    return { room: mapRoom(roomRows[0]!), contact, ringing };
  });

export const listRoomMessages = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((roomCode: string) => roomCode.trim())
  .handler(async ({ context, data: roomCode }): Promise<RoomMessage[]> => {
    if (!roomCode) return [];
    const sql = await getSql();
    const room = await sql<{ code: string }>`select code from meetx_rooms where code = ${roomCode} limit 1`;
    if (!room[0]) return [];
    const rows = await sql<{
      id: number;
      room_code: string;
      user_id: string;
      from_name: string;
      text: string;
      created_at: string;
    }>`select id, room_code, user_id, from_name, text, created_at from meetx_messages where room_code = ${roomCode} order by created_at asc limit 200`;
    return rows.map((r) => ({
      id: r.id,
      roomCode: r.room_code,
      fromName: r.from_name,
      text: r.text,
      at: r.created_at,
      mine: r.user_id === context.userId,
    }));
  });

export const sendRoomMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { roomCode: string; text: string }) => ({
    roomCode: input.roomCode.trim(),
    text: input.text.trim().slice(0, 1000),
  }))
  .handler(async ({ context, data }): Promise<RoomMessage> => {
    if (!data.roomCode || !data.text) throw new Error("Message is empty");
    const sql = await getSql();
    const room = await sql<{ code: string }>`select code from meetx_rooms where code = ${data.roomCode} limit 1`;
    if (!room[0]) throw new Error("Room not found");
    const names = await sql<{ name: string }>`select name from "user" where id = ${context.userId} limit 1`;
    const fromName = names[0]?.name || "MeetX";
    const rows = await sql<{
      id: number;
      room_code: string;
      user_id: string;
      from_name: string;
      text: string;
      created_at: string;
    }>`insert into meetx_messages (room_code, user_id, from_name, text)
       values (${data.roomCode}, ${context.userId}, ${fromName}, ${data.text})
       returning id, room_code, user_id, from_name, text, created_at`;
    const r = rows[0]!;
    return {
      id: r.id,
      roomCode: r.room_code,
      fromName: r.from_name,
      text: r.text,
      at: r.created_at,
      mine: true,
    };
  });

export const getMyNumber = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await sql<{ phone: string }>`select phone from meetx_reach where user_id = ${context.userId} limit 1`;
    return { phone: rows[0]?.phone ?? "" };
  });

export const setMyNumber = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((phone: string) => normalizePhone(phone))
  .handler(async ({ context, data: phone }) => {
    const sql = await getSql();
    if (!phone) {
      await sql`delete from meetx_reach where user_id = ${context.userId}`;
      return { phone: "" };
    }
    if (!isValidPhone(phone)) throw new Error("Enter a valid mobile number");
    const taken = await sql<{ user_id: string }>`select user_id from meetx_reach where phone = ${phone} limit 1`;
    if (taken[0] && taken[0].user_id !== context.userId) {
      throw new Error("That number is already on another MeetX account.");
    }
    const names = await sql<{ name: string }>`select name from "user" where id = ${context.userId} limit 1`;
    const displayName = names[0]?.name || "MeetX";
    await sql`insert into meetx_reach (user_id, phone, display_name)
      values (${context.userId}, ${phone}, ${displayName})
      on conflict (user_id) do update set phone = ${phone}, display_name = ${displayName}`;
    return { phone };
  });

export const listIncoming = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<IncomingRing[]> => {
    const sql = await getSql();
    await sql`update meetx_rings set status = 'missed'
      where to_user_id = ${context.userId} and status = 'ringing' and created_at < now() - interval '3 minutes'`;
    const rows = await sql<{
      id: number;
      from_name: string;
      room_code: string;
      media: string;
      to_phone: string;
    }>`select id, from_name, room_code, media, to_phone from meetx_rings
       where to_user_id = ${context.userId} and status = 'ringing'
       order by created_at desc limit 1`;
    return rows.map((r) => ({
      id: r.id,
      fromName: r.from_name,
      roomCode: r.room_code,
      media: asMedia(r.media),
      phone: r.to_phone,
    }));
  });

export const answerRing = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: number; accept: boolean }) => ({
    id: Number(input.id),
    accept: Boolean(input.accept),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const status = data.accept ? "accepted" : "declined";
    const rows = await sql<{ room_code: string; media: string }>`
      update meetx_rings set status = ${status}
      where id = ${data.id} and to_user_id = ${context.userId} and status = 'ringing'
      returning room_code, media`;
    const row = rows[0];
    if (!row) return { ok: false as const, roomCode: "", media: "video" as MediaKind };
    return { ok: true as const, roomCode: row.room_code, media: asMedia(row.media) };
  });

export const outgoingRing = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((code: string) => code.trim())
  .handler(async ({ context, data: code }) => {
    if (!code) return { state: "none" as const };
    const sql = await getSql();
    const rows = await sql<{ status: string }>`
      select status from meetx_rings
      where room_code = ${code} and from_user_id = ${context.userId}
      order by created_at desc limit 1`;
    const status = rows[0]?.status;
    if (status === "ringing" || status === "accepted" || status === "declined" || status === "missed") {
      return { state: status };
    }
    return { state: "none" as const };
  });

