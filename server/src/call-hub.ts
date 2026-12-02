import { randomUUID } from "crypto";
import type { Db } from "./db";
import { HttpError } from "./errors";
import { requireMember } from "./chats";

/**
 * In-memory call room. Signaling is a targeted relay (from, to, payload) so a
 * future SFU can replace the mesh without changing this event shape: the SFU
 * would be just another participant the clients address.
 * One process owns live calls. The free Render plan runs a single instance.
 */
export type CallKind = "voice" | "video";
export type ParticipantStatus = "invited" | "joined" | "declined" | "left" | "missed";

export type CallParticipant = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  status: ParticipantStatus;
  muted: boolean;
  camera: boolean;
  sharing: boolean;
};

export type CallSnapshot = {
  id: string;
  conversationId: string;
  kind: CallKind;
  status: "ringing" | "active" | "ended" | "missed" | "declined";
  initiatorId: string;
  participants: CallParticipant[];
  offerTo?: string[];
};

type Emit = (userId: string, event: string, payload: unknown) => void;

type LiveParticipant = CallParticipant & { status: ParticipantStatus };

type LiveCall = {
  id: string;
  conversationId: string;
  kind: CallKind;
  status: "ringing" | "active";
  initiatorId: string;
  participants: Map<string, LiveParticipant>;
  timer: NodeJS.Timeout | null;
};

const MAX_JOINED = 6;

export class CallHub {
  private calls = new Map<string, LiveCall>();
  private byConversation = new Map<string, string>();
  private locks = new Map<string, Promise<void>>();

  constructor(
    private db: Db,
    private emit: Emit,
    private ringMs = 45_000,
  ) {}

  async start(userId: string, conversationId: string, kind: CallKind): Promise<CallSnapshot> {
    return this.lock(conversationId, async () => {
      await requireMember(this.db, conversationId, userId);
      const existingId = this.byConversation.get(conversationId);
      const existing = existingId ? this.calls.get(existingId) : undefined;
      if (existing) {
        const mine = existing.participants.get(userId);
        if (mine?.status === "joined") return this.snapshot(existing);
        return this.acceptLocked(existing, userId);
      }
      const members = await this.db.query<{
        user_id: string;
        display_name: string;
        username: string;
        avatar_url: string | null;
      }>(
        `SELECT cm.user_id, u.display_name, u.username, u.avatar_url
         FROM conversation_members cm JOIN users u ON u.id = cm.user_id
         WHERE cm.conversation_id = $1`,
        [conversationId],
      );
      const id = randomUUID();
      const participants = new Map<string, LiveParticipant>();
      for (const member of members.rows) {
        const self = member.user_id === userId;
        participants.set(member.user_id, {
          userId: member.user_id,
          displayName: member.display_name,
          username: member.username,
          avatarUrl: member.avatar_url,
          status: self ? "joined" : "invited",
          muted: false,
          camera: self && kind === "video",
          sharing: false,
        });
      }
      await this.db.query(
        `INSERT INTO calls (id, conversation_id, initiator_id, kind, status) VALUES ($1, $2, $3, $4, 'ringing')`,
        [id, conversationId, userId, kind],
      );
      for (const person of participants.values()) {
        await this.db.query(
          `INSERT INTO call_participants (call_id, user_id, status, joined_at)
           VALUES ($1, $2, $3, CASE WHEN $3 = 'joined' THEN now() ELSE NULL END)`,
          [id, person.userId, person.status],
        );
      }
      const call: LiveCall = {
        id,
        conversationId,
        kind,
        status: "ringing",
        initiatorId: userId,
        participants,
        timer: null,
      };
      this.calls.set(id, call);
      this.byConversation.set(conversationId, id);
      call.timer = setTimeout(() => {
        void this.ringExpired(id);
      }, this.ringMs);
      call.timer.unref?.();
      const snap = this.snapshot(call);
      for (const person of participants.values()) {
        if (person.userId === userId) continue;
        this.emit(person.userId, "call:incoming", snap);
      }
      this.emit(userId, "call:state", snap);
      return snap;
    });
  }

