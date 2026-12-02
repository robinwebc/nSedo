import { randomUUID } from "crypto";
import type { Db } from "./db";
import { badRequest, HttpError } from "./errors";
import { iso, type PublicUser } from "./users";

export type Member = PublicUser & { role: "admin" | "member" };

export type Message = {
  id: string;
  conversationId: string;
  senderId: string | null;
  senderName: string | null;
  senderUsername: string | null;
  kind: "text" | "image" | "file" | "system";
  body: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentMime: string | null;
  attachmentSize: number | null;
  createdAt: string;
  tick: "sent" | "delivered" | "read" | null;
};

export type Conversation = {
  id: string;
  type: "direct" | "group";
  title: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  unread: number;
  members: Member[];
  lastMessage: Pick<Message, "id" | "kind" | "body" | "senderId" | "attachmentName" | "createdAt"> | null;
};

type MemberRow = {
  id: string;
  public_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  last_seen_at: Date | string | null;
  created_at: Date | string;
  role: "admin" | "member";
};

type ConversationRow = {
  id: string;
  type: "direct" | "group";
  title: string | null;
  created_by: string | null;
  created_at: Date | string;
  updated_at: Date | string;
  unread: number;
  members: MemberRow[] | string | null;
  last_message: {
    id: string;
    kind: Message["kind"];
    body: string | null;
    senderId: string | null;
    attachmentName: string | null;
    createdAt: Date | string;
  } | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asArray<T>(value: T[] | string | null | undefined): T[] {
  if (!value) return [];
  if (typeof value === "string") return JSON.parse(value) as T[];
  return value;
}

function mapMember(row: MemberRow): Member {
  return {
    id: row.id,
    publicId: row.public_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    lastSeenAt: iso(row.last_seen_at),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    role: row.role,
  };
}

function mapConversation(row: ConversationRow): Conversation {
  const last = row.last_message;
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    createdBy: row.created_by,
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
    unread: Number(row.unread ?? 0),
    members: asArray(row.members).map(mapMember),
    lastMessage: last
      ? {
          id: last.id,
          kind: last.kind,
          body: last.body,
          senderId: last.senderId,
          attachmentName: last.attachmentName,
          createdAt: iso(last.createdAt) ?? new Date().toISOString(),
        }
      : null,
  };
}

const conversationSelect = `
  SELECT c.id, c.type, c.title, c.created_by, c.created_at, c.updated_at,
    (
      SELECT count(*)::int FROM message_receipts r
      JOIN messages m ON m.id = r.message_id
      WHERE m.conversation_id = c.id AND r.user_id = $1 AND r.read_at IS NULL
    ) AS unread,
    (
      SELECT json_agg(json_build_object(
        'id', u.id,
        'public_id', u.public_id,
        'username', u.username,
        'display_name', u.display_name,
        'avatar_url', u.avatar_url,
        'last_seen_at', u.last_seen_at,
        'created_at', u.created_at,
        'role', cm.role
      ) ORDER BY u.display_name)
      FROM conversation_members cm
      JOIN users u ON u.id = cm.user_id
      WHERE cm.conversation_id = c.id
    ) AS members,
    (
      SELECT json_build_object(
        'id', m.id,
        'kind', m.kind,
        'body', m.body,
        'senderId', m.sender_id,
        'attachmentName', m.attachment_name,
        'createdAt', m.created_at
      )
      FROM messages m
      WHERE m.conversation_id = c.id
      ORDER BY m.created_at DESC
      LIMIT 1
    ) AS last_message
  FROM conversations c
`;

export async function listConversations(db: Db, userId: string) {
  const result = await db.query<ConversationRow>(
    `${conversationSelect}
     JOIN conversation_members me ON me.conversation_id = c.id AND me.user_id = $1
     ORDER BY c.updated_at DESC`,
    [userId],
  );
  return result.rows.map(mapConversation);
}

