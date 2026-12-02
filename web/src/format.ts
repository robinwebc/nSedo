import type { Conversation, Message } from "./types";
import { translate, type Locale } from "./i18n";

const bnDigits = "০১২৩৪৫৬৭৮৯";

export function digits(locale: Locale, value: number) {
  const text = String(value);
  if (locale !== "bn") return text;
  return text.replace(/\d/g, (digit) => bnDigits[Number(digit)] ?? digit);
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = [...parts[0]][0] ?? "?";
  if (parts.length === 1) return first;
  return first + ([...parts[parts.length - 1]][0] ?? "");
}

export function tone(id: string) {
  let sum = 0;
  for (const char of id) sum += char.charCodeAt(0);
  return sum % 2 === 0 ? "ink" : "cobalt";
}

export function otherMember(conversation: Conversation, me: string) {
  return conversation.members.find((member) => member.id !== me) ?? conversation.members[0];
}

export function conversationTitle(conversation: Conversation, me: string) {
  if (conversation.type === "group") return conversation.title || "—";
  return otherMember(conversation, me)?.displayName || "—";
}

export function systemLine(body: string | null, locale: Locale) {
  let payload: { key?: string; name?: string; title?: string } = {};
  try {
    payload = JSON.parse(body || "{}") as { key?: string; name?: string; title?: string };
  } catch {
    return body || "";
  }
  const name = payload.name || "";
  const title = payload.title || "";
  if (payload.key === "group_created") return translate(locale, "groupCreated", { name });
  if (payload.key === "member_added") return translate(locale, "memberAdded", { name });
  if (payload.key === "member_left") return translate(locale, "memberLeft", { name });
  if (payload.key === "member_removed") return translate(locale, "memberRemoved", { name });
  if (payload.key === "group_renamed") return translate(locale, "groupRenamed", { name, title });
  return body || "";
}

export function previewText(
  message: { kind: string; body: string | null; attachmentName?: string | null } | null,
  locale: Locale,
) {
  if (!message) return translate(locale, "emptyPreview");
  if (message.kind === "image") return translate(locale, "photo");
  if (message.kind === "file") return message.attachmentName || translate(locale, "file");
  if (message.kind === "system") return systemLine(message.body, locale);
  return message.body || "";
}

export function clock(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

export function dayLabel(iso: string, locale: Locale) {
  const date = new Date(iso);
  const now = new Date();
  const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diff = Math.round((start(now) - start(date)) / 86_400_000);
  if (diff === 0) return translate(locale, "today");
  if (diff === 1) return translate(locale, "yesterday");
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function relative(iso: string | null, locale: Locale) {
  if (!iso) return translate(locale, "offline");
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return translate(locale, "seenJustNow");
  if (minutes < 60) return translate(locale, "seenMinutes", { n: digits(locale, minutes) });
  const hours = Math.round(minutes / 60);
  if (hours < 36) return translate(locale, "seenHours", { n: digits(locale, hours) });
  return dayLabel(iso, locale);
}

export function duration(start: string | null, end: string | null, locale: Locale) {
  if (!start || !end) return "";
  const seconds = Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${digits(locale, minutes)}:${digits(locale, rest).padStart(locale === "bn" ? 2 : 2, locale === "bn" ? "০" : "0")}`;
}

export function fileSize(size: number | null) {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 102.4) / 10} KB`;
  return `${Math.round(size / 104857.6) / 10} MB`;
}

export function sameDay(a: string, b: string) {
  const left = new Date(a);
  const right = new Date(b);
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

export function isImage(message: Message) {
  return message.kind === "image" || Boolean(message.attachmentMime?.startsWith("image/"));
}
