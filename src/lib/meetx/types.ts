export const PURPOSES = ["family", "meeting", "education", "business", "commercial"] as const;
export type RoomPurpose = (typeof PURPOSES)[number];
export type MediaKind = "audio" | "video";

export const PURPOSE_LABEL: Record<RoomPurpose, string> = {
  family: "Family",
  meeting: "Meeting",
  education: "Education",
  business: "Business",
  commercial: "Commercial",
};

export type MeetRoom = {
  id: number;
  code: string;
  ownerId: string;
  name: string;
  purpose: RoomPurpose;
  media: MediaKind;
  persistent: boolean;
  createdAt: string;
};

export type MeetContact = {
  id: number;
  name: string;
  note: string;
  roomCode: string | null;
  phone: string;
};

export type MeetMeeting = {
  id: number;
  title: string;
  purpose: RoomPurpose;
  media: MediaKind;
  roomCode: string;
  startsAt: string;
};

export type IncomingRing = {
  id: number;
  fromName: string;
  roomCode: string;
  media: MediaKind;
  phone: string;
};

export type RoomMessage = {
  id: number;
  roomCode: string;
  fromName: string;
  text: string;
  at: string;
  mine: boolean;
};

export type ChatMessage = {
  id: string;
  fromId: string;
  fromName: string;
  text: string;
  at: number;
};

export type PresencePayload = {
  t: "presence";
  name: string;
  mic: boolean;
  cam: boolean;
};

export type ChatPayload = {
  t: "chat";
  id: string;
  fromName: string;
  text: string;
  at: number;
};

export type CallWire = PresencePayload | ChatPayload;