export async function getConversation(db: Db, userId: string, conversationId: string) {
  assertId(conversationId);
  const result = await db.query<ConversationRow>(
    `${conversationSelect}
     JOIN conversation_members me ON me.conversation_id = c.id AND me.user_id = $1
     WHERE c.id = $2`,
    [userId, conversationId],
  );
  if (!result.rows[0]) throw new HttpError(404, "Conversation not found.", "not_found");
  return mapConversation(result.rows[0]);
}

async function membership(db: Db, conversationId: string, userId: string) {
  const result = await db.query<{ role: "admin" | "member"; type: "direct" | "group"; title: string | null }>(
    `SELECT cm.role, c.type, c.title
     FROM conversation_members cm
     JOIN conversations c ON c.id = cm.conversation_id
     WHERE cm.conversation_id = $1 AND cm.user_id = $2`,
    [conversationId, userId],
  );
  return result.rows[0] ?? null;
}

export async function requireMember(db: Db, conversationId: string, userId: string) {
  assertId(conversationId);
  const row = await membership(db, conversationId, userId);
  if (!row) throw new HttpError(403, "You are not in this conversation.", "not_member");
  return row;
}

export async function createDirect(db: Db, userId: string, otherId: string) {
  assertId(otherId);
  if (otherId === userId) throw badRequest("Choose someone else.", "invalid_input");
  const other = await db.query("SELECT id FROM users WHERE id = $1", [otherId]);
  if (!other.rows[0]) throw new HttpError(404, "That person does not exist.", "not_found");
  const [low, high] = userId < otherId ? [userId, otherId] : [otherId, userId];
  return db.transaction(async (tx) => {
    const existing = await tx.query<{ conversation_id: string }>(
      "SELECT conversation_id FROM direct_pairs WHERE user_low = $1 AND user_high = $2",
      [low, high],
    );
    if (existing.rows[0]) return getConversation(tx, userId, existing.rows[0].conversation_id);
    const id = randomUUID();
    await tx.query(
      `INSERT INTO conversations (id, type, created_by) VALUES ($1, 'direct', $2)`,
      [id, userId],
    );
    await tx.query(
      `INSERT INTO conversation_members (conversation_id, user_id, role) VALUES ($1, $2, 'member'), ($1, $3, 'member')`,
      [id, userId, otherId],
    );
    await tx.query(
      `INSERT INTO direct_pairs (user_low, user_high, conversation_id) VALUES ($1, $2, $3)`,
      [low, high, id],
    );
    return getConversation(tx, userId, id);
  });
}

export async function createGroup(db: Db, userId: string, title: string, memberIds: string[]) {
  const name = title.trim();
  if (name.length < 1 || name.length > 80) throw badRequest("Give the group a name, up to 80 characters.", "bad_name");
  const unique = [...new Set(memberIds.filter((id) => id !== userId))];
  for (const id of unique) assertId(id);
  if (unique.length > 49) throw badRequest("A group can hold 50 people.", "too_many");
  if (unique.length) {
    const found = await db.query<{ id: string }>("SELECT id FROM users WHERE id = ANY($1::uuid[])", [unique]);
    if (found.rows.length !== unique.length) throw new HttpError(404, "One of those people does not exist.", "not_found");
  }
  return db.transaction(async (tx) => {
    const id = randomUUID();
    await tx.query(
      `INSERT INTO conversations (id, type, title, created_by) VALUES ($1, 'group', $2, $3)`,
      [id, name, userId],
    );
    await tx.query(
      `INSERT INTO conversation_members (conversation_id, user_id, role) VALUES ($1, $2, 'admin')`,
      [id, userId],
    );
    for (const memberId of unique) {
      await tx.query(
        `INSERT INTO conversation_members (conversation_id, user_id, role) VALUES ($1, $2, 'member')`,
        [id, memberId],
      );
    }
    const actor = await tx.query<{ display_name: string }>("SELECT display_name FROM users WHERE id = $1", [userId]);
    await insertSystem(tx, id, { key: "group_created", name: actor.rows[0]?.display_name ?? "" });
    return getConversation(tx, userId, id);
  });
}

