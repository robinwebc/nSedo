import fs from "fs";
import path from "path";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { listCallHistory } from "./call-hub";
import {
  addMember,
  createDirect,
  createGroup,
  getConversation,
  getMessage,
  listConversations,
  listMessages,
  markRead,
  promoteMember,
  removeMember,
  renameGroup,
  sendMessage,
} from "./chats";
import { iceServers, originAllowed, type AppConfig } from "./config";
import type { Db } from "./db";
import { HttpError } from "./errors";
import { rateLimit } from "./limit";
import { Realtime } from "./realtime";
import { readToken, signToken } from "./tokens";
import { openMedia, storeMedia } from "./uploads";
import {
  addContact,
  getSelf,
  listContacts,
  loginUser,
  registerUser,
  removeContact,
  discoverByPhones,
  searchUsers,
  updateProfile,
  usernameAvailable,
} from "./users";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

type Authed = Request & { userId: string };

export function createApp(db: Db, config: AppConfig, realtime: Realtime) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    cors({
      origin(origin, callback) {
        if (originAllowed(origin, config.corsOrigins, config.nodeEnv)) callback(null, true);
        else callback(new Error("Origin not allowed"));
      },
    }),
  );
  app.use(express.json({ limit: "1mb" }));

  const authOpts = { rounds: config.bcryptRounds, jwtSecret: config.jwtSecret };

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/rtc", (_req, res) => {
    res.json({ iceServers: iceServers(config), meshLimit: 6 });
  });

  app.post("/api/auth/register", wrap(async (req, res) => {
    const body = z
      .object({
        username: z.string(),
        email: z.string().optional().nullable(),
        password: z.string(),
        displayName: z.string().optional(),
        phone: z.string().optional().nullable(),
      })
      .parse(req.body);
    const result = await registerUser(
      db,
      { ...body, displayName: body.displayName || body.username },
      authOpts,
    );
    res.status(201).json(result);
  }));

  app.post("/api/auth/login", wrap(async (req, res) => {
    const body = z.object({ login: z.string(), password: z.string() }).parse(req.body);
    res.json(await loginUser(db, body, authOpts));
  }));

  app.get("/api/media/:id", wrap(async (req, res) => {
    const media = await openMedia(db, config, req.params.id);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'");
    res.setHeader("Cache-Control", "private, max-age=86400");
    if (media.redirect) {
      res.redirect(302, media.redirect);
      return;
    }
    const inline = media.mime.startsWith("image/") || media.mime.startsWith("video/") || media.mime.startsWith("audio/");
    res.setHeader("Content-Type", media.mime);
    res.setHeader(
      "Content-Disposition",
      `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(media.name)}"`,
    );
    const stream = media.stream;
    if (stream && typeof (stream as NodeJS.ReadableStream).pipe === "function") {
      (stream as NodeJS.ReadableStream).pipe(res);
      return;
    }
    if (stream && Symbol.asyncIterator in Object(stream)) {
      for await (const chunk of stream as AsyncIterable<Buffer>) res.write(chunk);
      res.end();
      return;
    }
    throw new HttpError(404, "File not found.", "not_found");
  }));

  app.use("/api", (req, res, next) => {
    if (req.path.startsWith("/auth/") || req.path.startsWith("/media/") || req.path === "/rtc") return next();
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Sign in first.", code: "unauthorized" });
      return;
    }
    try {
      const payload = readToken(header.slice(7), config.jwtSecret);
      (req as Authed).userId = payload.sub;
      next();
    } catch {
      res.status(401).json({ error: "Sign in first.", code: "unauthorized" });
    }
  });

  app.get("/api/me", wrap(async (req, res) => {
    res.json({ user: await getSelf(db, uid(req)) });
  }));

  app.patch("/api/me", wrap(async (req, res) => {
    const userId = uid(req);
    const before = await getSelf(db, userId);
    const body = z
      .object({
        displayName: z.string().optional(),
        username: z.string().optional(),
        email: z.string().nullable().optional(),
        phone: z.string().nullable().optional(),
        phoneDiscoverability: z.enum(["everyone", "nobody"]).optional(),
        currentPassword: z.string().optional(),
      })
      .parse(req.body);
    const user = await updateProfile(db, userId, body);
    const token = user.username !== before.username ? signToken({ sub: user.id, username: user.username }, config.jwtSecret) : undefined;
    res.json({ user, token });
  }));

  app.get("/api/users/username-available", wrap(async (req, res) => {
    res.json(await usernameAvailable(db, uid(req), String(req.query.username ?? "")));
  }));

  app.post("/api/me/avatar", upload.single("file"), wrap(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Choose an image.", "bad_file");
    if (!req.file.mimetype.startsWith("image/") || req.file.mimetype === "image/svg+xml") {
      throw new HttpError(400, "Use a JPEG, PNG, GIF, or WebP image.", "bad_file");
    }
    const media = await storeMedia(db, config, uid(req), req.file, publicBase(req, config));
    res.json({ user: await updateProfile(db, uid(req), { avatarUrl: media.url }) });
  }));

  app.get("/api/users/search", wrap(async (req, res) => {
    const userId = uid(req);
    rateLimit(`search:${userId}`, 30, 60_000);
    res.json({ users: await searchUsers(db, userId, String(req.query.q ?? "")) });
  }));

  app.post("/api/users/discover", wrap(async (req, res) => {
    const userId = uid(req);
    rateLimit(`discover:${userId}`, 8, 60_000);
    const body = z.object({ phones: z.array(z.string()).max(300) }).parse(req.body);
    res.json({ users: await discoverByPhones(db, userId, body.phones) });
  }));

  app.get("/api/contacts", wrap(async (req, res) => {
    res.json({ contacts: await listContacts(db, uid(req)) });
  }));

  app.post("/api/contacts", wrap(async (req, res) => {
    const body = z.object({ username: z.string() }).parse(req.body);
    res.status(201).json({ contact: await addContact(db, uid(req), body.username) });
  }));

  app.delete("/api/contacts/:userId", wrap(async (req, res) => {
    await removeContact(db, uid(req), req.params.userId);
    res.json({ ok: true });
  }));

  app.get("/api/conversations", wrap(async (req, res) => {
    res.json({ conversations: await listConversations(db, uid(req)) });
  }));

  app.post("/api/conversations/direct", wrap(async (req, res) => {
    const body = z.object({ userId: z.string() }).parse(req.body);
    res.status(201).json({ conversation: await createDirect(db, uid(req), body.userId) });
  }));

  app.post("/api/conversations/group", wrap(async (req, res) => {
    const body = z.object({ title: z.string(), memberIds: z.array(z.string()).default([]) }).parse(req.body);
    const conversation = await createGroup(db, uid(req), body.title, body.memberIds);
    res.status(201).json({ conversation });
  }));

  app.get("/api/conversations/:id", wrap(async (req, res) => {
    res.json({ conversation: await getConversation(db, uid(req), req.params.id) });
  }));

  app.patch("/api/conversations/:id", wrap(async (req, res) => {
    const body = z.object({ title: z.string() }).parse(req.body);
    res.json({ conversation: await renameGroup(db, uid(req), req.params.id, body.title) });
  }));

  app.post("/api/conversations/:id/members", wrap(async (req, res) => {
    const body = z.object({ userId: z.string() }).parse(req.body);
    res.json({ conversation: await addMember(db, uid(req), req.params.id, body.userId) });
  }));

  app.delete("/api/conversations/:id/members/:userId", wrap(async (req, res) => {
    const conversation = await removeMember(db, uid(req), req.params.id, req.params.userId);
    res.json({ conversation });
  }));

  app.post("/api/conversations/:id/admins", wrap(async (req, res) => {
    const body = z.object({ userId: z.string() }).parse(req.body);
    res.json({ conversation: await promoteMember(db, uid(req), req.params.id, body.userId) });
  }));

  app.get("/api/conversations/:id/messages", wrap(async (req, res) => {
    const limit = req.query.limit ? Number(req.query.limit) : 40;
    const page = await listMessages(db, uid(req), req.params.id, {
      limit,
      before: typeof req.query.before === "string" ? req.query.before : null,
      beforeId: typeof req.query.beforeId === "string" ? req.query.beforeId : null,
    });
    res.json(page);
  }));

  app.post("/api/conversations/:id/messages", (req, res, next) => {
    const type = req.headers["content-type"] ?? "";
    if (type.includes("multipart/form-data")) {
      upload.single("file")(req, res, (error) => (error ? next(error) : next()));
      return;
    }
    next();
  }, wrap(async (req, res) => {
    let attachment = null;
    if (req.file) {
      const media = await storeMedia(db, config, uid(req), req.file, publicBase(req, config));
      attachment = { url: media.url, name: media.name, mime: media.mime, size: media.size };
    }
    const message = await sendMessage(db, uid(req), req.params.id, {
      body: typeof req.body?.body === "string" ? req.body.body : "",
      attachment,
    });
    const fresh = await realtime.publishMessage(message);
    res.status(201).json({ message: fresh });
  }));

  app.post("/api/conversations/:id/read", wrap(async (req, res) => {
    const updated = await markRead(db, uid(req), req.params.id);
    for (const row of updated) {
      if (!row.senderId) continue;
      const fresh = await getMessage(db, row.senderId, row.messageId);
      realtime.io?.to(`user:${row.senderId}`).emit("receipt", {
        conversationId: req.params.id,
        messageId: row.messageId,
        tick: fresh.tick,
      });
    }
    res.json({ ok: true, updated: updated.length });
  }));

  app.get("/api/calls", wrap(async (req, res) => {
    res.json({ calls: await listCallHistory(db, uid(req)) });
  }));

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: "Check the form and try again.", code: "invalid_input" });
      return;
    }
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ error: "That file is too large.", code: "file_too_large" });
      return;
    }
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    if (error instanceof Error && error.message === "Origin not allowed") {
      res.status(403).json({ error: "Origin not allowed", code: "cors" });
      return;
    }
    console.error(error);
    res.status(500).json({ error: "Something went wrong.", code: "error" });
  });

  return app;
}

function uid(req: Request) {
  return (req as Authed).userId;
}

function publicBase(req: Request, config: AppConfig) {
  if (config.publicBaseUrl) return config.publicBaseUrl;
  const forwarded = req.headers["x-forwarded-proto"];
  const proto = (typeof forwarded === "string" ? forwarded.split(",")[0] : req.protocol) || "http";
  return `${proto}://${req.get("host")}`;
}

function wrap(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

export function ensureUploadDir(dir: string) {
  fs.mkdirSync(path.resolve(dir), { recursive: true });
}
