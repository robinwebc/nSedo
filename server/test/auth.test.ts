import http from "http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";
import { HttpError } from "../src/errors";
import { loginUser, registerUser } from "../src/users";
import { readToken } from "../src/tokens";
import { Realtime } from "../src/realtime";
import { authOpts, makeUser, openTestDb } from "./helpers";

const ctx = await openTestDb();

beforeAll(async () => {
  await ctx.reset();
});
beforeEach(async () => {
  await ctx.reset();
});
afterAll(async () => {
  await ctx.close();
});

describe("auth", () => {
  it("registers a user and returns a token without the password hash", async () => {
    const result = await registerUser(
      ctx.db,
      { username: "Mina", email: "Mina@Example.com", password: "password123", displayName: "মিনা" },
      authOpts,
    );
    expect(result.user.username).toBe("mina");
    expect(result.user.email).toBe("mina@example.com");
    expect(result.user.displayName).toBe("মিনা");
    expect(result.user).not.toHaveProperty("password_hash");
    expect(result.token.split(".")).toHaveLength(3);
    const payload = readToken(result.token, authOpts.jwtSecret);
    expect(payload.sub).toBe(result.user.id);
    const row = await ctx.db.query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [
      result.user.id,
    ]);
    expect(row.rows[0].password_hash.startsWith("$2")).toBe(true);
  });

  it("rejects duplicate usernames and emails", async () => {
    await makeUser(ctx.db, "mina");
    await expect(
      registerUser(ctx.db, { username: "mina1", email: "other@example.com", password: "password123", displayName: "A" }, authOpts),
    ).rejects.toMatchObject({ code: "username_taken", status: 409 });
    await expect(
      registerUser(
        ctx.db,
        { username: "other", email: "mina1@example.com", password: "password123", displayName: "B" },
        authOpts,
      ),
    ).rejects.toMatchObject({ code: "email_taken", status: 409 });
  });

  it("rejects weak passwords and bad usernames", async () => {
    await expect(
      registerUser(ctx.db, { username: "okname", password: "short", displayName: "A" }, authOpts),
    ).rejects.toBeInstanceOf(HttpError);
    await expect(
      registerUser(ctx.db, { username: "No", password: "password123", displayName: "A" }, authOpts),
    ).rejects.toMatchObject({ code: "bad_username" });
  });

  it("logs in with username or email and rejects a wrong password", async () => {
    const account = await makeUser(ctx.db, "rahim");
    const byName = await loginUser(ctx.db, { login: "Rahim1", password: account.password }, authOpts);
    expect(byName.user.id).toBe(account.id);
    const byEmail = await loginUser(ctx.db, { login: account.email!, password: account.password }, authOpts);
    expect(byEmail.user.username).toBe(account.username);
    await expect(loginUser(ctx.db, { login: account.username, password: "nope-nope" }, authOpts)).rejects.toMatchObject({
      status: 401,
      code: "invalid_login",
    });
    await expect(loginUser(ctx.db, { login: "missing", password: "password123" }, authOpts)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("serves register and login over HTTP", async () => {
    const config = loadConfig({
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL,
      JWT_SECRET: authOpts.jwtSecret,
      BCRYPT_ROUNDS: "4",
    });
    const realtime = new Realtime(ctx.db, config);
    const app = createApp(ctx.db, config, realtime);
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("no port");
    const base = `http://127.0.0.1:${address.port}`;
    try {
      const registered = await fetch(`${base}/api/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username: "sara",
          email: "sara@example.com",
          password: "password123",
          displayName: "সারা",
        }),
      });
      expect(registered.status).toBe(201);
      const body = (await registered.json()) as { token: string; user: { displayName: string } };
      expect(body.user.displayName).toBe("সারা");
      const me = await fetch(`${base}/api/me`, { headers: { authorization: `Bearer ${body.token}` } });
      expect(me.status).toBe(200);
      const logged = await fetch(`${base}/api/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ login: "sara@example.com", password: "password123" }),
      });
      expect(logged.status).toBe(200);
      const health = await fetch(`${base}/health`);
      expect(await health.json()).toEqual({ ok: true });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