export async function renameGroup(db: Db, userId: string, conversationId: string, title: string) {
  const row = await requireMember(db, conversationId, userId);
  if (row.type !== "group") throw badRequest("Only groups have a name.", "not_group");
  if (row.role !== "admin") throw new HttpError(403, "Only an admin can rename the group.", "forbidden");
  const name = title.trim();
  if (name.length < 1 || name.length > 80) throw badRequest("Give the group a name, up to 80 characters.", "bad_name");
  await db.query("UPDATE conversations SET title = $2, updated_at = now() WHERE id = $1", [conversationId, name]);
  const actor = await db.query<{ display_name: string }>("SELECT display_name FROM users WHERE id = $1", [userId]);
  await insertSystem(db, conversationId, { key: "group_renamed", name: actor.rows[0]?.display_name ?? "", title: name });
  return getConversation(db, userId, conversationId);
}

export async function addMember(db: Db, userId: string, conversationId: string, memberId: string) {
  assertId(memberId);
  const row = await requireMember(db, conversationId, userId);
  if (row.type !== "group") throw badRequest("People cannot be added to a direct chat.", "not_group");
  if (row.role !== "admin") throw new HttpError(403, "Only an admin can add people.", "forbidden");
  const count = await db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM conversation_members WHERE conversation_id = $1",
    [conversationId],
  );
  if (Number(count.rows[0]?.n ?? 0) >= 50) throw badRequest("This group is full.", "too_many");
  const person = await db.query<{ id: string; display_name: string }>(
    "SELECT id, display_name FROM users WHERE id = $1",
    [memberId],
  );
  if (!person.rows[0]) throw new HttpError(404, "That person does not exist.", "not_found");
  const inserted = await db.query(
    `INSERT INTO conversation_members (conversation_id, user_id, role) VALUES ($1, $2, 'member')
     ON CONFLICT DO NOTHING`,
    [conversationId, memberId],
  );
  if (!inserted.rowCount) throw new HttpError(409, "They are already in the group.", "already_member");
  await db.query("UPDATE conversations SET updated_at = now() WHERE id = $1", [conversationId]);
  await insertSystem(db, conversationId, { key: "member_added", name: person.rows[0].display_name });
  return getConversation(db, userId, conversationId);
}