  async respond(userId: string, callId: string, accept: boolean) {
    const call = this.calls.get(callId);
    if (!call) throw new HttpError(404, "That call has ended.", "not_found");
    return this.lock(call.conversationId, async () => {
      const current = this.calls.get(callId);
      if (!current) throw new HttpError(404, "That call has ended.", "not_found");
      if (!accept) return this.declineLocked(current, userId);
      return this.acceptLocked(current, userId);
    });
  }

  signal(userId: string, callId: string, targetUserId: string, payload: unknown) {
    const call = this.calls.get(callId);
    if (!call) throw new HttpError(404, "That call has ended.", "not_found");
    const from = call.participants.get(userId);
    const to = call.participants.get(targetUserId);
    if (from?.status !== "joined" || to?.status !== "joined") {
      throw new HttpError(403, "Both people need to be in the call.", "forbidden");
    }
    this.emit(targetUserId, "call:signal", { callId, fromUserId: userId, payload });
  }

  async setState(userId: string, callId: string, muted: boolean, camera: boolean, sharing = false) {
    const call = this.calls.get(callId);
    const person = call?.participants.get(userId);
    if (!call || person?.status !== "joined") return;
    person.muted = muted;
    person.camera = camera;
    person.sharing = sharing;
    this.broadcast(call, "call:peer", { callId, userId, muted, camera, sharing });
  }

  async leave(userId: string, callId: string) {
    const call = this.calls.get(callId);
    if (!call) return;
    return this.lock(call.conversationId, async () => {
      const current = this.calls.get(callId);
      if (!current) return;
      const person = current.participants.get(userId);
      if (!person || person.status === "left" || person.status === "declined") return;
      person.status = "left";
      await this.db.query(
        `UPDATE call_participants SET status = 'left', left_at = now() WHERE call_id = $1 AND user_id = $2`,
        [callId, userId],
      );
      const joined = [...current.participants.values()].filter((item) => item.status === "joined");
      if (!joined.length) {
        const status = current.status === "active" ? "ended" : "missed";
        await this.finish(current, status);
        return;
      }
      this.broadcast(current, "call:state", this.snapshot(current));
    });
  }

  listLive() {
    return [...this.calls.values()].map((call) => this.snapshot(call));
  }

  private async acceptLocked(call: LiveCall, userId: string) {
    const person = call.participants.get(userId);
    if (!person) throw new HttpError(403, "You were not invited.", "forbidden");
    if (person.status === "joined") return this.snapshot(call);
    const joined = [...call.participants.values()].filter((item) => item.status === "joined");
    if (joined.length >= MAX_JOINED) throw new HttpError(409, "This call is full.", "call_full");
    const offerTo = joined.map((item) => item.userId);
    person.status = "joined";
    person.camera = call.kind === "video";
    const wasRinging = call.status === "ringing";
    call.status = "active";
    if (call.timer) {
      clearTimeout(call.timer);
      call.timer = null;
    }
    await this.db.query(
      `UPDATE call_participants SET status = 'joined', joined_at = now() WHERE call_id = $1 AND user_id = $2`,
      [call.id, userId],
    );
    if (wasRinging) {
      await this.db.query(
        `UPDATE calls SET status = 'active', started_at = now() WHERE id = $1`,
        [call.id],
      );
    }
    const snap = this.snapshot(call);
    this.broadcast(call, "call:state", snap);
    this.emit(userId, "call:state", { ...snap, offerTo });
    return { ...snap, offerTo };
  }

  private async declineLocked(call: LiveCall, userId: string) {
    const person = call.participants.get(userId);
    if (!person) throw new HttpError(403, "You were not invited.", "forbidden");
    if (person.status === "joined") {
      person.status = "left";
      await this.db.query(
        `UPDATE call_participants SET status = 'left', left_at = now() WHERE call_id = $1 AND user_id = $2`,
        [call.id, userId],
      );
      const stillThere = [...call.participants.values()].filter((item) => item.status === "joined");
      if (!stillThere.length) {
        await this.finish(call, call.status === "active" ? "ended" : "missed");
        return { ...this.snapshot(call), status: call.status === "active" ? "ended" : "missed" } as CallSnapshot;
      }
      const snap = this.snapshot(call);
      this.broadcast(call, "call:state", snap);
      return snap;
    }
    person.status = "declined";
    await this.db.query(
      `UPDATE call_participants SET status = 'declined' WHERE call_id = $1 AND user_id = $2`,
      [call.id, userId],
    );
    const pending = [...call.participants.values()].filter(
      (item) => item.userId !== call.initiatorId && (item.status === "invited" || item.status === "joined"),
    );
    const anyoneJoined = [...call.participants.values()].some(
      (item) => item.userId !== call.initiatorId && item.status === "joined",
    );
    if (!pending.length && !anyoneJoined) {
      await this.finish(call, "declined");
      return this.snapshot({ ...call, status: "active" });
    }
    this.broadcast(call, "call:state", this.snapshot(call));
    return this.snapshot(call);
  }

