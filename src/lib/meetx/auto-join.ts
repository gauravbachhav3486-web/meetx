const KEY = "meetx.autojoin";

export function markAutoJoin(code: string): void {
  sessionStorage.setItem(KEY, code);
}

export function consumeAutoJoin(code: string): boolean {
  if (sessionStorage.getItem(KEY) !== code) return false;
  sessionStorage.removeItem(KEY);
  return true;
}
