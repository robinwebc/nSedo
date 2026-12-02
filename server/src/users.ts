import { randomUUID } from "crypto";
import { badRequest, HttpError } from "./errors";
import type { Db } from "./db";
import { normalizePhone, requirePhone } from "./phone";
import { hashPassword, verifyPassword } from "./password";
import { signToken } from "./tokens";

const USERNAME = /^[a-z0-9_]{3,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PublicUser = {
  id: string;
  publicId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  lastSeenAt: string | null;
  createdAt: string;
};

export type SelfUser = PublicUser & {
  email: string | null;
  phone: string | null;
  phoneDiscoverability: "everyone" | "nobody";
};

type UserRow = {
  id: string;
  public_id: string;
  username: string;
  email: string | null;
  phone: string | null;
  phone_discoverability: "everyone" | "nobody";
  password_hash: string;
  display_name: string;
  avatar_url: string | null;
  last_seen_at: Date | string | null;
  created_at: Date | string;
};

export function iso(value: Date | string | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function toPublic(row: UserRow): PublicUser {
  return {
    id: row.id,
    publicId: row.public_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    lastSeenAt: iso(row.last_seen_at),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
  };
}

export function toSelf(row: UserRow): SelfUser {
  return {
    ...toPublic(row),
    email: row.email,
    phone: row.phone,
    phoneDiscoverability: row.phone_discoverability ?? "everyone",
  };
}

function cleanUsername(value: string) {
  const username = value.trim().toLowerCase();
  if (!USERNAME.test(username)) {
    throw badRequest("Username must be 3–20 characters: lowercase letters, digits, underscore.", "bad_username");
  }
  return username;
}

function cleanEmail(value: string | undefined | null) {
  if (!value || !value.trim()) return null;
  const email = value.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 120) throw badRequest("Enter a valid email address.", "bad_email");
  return email;
}

function cleanPassword(value: string) {
  if (typeof value !== "string" || value.length < 8 || value.length > 72) {
    throw badRequest("Password must be 8–72 characters.", "bad_password");
  }
  return value;
}

function cleanDisplayName(value: string) {
  const name = value.trim();
  if (name.length < 1 || name.length > 60) throw badRequest("Display name must be 1–60 characters.", "bad_name");
  return name;
}

async function findByLogin(db: Db, login: string) {
  const key = login.trim().toLowerCase();
  const result = await db.query<UserRow>(
    `SELECT * FROM users WHERE username = $1 OR email = $1 LIMIT 1`,
    [key],
  );
  return result.rows[0] ?? null;
}

export async function registerUser(
  db: Db,
  input: { username: string; email?: string | null; password: string; displayName: string; phone?: string | null },
  opts: { rounds: number; jwtSecret: string },
) {
  const username = cleanUsername(input.username);
  const email = cleanEmail(input.email);
  const password = cleanPassword(input.password);
  const displayName = cleanDisplayName(input.displayName || username);
  const phone = input.phone && input.phone.trim() ? requirePhone(input.phone) : null;
  const id = randomUUID();
  const passwordHash = await hashPassword(password, opts.rounds);
  try {
    const inserted = await db.query<UserRow>(
      `INSERT INTO users (id, username, email, phone, password_hash, display_name)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, username, email, phone, passwordHash, displayName],
    );
    const user = toSelf(inserted.rows[0]);
    return { user, token: signToken({ sub: user.id, username: user.username }, opts.jwtSecret) };
  } catch (error) {
    if (isUnique(error, "users_username_key")) throw new HttpError(409, "That username is taken.", "username_taken");
    if (isUnique(error, "users_email_key")) throw new HttpError(409, "That email is already registered.", "email_taken");
    if (isUnique(error, "users_phone_key")) throw new HttpError(409, "That phone number is already registered.", "phone_taken");
    throw error;
  }
}

let dummyHash: string | null = null;

export async function loginUser(
  db: Db,
  input: { login: string; password: string },
  opts: { rounds: number; jwtSecret: string },
) {
  const login = (input.login ?? "").trim();
  const password = input.password ?? "";
  if (!login || !password) throw badRequest("Enter your username or email, and a password.", "invalid_login");
  const row = await findByLogin(db, login);
  if (!dummyHash) dummyHash = await hashPassword("nsedo-dummy-password", opts.rounds);
  const ok = await verifyPassword(password, row?.password_hash ?? dummyHash);
  if (!row || !ok) throw new HttpError(401, "Those details do not match an account.", "invalid_login");
  return {
    user: toSelf(row),
    token: signToken({ sub: row.id, username: row.username }, opts.jwtSecret),
  };
}

export async function getSelf(db: Db, userId: string) {
  const result = await db.query<UserRow>("SELECT * FROM users WHERE id = $1", [userId]);
  if (!result.rows[0]) throw new HttpError(401, "Account no longer exists.", "unauthorized");
  return toSelf(result.rows[0]);
}

export async function usernameAvailable(db: Db, userId: string, raw: string) {
  const value = raw.trim().toLowerCase().replace(/^@/, "");
  if (!USERNAME.test(value)) return { valid: false, available: false };
  const found = await db.query<{ id: string }>("SELECT id FROM users WHERE username = $1", [value]);
  if (!found.rows[0]) return { valid: true, available: true };
  return { valid: true, available: found.rows[0].id === userId };
}

export async function updateProfile(
  db: Db,
  userId: string,
  input: {
    displayName?: string;
    username?: string;
    email?: string | null;
    avatarUrl?: string | null;
    phone?: string | null;
    phoneDiscoverability?: "everyone" | "nobody";
    currentPassword?: string;
  },
) {
  const current = await getSelf(db, userId);
  const displayName = input.displayName === undefined ? current.displayName : cleanDisplayName(input.displayName);
  const username = input.username === undefined ? current.username : cleanUsername(input.username.replace(/^@/, ""));
  const avatarUrl = input.avatarUrl === undefined ? current.avatarUrl : input.avatarUrl;
  let email = current.email;
  if (input.email !== undefined) email = input.email && input.email.trim() ? cleanEmail(input.email) : null;
  let phone = current.phone;
  if (input.phone !== undefined) phone = input.phone && input.phone.trim() ? requirePhone(input.phone) : null;
  const phoneDiscoverability = input.phoneDiscoverability ?? current.phoneDiscoverability;
  if (phoneDiscoverability !== "everyone" && phoneDiscoverability !== "nobody") {
    throw badRequest("Choose who can find you by phone.", "bad_privacy");
  }
  const emailChanging = email !== current.email;
  const phoneChanging = phone !== current.phone;
  if (emailChanging || phoneChanging) {
    if (!input.currentPassword) throw new HttpError(401, "Enter your current password.", "password_required");
    const secret = await db.query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [userId]);
    const ok = await verifyPassword(input.currentPassword, secret.rows[0]?.password_hash ?? "");
    if (!ok) throw new HttpError(401, "That password is not correct.", "bad_password");
  }
  try {
    const result = await db.query<UserRow>(
      `UPDATE users
       SET username = $2, email = $3, display_name = $4, avatar_url = $5, phone = $6, phone_discoverability = $7
       WHERE id = $1
       RETURNING *`,
      [userId, username, email, displayName, avatarUrl, phone, phoneDiscoverability],
    );
    return toSelf(result.rows[0]);
  } catch (error) {
    if (isUnique(error, "users_phone_key")) throw new HttpError(409, "That phone number is already registered.", "phone_taken");
    if (isUnique(error, "users_email_key")) throw new HttpError(409, "That email is already registered.", "email_taken");
    if (isUnique(error, "users_username_key")) throw new HttpError(409, "That username is taken.", "username_taken");
    throw error;
  }
}

export async function searchUsers(db: Db, userId: string, query: string) {
  const q = query.trim().slice(0, 32);
  if (!q) return [];
  const asPhone = looksLikePhone(q) ? normalizePhone(q) : null;
  if (asPhone) {
    const result = await db.query<UserRow>(
      `SELECT * FROM users
       WHERE id <> $1 AND phone = $2 AND phone_discoverability = 'everyone'
       LIMIT 1`,
      [userId, asPhone],
    );
    return result.rows.map(toPublic);
  }
  if (/^\d{5,10}$/.test(q)) {
    const result = await db.query<UserRow>(
      `SELECT * FROM users WHERE id <> $1 AND public_id = $2 LIMIT 1`,
      [userId, q],
    );
    return result.rows.map(toPublic);
  }
  const handle = (q.startsWith("@") ? q.slice(1) : q).toLowerCase();
  if (handle.length < 3) return [];
  const pattern = `%${handle.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
  const result = await db.query<UserRow>(
    `SELECT * FROM users
     WHERE id <> $1 AND username ILIKE $2 ESCAPE '\\'
     ORDER BY username
     LIMIT 20`,
    [userId, pattern],
  );
  return result.rows.map(toPublic);
}

/** Match device contacts. The list is not written anywhere. */
export async function discoverByPhones(db: Db, userId: string, rawPhones: string[]) {
  const phones = [...new Set(rawPhones.map((value) => normalizePhone(value)).filter((value): value is string => Boolean(value)))].slice(0, 300);
  if (!phones.length) return [];
  const result = await db.query<UserRow>(
    `SELECT * FROM users
     WHERE id <> $1 AND phone = ANY($2::text[]) AND phone_discoverability = 'everyone'
     ORDER BY display_name
     LIMIT 50`,
    [userId, phones],
  );
  return result.rows.map(toPublic);
}

function looksLikePhone(value: string) {
  const compact = value.replace(/[\s().-]/g, "");
  if (compact.startsWith("+") || compact.startsWith("00") || compact.startsWith("0")) return true;
  return /^\d{11,15}$/.test(compact);
}

export async function listContacts(db: Db, userId: string) {
  const result = await db.query<UserRow>(
    `SELECT u.* FROM contacts c
     JOIN users u ON u.id = c.contact_id
     WHERE c.owner_id = $1
     ORDER BY u.display_name`,
    [userId],
  );
  return result.rows.map(toPublic);
}

export async function addContact(db: Db, userId: string, username: string) {
  const handle = cleanUsername(username);
  const found = await db.query<UserRow>("SELECT * FROM users WHERE username = $1", [handle]);
  const contact = found.rows[0];
  if (!contact) throw new HttpError(404, "No one uses that username.", "not_found");
  if (contact.id === userId) throw badRequest("You cannot add yourself.", "invalid_input");
  await db.query(
    `INSERT INTO contacts (owner_id, contact_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [userId, contact.id],
  );
  return toPublic(contact);
}

export async function removeContact(db: Db, userId: string, contactId: string) {
  await db.query("DELETE FROM contacts WHERE owner_id = $1 AND contact_id = $2", [userId, contactId]);
}

export async function touchLastSeen(db: Db, userId: string) {
  const result = await db.query<{ last_seen_at: Date }>(
    "UPDATE users SET last_seen_at = now() WHERE id = $1 RETURNING last_seen_at",
    [userId],
  );
  return iso(result.rows[0]?.last_seen_at);
}

function isUnique(error: unknown, constraint: string) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505" &&
    "constraint" in error &&
    (error as { constraint?: string }).constraint === constraint
  );
}