  private async ringExpired(callId: string) {
    const call = this.calls.get(callId);
    if (!call || call.status !== "ringing") return;
    await this.lock(call.conversationId, async () => {
      const current = this.calls.get(callId);
      if (!current || current.status !== "ringing") return;
      for (const person of current.participants.values()) {
        if (person.status === "invited") {
          person.status = "missed";
          await this.db.query(
            `UPDATE call_participants SET status = 'missed' WHERE call_id = $1 AND user_id = $2`,
            [callId, person.userId],
          );
        }
      }
      await this.finish(current, "missed");
    });
  }

  private async finish(call: LiveCall, status: "ended" | "missed" | "declined") {
    if (call.timer) clearTimeout(call.timer);
    this.calls.delete(call.id);
    if (this.byConversation.get(call.conversationId) === call.id) {
      this.byConversation.delete(call.conversationId);
    }
    await this.db.query(`UPDATE calls SET status = $2, ended_at = now() WHERE id = $1 AND ended_at IS NULL`, [
      call.id,
      status,
    ]);
    for (const person of call.participants.values()) {
      this.emit(person.userId, "call:ended", { callId: call.id, status });
    }
  }

  private snapshot(call: LiveCall): CallSnapshot {
    return {
      id: call.id,
      conversationId: call.conversationId,
      kind: call.kind,
      status: call.status,
      initiatorId: call.initiatorId,
      participants: [...call.participants.values()].map((person) => ({ ...person })),
    };
  }

  private broadcast(call: LiveCall, event: string, payload: unknown) {
    for (const person of call.participants.values()) {
      if (person.status === "left") continue;
      this.emit(person.userId, event, payload);
    }
  }

  private async lock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(key) ?? Promise.resolve();
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.locks.set(
      key,
      previous.then(() => gate),
    );
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

export async function listCallHistory(db: Db, userId: string) {
  const result = await db.query<{
    id: string;
    conversation_id: string;
    initiator_id: string;
    kind: CallKind;
    status: string;
    started_at: Date | string | null;
    ended_at: Date | string | null;
    created_at: Date | string;
    participants: {
      userId: string;
      displayName: string;
      username: string;
      avatarUrl: string | null;
      status: ParticipantStatus;
    }[];
  }>(
    `SELECT c.id, c.conversation_id, c.initiator_id, c.kind, c.status, c.started_at, c.ended_at, c.created_at,
       (
         SELECT json_agg(json_build_object(
           'userId', u.id,
           'displayName', u.display_name,
           'username', u.username,
           'avatarUrl', u.avatar_url,
           'status', cp.status
         ) ORDER BY u.display_name)
         FROM call_participants cp JOIN users u ON u.id = cp.user_id
         WHERE cp.call_id = c.id
       ) AS participants
     FROM calls c
     JOIN call_participants me ON me.call_id = c.id AND me.user_id = $1
     ORDER BY c.created_at DESC
     LIMIT 50`,
    [userId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    initiatorId: row.initiator_id,
    kind: row.kind,
    status: row.status,
    startedAt: row.started_at ? new Date(row.started_at).toISOString() : null,
    endedAt: row.ended_at ? new Date(row.ended_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
    participants: row.participants ?? [],
  }));
}

export async function closeOrphanCalls(db: Db) {
  await db.query(
    `UPDATE calls SET status = 'ended', ended_at = COALESCE(ended_at, now())
     WHERE status IN ('ringing', 'active')`,
  );
}