export async function removeMember(db: Db, userId: string, conversationId: string, memberId: string) {
  assertId(memberId);
  const row = await requireMember(db, conversationId, userId);
  if (row.type !== "group") throw badRequest("Direct chats stay between the two of you.", "not_group");
  const leaving = memberId === userId;
  if (!leaving && row.role !== "admin") throw new HttpError(403, "Only an admin can remove people.", "forbidden");
  const target = await db.query<{ role: "admin" | "member"; display_name: string }>(
    `SELECT cm.role, u.display_name
     FROM conversation_members cm JOIN users u ON u.id = cm.user_id
     WHERE cm.conversation_id = $1 AND cm.user_id = $2`,
    [conversationId, memberId],
  );
  if (!target.rows[0]) throw new HttpError(404, "They are not in this group.", "not_found");
  if (target.rows[0].role === "admin") {
    const admins = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM conversation_members
       WHERE conversation_id = $1 AND role = 'admin'`,
      [conversationId],
    );
    if (Number(admins.rows[0]?.n ?? 0) <= 1) {
      throw badRequest("Promote another admin before the last admin leaves.", "last_admin");
    }
  }
  await db.query("DELETE FROM conversation_members WHERE conversation_id = $1 AND user_id = $2", [
    conversationId,
    memberId,
  ]);
  await db.query("UPDATE conversations SET updated_at = now() WHERE id = $1", [conversationId]);
  await insertSystem(db, conversationId, {
    key: leaving ? "member_left" : "member_removed",
    name: target.rows[0].display_name,
  });
  const remaining = await db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM conversation_members WHERE conversation_id = $1",
    [conversationId],
  );
  if (Number(remaining.rows[0]?.n ?? 0) === 0) {
    await db.query("DELETE FROM conversations WHERE id = $1", [conversationId]);
    return null;
  }
  if (leaving) return null;
  return getConversation(db, userId, conversationId);
}

export async function promoteMember(db: Db, userId: string, conversationId: string, memberId: string) {
  assertId(memberId);
  const row = await requireMember(db, conversationId, userId);
  if (row.type !== "group") throw badRequest("Direct chats have no admins.", "not_group");
  if (row.role !== "admin") throw new HttpError(403, "Only an admin can promote.", "forbidden");
  const updated = await db.query(
    `UPDATE conversation_members SET role = 'admin'
     WHERE conversation_id = $1 AND user_id = $2`,
    [conversationId, memberId],
  );
  if (!updated.rowCount) throw new HttpError(404, "They are not in this group.", "not_found");
  return getConversation(db, userId, conversationId);
}

type Attachment = {
  url: string;
  name: string;
  mime: string;
  size: number;
};

export async function sendMessage(
  db: Db,
  userId: string,
  conversationId: string,
  input: { body?: string | null; kind?: "text" | "image" | "file"; attachment?: Attachment | null },
) {
  await requireMember(db, conversationId, userId);
  const attachment = input.attachment ?? null;
  let kind = input.kind ?? (attachment ? (attachment.mime.startsWith("image/") ? "image" : "file") : "text");
  if (kind === "text" && attachment) kind = attachment.mime.startsWith("image/") ? "image" : "file";
  const body = (input.body ?? "").trim();
  if (kind === "text" && !body) throw badRequest("Write a message first.", "empty_message");
  if (body.length > 4000) throw badRequest("That message is too long.", "too_long");
  if ((kind === "image" || kind === "file") && !attachment) {
    throw badRequest("Attach a file.", "missing_file");
  }
  const id = randomUUID();
  const message = await db.transaction(async (tx) => {
    const inserted = await tx.query<{ id: string }>(
      `INSERT INTO messages
        (id, conversation_id, sender_id, kind, body, attachment_url, attachment_name, attachment_mime, attachment_size)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        id,
        conversationId,
        userId,
        kind,
        body || null,
        attachment?.url ?? null,
        attachment?.name ?? null,
        attachment?.mime ?? null,
        attachment?.size ?? null,
      ],
    );
    await tx.query(
      `INSERT INTO message_receipts (message_id, user_id)
       SELECT $1, cm.user_id FROM conversation_members cm
       WHERE cm.conversation_id = $2 AND cm.user_id <> $3`,
      [inserted.rows[0].id, conversationId, userId],
    );
    await tx.query("UPDATE conversations SET updated_at = now() WHERE id = $1", [conversationId]);
    return getMessage(tx, userId, inserted.rows[0].id);
  });
  return message;
}

async function insertSystem(db: Db, conversationId: string, payload: Record<string, string>) {
  await db.query(
    `INSERT INTO messages (id, conversation_id, sender_id, kind, body) VALUES ($1, $2, NULL, 'system', $3)`,
    [randomUUID(), conversationId, JSON.stringify(payload)],
  );
}

type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  display_name: string | null;
  username: string | null;
  kind: Message["kind"];
  body: string | null;
  attachment_url: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  attachment_size: number | null;
  created_at: Date | string;
  tick: Message["tick"];
};

function mapMessage(row: MessageRow): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderName: row.display_name,
    senderUsername: row.username,
    kind: row.kind,
    body: row.body,
    attachmentUrl: row.attachment_url,
    attachmentName: row.attachment_name,
    attachmentMime: row.attachment_mime,
    attachmentSize: row.attachment_size,
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    tick: row.tick,
  };
}

const messageSelect = `
  SELECT m.id, m.conversation_id, m.sender_id, u.display_name, u.username, m.kind, m.body,
    m.attachment_url, m.attachment_name, m.attachment_mime, m.attachment_size, m.created_at,
    CASE
      WHEN m.sender_id IS DISTINCT FROM $1::uuid OR m.kind = 'system' THEN NULL
      WHEN EXISTS (SELECT 1 FROM message_receipts r WHERE r.message_id = m.id)
        AND NOT EXISTS (SELECT 1 FROM message_receipts r WHERE r.message_id = m.id AND r.read_at IS NULL)
        THEN 'read'
      WHEN EXISTS (SELECT 1 FROM message_receipts r WHERE r.message_id = m.id)
        AND NOT EXISTS (SELECT 1 FROM message_receipts r WHERE r.message_id = m.id AND r.delivered_at IS NULL)
        THEN 'delivered'
      ELSE 'sent'
    END AS tick
  FROM messages m
  LEFT JOIN users u ON u.id = m.sender_id
`;

