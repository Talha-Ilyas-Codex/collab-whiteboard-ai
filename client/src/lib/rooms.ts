import { load, save } from "./storage";

// No I, O, 0 or 1 so codes are easy to read out loud.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${chars.slice(0, 3)}-${chars.slice(3)}`;
}

/** Turns anything the user types into the form ABC-123 as far as it can. */
export function normalizeRoomCode(raw: string): string {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return s.length > 3 ? `${s.slice(0, 3)}-${s.slice(3)}` : s;
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(code);
}

export function getRecentRooms(): string[] {
  return load<string[]>("ib:recent", []).filter(isValidRoomCode);
}

export function addRecentRoom(code: string): void {
  const next = [code, ...getRecentRooms().filter((c) => c !== code)].slice(0, 5);
  save("ib:recent", next);
}
