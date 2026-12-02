import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { CallHub, type CallKind } from "./call-hub";
import {
  getMessage,
  markAllDelivered,
  markDelivered,
  markRead,
  memberIds,
  requireMember,
  sendMessage,
  type Message,
} from "./chats";
import { originAllowed, type AppConfig } from "./config";
import type { Db } from "./db";
import { HttpError } from "./errors";
import { readToken } from "./tokens";
import { touchLastSeen } from "./users";

/**
 * Socket.IO carries chat events and WebRTC signaling. Payloads are relayed to a
 * target user id; the server does not assume a mesh. A later SFU can join as
 * the target of the same call:signal events.
 */
export class Realtime {
  io: Server | null = null;
  readonly hub: CallHub;
  private sockets = new Map<string, Set<string>>();
  private openChats = new Map<string, Set<string>>();

  constructor(
    private db: Db,
    private config: AppConfig,
  ) {
    this.hub = new CallHub(db, (userId, event, payload) => this.toUser(userId, event, payload));
  }

  attach(server: HttpServer) {
    const io = new Server(server, {
      cors: {
        origin: (origin, callback) => {
          if (originAllowed(origin, this.config.corsOrigins, this.config.nodeEnv)) callback(null, true);
          else callback(new Error("Origin not allowed"));
        },
        methods: ["GET", "POST"],
      },
      maxHttpBufferSize: 1_000_000,
    });
    this.io = io;
    io.use((socket, next) => {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string") return next(new Error("unauthorized"));
      try {
        const payload = readToken(token, this.config.jwtSecret);
        socket.data.userId = payload.sub;
        next();
      } catch {
        next(new Error("unauthorized"));
      }
    });
    io.on("connection", async (socket) => {
      const userId = socket.data.userId as string;
      socket.join(`user:${userId}`);
      const set = this.sockets.get(userId) ?? new Set<string>();
      const first = set.size === 0;
      set.add(socket.id);
      this.sockets.set(userId, set);
      if (first) {
        io.emit("presence", { userId, online: true, lastSeenAt: null });
        const delivered = await markAllDelivered(this.db, userId);
        for (const row of delivered) {
          if (!row.senderId) continue;
          const fresh = await getMessage(this.db, row.senderId, row.messageId);
          this.toUser(row.senderId, "receipt", {
            conversationId: row.conversationId,
            messageId: row.messageId,
            tick: fresh.tick,
          });
        }
      }
      socket.emit("ready", { userId, onlineUserIds: [...this.sockets.keys()] });
      for (const call of this.hub.listLive()) {
        const person = call.participants.find((item) => item.userId === userId);
        if (person && (person.status === "invited" || person.status === "missed")) {
          this.toUser(userId, "call:incoming", call);
        }
      }

      socket.on("conversation:open", async (body: { conversationId?: string }, ack?: Ack) => {
        try {
          const conversationId = String(body?.conversationId ?? "");
          await requireMember(this.db, conversationId, userId);
          const open = this.openChats.get(userId) ?? new Set<string>();
          open.add(conversationId);
          this.openChats.set(userId, open);
          const updated = await markRead(this.db, userId, conversationId);
          for (const row of updated) {
            if (!row.senderId) continue;
            const fresh = await getMessage(this.db, row.senderId, row.messageId);
            this.toUser(row.senderId, "receipt", {
              conversationId,
              messageId: row.messageId,
              tick: fresh.tick,
            });
          }
          ack?.({ ok: true });
        } catch (error) {
          ack?.({ ok: false, error: errorText(error) });
        }
      });

      socket.on("conversation:close", (body: { conversationId?: string }) => {
        const conversationId = String(body?.conversationId ?? "");
        this.openChats.get(userId)?.delete(conversationId);
      });

      socket.on("typing", async (body: { conversationId?: string; active?: boolean }) => {
        const conversationId = String(body?.conversationId ?? "");
        try {
          await requireMember(this.db, conversationId, userId);
        } catch {
          return;
        }
        const ids = await memberIds(this.db, conversationId);
        for (const id of ids) {
          if (id === userId) continue;
          this.toUser(id, "typing", { conversationId, userId, active: Boolean(body?.active) });
        }
      });

      socket.on(
        "message:send",
        async (body: { conversationId?: string; body?: string }, ack?: Ack) => {
          try {
            const message = await sendMessage(this.db, userId, String(body?.conversationId ?? ""), {
              body: body?.body ?? "",
              kind: "text",
            });
            const fresh = await this.publishMessage(message);
            ack?.({ ok: true, message: fresh });
          } catch (error) {
            ack?.({ ok: false, error: errorText(error), code: errorCode(error) });
          }
        },
      );

      socket.on(
        "call:start",
        async (body: { conversationId?: string; kind?: CallKind }, ack?: Ack) => {
          try {
            const kind = body?.kind === "video" ? "video" : "voice";
            const call = await this.hub.start(userId, String(body?.conversationId ?? ""), kind);
            ack?.({ ok: true, call });
          } catch (error) {
            ack?.({ ok: false, error: errorText(error), code: errorCode(error) });
          }
        },
      );

      socket.on("call:respond", async (body: { callId?: string; accept?: boolean }, ack?: Ack) => {
        try {
          const call = await this.hub.respond(userId, String(body?.callId ?? ""), Boolean(body?.accept));
          ack?.({ ok: true, call });
        } catch (error) {
          ack?.({ ok: false, error: errorText(error), code: errorCode(error) });
        }
      });

      socket.on(
        "call:signal",
        (body: { callId?: string; targetUserId?: string; payload?: unknown }, ack?: Ack) => {
          try {
            const payload = body?.payload;
            if (JSON.stringify(payload ?? null).length > 120_000) {
              throw new HttpError(413, "Signal payload is too large.", "bad_signal");
            }
            this.hub.signal(userId, String(body?.callId ?? ""), String(body?.targetUserId ?? ""), payload);
            ack?.({ ok: true });
          } catch (error) {
            ack?.({ ok: false, error: errorText(error) });
          }
        },
      );

      socket.on("call:state", (body: { callId?: string; muted?: boolean; camera?: boolean; sharing?: boolean }) => {
        void this.hub.setState(
          userId,
          String(body?.callId ?? ""),
          Boolean(body?.muted),
          Boolean(body?.camera),
          Boolean(body?.sharing),
        );
      });

      socket.on("call:leave", async (body: { callId?: string }, ack?: Ack) => {
        await this.hub.leave(userId, String(body?.callId ?? ""));
        ack?.({ ok: true });
      });

      socket.on("disconnect", async () => {
        const set = this.sockets.get(userId);
        set?.delete(socket.id);
        if (set && set.size > 0) return;
        this.sockets.delete(userId);
        this.openChats.delete(userId);
        for (const call of this.hub.listLive()) {
          const person = call.participants.find((item) => item.userId === userId);
          if (person?.status === "joined") await this.hub.leave(userId, call.id);
        }
        const lastSeenAt = await touchLastSeen(this.db, userId);
        io.emit("presence", { userId, online: false, lastSeenAt });
      });
    });
    return io;
  }

  online(userId: string) {
    return (this.sockets.get(userId)?.size ?? 0) > 0;
  }

  hasOpen(userId: string, conversationId: string) {
    return this.openChats.get(userId)?.has(conversationId) ?? false;
  }

  async publishMessage(message: Message) {
    const ids = await memberIds(this.db, message.conversationId);
    for (const id of ids) {
      if (id === message.senderId) continue;
      if (this.hasOpen(id, message.conversationId)) await markRead(this.db, id, message.conversationId);
      else if (this.online(id)) await markDelivered(this.db, id, [message.id]);
    }
    const viewer = message.senderId ?? ids[0];
    const fresh = viewer ? await getMessage(this.db, viewer, message.id) : message;
    for (const id of ids) this.toUser(id, "message:new", fresh);
    return fresh;
  }

  private toUser(userId: string, event: string, payload: unknown) {
    this.io?.to(`user:${userId}`).emit(event, payload);
  }
}

type Ack = (body: Record<string, unknown>) => void;

function errorText(error: unknown) {
  if (error instanceof HttpError) return error.message;
  return "Something went wrong.";
}

function errorCode(error: unknown) {
  if (error instanceof HttpError) return error.code;
  return "error";
}