export async function getMessage(db: Db, viewerId: string, messageId: string) {
  const result = await db.query<MessageRow>(`${messageSelect} WHERE m.id = $2::uuid`, [viewerId, messageId]);
  if (!result.rows[0]) throw new HttpError(404, "Message not found.", "not_found");
  return mapMessage(result.rows[0]);
}

export async function listMessages(
  db: Db,
  userId: string,
  conversationId: string,
  opts: { limit?: number; before?: string | null; beforeId?: string | null },
) {
  await requireMember(db, conversationId, userId);
  const limit = Math.min(Math.max(opts.limit ?? 40, 1), 100);
  const before = opts.before ?? null;
  const beforeId = opts.beforeId && UUID.test(opts.beforeId) ? opts.beforeId : null;
  const result = await db.query<MessageRow>(
    `${messageSelect}
     WHERE m.conversation_id = $2::uuid
       AND (
         $3::timestamptz IS NULL
         OR (m.created_at, m.id) < ($3::timestamptz, COALESCE($4::uuid, 'ffffffff-ffff-ffff-ffff-ffffffffffff'))
       )
     ORDER BY m.created_at DESC, m.id DESC
     LIMIT $5`,
    [userId, conversationId, before, beforeId, limit + 1],
  );
  const hasMore = result.rows.length > limit;
  const page = result.rows.slice(0, limit).reverse().map(mapMessage);
  return { messages: page, hasMore };
}

export async function markRead(db: Db, userId: string, conversationId: string) {
  await requireMember(db, conversationId, userId);
  const result = await db.query<{ message_id: string; sender_id: string | null }>(
    `UPDATE message_receipts r
     SET delivered_at = COALESCE(r.delivered_at, now()), read_at = now()
     FROM messages m
     WHERE r.message_id = m.id
       AND m.conversation_id = $1
       AND r.user_id = $2
       AND r.read_at IS NULL
     RETURNING r.message_id, m.sender_id`,
    [conversationId, userId],
  );
  return result.rows.map((row) => ({ messageId: row.message_id, senderId: row.sender_id }));
}

export async function markAllDelivered(db: Db, userId: string) {
  const result = await db.query<{ message_id: string; sender_id: string | null; conversation_id: string }>(
    `UPDATE message_receipts r
     SET delivered_at = now()
     FROM messages m
     WHERE r.message_id = m.id
       AND r.user_id = $1
       AND r.delivered_at IS NULL
     RETURNING r.message_id, m.sender_id, m.conversation_id`,
    [userId],
  );
  return result.rows.map((row) => ({
    messageId: row.message_id,
    senderId: row.sender_id,
    conversationId: row.conversation_id,
  }));
}

export async function markDelivered(db: Db, userId: string, messageIds: string[]) {
  const ids = messageIds.filter((id) => UUID.test(id));
  if (!ids.length) return [];
  const result = await db.query<{ message_id: string; sender_id: string | null; conversation_id: string }>(
    `UPDATE message_receipts r
     SET delivered_at = now()
     FROM messages m
     WHERE r.message_id = m.id
       AND r.user_id = $1
       AND r.message_id = ANY($2::uuid[])
       AND r.delivered_at IS NULL
     RETURNING r.message_id, m.sender_id, m.conversation_id`,
    [userId, ids],
  );
  return result.rows.map((row) => ({
    messageId: row.message_id,
    senderId: row.sender_id,
    conversationId: row.conversation_id,
  }));
}

export async function memberIds(db: Db, conversationId: string) {
  const result = await db.query<{ user_id: string }>(
    "SELECT user_id FROM conversation_members WHERE conversation_id = $1",
    [conversationId],
  );
  return result.rows.map((row) => row.user_id);
}

function assertId(id: string) {
  if (!UUID.test(id)) throw badRequest("That id is not valid.", "bad_id");
}
