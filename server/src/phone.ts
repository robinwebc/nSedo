import { badRequest } from "./errors";

const DEFAULT_COUNTRY = "880";

/** Normalize a phone to E.164. Bangladesh (+880) is the default country. */
export function normalizePhone(input: string, defaultCountry = DEFAULT_COUNTRY): string | null {
  let raw = input.trim();
  if (!raw) return null;
  raw = raw.replace(/[\s().-]/g, "");
  if (raw.startsWith("+")) raw = raw.slice(1);
  else if (raw.startsWith("00")) raw = raw.slice(2);
  else if (raw.startsWith("0")) raw = defaultCountry + raw.slice(1);
  else if (/^1\d{9}$/.test(raw)) raw = defaultCountry + raw;
  if (!/^\d{8,15}$/.test(raw)) return null;
  return `+${raw}`;
}

export function requirePhone(input: string) {
  const phone = normalizePhone(input);
  if (!phone) throw badRequest("Enter a phone number, for example +8801712345678.", "bad_phone");
  return phone;
}
