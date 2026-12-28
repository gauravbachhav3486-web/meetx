const CHARS = "abcdefghijkmnopqrstuvwxyz23456789";

export function makeRoomCode(length = 10): string {
  let id = "";
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) id += CHARS[bytes[i]! % CHARS.length];
    return id;
  }
  for (let i = 0; i < length; i++) id += CHARS[Math.floor(Math.random() * CHARS.length)];
  return id;
}

export function isRoomCode(value: string): boolean {
  return /^[a-zA-Z0-9_-]{4,32}$/.test(value.trim());
}
