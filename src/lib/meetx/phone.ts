export function phoneDigits(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const plus = trimmed.startsWith("+");
  const digits = phoneDigits(trimmed);
  if (!digits) return "";
  return plus ? `+${digits}` : digits;
}

export function isValidPhone(raw: string): boolean {
  const digits = phoneDigits(raw);
  return digits.length >= 7 && digits.length <= 15;
}

export function formatPhone(raw: string): string {
  const digits = phoneDigits(raw);
  if (digits.length === 10) return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 11 && digits.startsWith("0")) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (raw.trim().startsWith("+") && digits.length > 0) return `+${digits}`;
  return raw.trim();
}

export function phonesMatch(a: string, b: string): boolean {
  const left = phoneDigits(a);
  const right = phoneDigits(b);
  if (!left || !right) return false;
  if (left === right) return true;
  const tail = (value: string) => value.slice(-10);
  return left.length >= 10 && right.length >= 10 && tail(left) === tail(right);
}

/** Real device dialer link. 10-digit numbers are treated as Indian mobiles. */
export function toTelHref(raw: string): string {
  const trimmed = raw.trim();
  const digits = phoneDigits(trimmed);
  if (!digits) return "tel:";
  if (trimmed.startsWith("+")) return `tel:+${digits}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `tel:+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `tel:+${digits}`;
  return `tel:+${digits}`;
}
