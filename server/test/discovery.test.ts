import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { resetLimits, rateLimit } from "../src/limit";
import { HttpError } from "../src/errors";
import { normalizePhone } from "../src/phone";
import { discoverByPhones, searchUsers, updateProfile } from "../src/users";
import { authOpts, makeUser, openTestDb } from "./helpers";
import { registerUser } from "../src/users";

const ctx = await openTestDb();

beforeEach(async () => {
  await ctx.reset();
  resetLimits();
});
afterAll(async () => {
  await ctx.close();
});

describe("discovery", () => {
  it("normalizes Bangladesh numbers to E.164", () => {
    expect(normalizePhone("01712345678")).toBe("+8801712345678");
    expect(normalizePhone("+880 1712-345-678")).toBe("+8801712345678");
    expect(normalizePhone("8801712345678")).toBe("+8801712345678");
    expect(normalizePhone("1712345678")).toBe("+8801712345678");
    expect(normalizePhone("12")).toBeNull();
  });

  it("finds a username only after three characters, and an id by exact match", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await registerUser(
      ctx.db,
      { username: "rahim", email: "rahim@example.com", password: "password123", displayName: "Rahim", phone: "01711111111" },
      authOpts,
    );
    expect(await searchUsers(ctx.db, mina.id, "ra")).toEqual([]);
    expect(await searchUsers(ctx.db, mina.id, "@rah")).toHaveLength(1);
    expect((await searchUsers(ctx.db, mina.id, rahim.user.publicId))[0]?.username).toBe("rahim");
    expect((await searchUsers(ctx.db, mina.id, "01711111111"))[0]?.id).toBe(rahim.user.id);
    expect((await searchUsers(ctx.db, mina.id, "01711111111"))[0]).not.toHaveProperty("phone");
  });

  it("hides a phone when the owner chooses nobody", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const sara = await registerUser(
      ctx.db,
      { username: "sara", email: "sara@example.com", password: "password123", displayName: "Sara", phone: "+8801812345678" },
      authOpts,
    );
    await updateProfile(ctx.db, sara.user.id, { phoneDiscoverability: "nobody" });
    expect(await searchUsers(ctx.db, mina.id, "+8801812345678")).toEqual([]);
    expect((await searchUsers(ctx.db, mina.id, "sara"))[0]?.username).toBe("sara");
  });

  it("matches contact numbers without storing them", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await registerUser(
      ctx.db,
      { username: "rahim2", email: "rahim2@example.com", password: "password123", displayName: "Rahim", phone: "01600000000" },
      authOpts,
    );
    const before = await ctx.db.query<{ n: number }>("SELECT count(*)::int AS n FROM contacts");
    const found = await discoverByPhones(ctx.db, mina.id, ["not-a-number", "01600000000", "01500000000"]);
    const after = await ctx.db.query<{ n: number }>("SELECT count(*)::int AS n FROM contacts");
    expect(found.map((person) => person.id)).toEqual([rahim.user.id]);
    expect(after.rows[0].n).toBe(before.rows[0].n);
    await updateProfile(ctx.db, rahim.user.id, { phoneDiscoverability: "nobody" });
    expect(await discoverByPhones(ctx.db, mina.id, ["01600000000"])).toEqual([]);
  });

  it("rejects a duplicate phone and limits lookups", async () => {
    await registerUser(
      ctx.db,
      { username: "one", email: "one@example.com", password: "password123", displayName: "One", phone: "01900000000" },
      authOpts,
    );
    await expect(
      registerUser(
        ctx.db,
        { username: "two", email: "two@example.com", password: "password123", displayName: "Two", phone: "+8801900000000" },
        authOpts,
      ),
    ).rejects.toMatchObject({ code: "phone_taken" });
    expect(() => {
      for (let n = 0; n < 3; n += 1) rateLimit("lookup-test", 3, 60_000);
    }).not.toThrow();
    expect(() => rateLimit("lookup-test", 3, 60_000)).toThrow(HttpError);
  });
});
