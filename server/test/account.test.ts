import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { registerUser, searchUsers, updateProfile, usernameAvailable } from "../src/users";
import { authOpts, makeUser, openTestDb } from "./helpers";

const ctx = await openTestDb();

beforeEach(async () => {
  await ctx.reset();
});
afterAll(async () => {
  await ctx.close();
});

describe("account editing", () => {
  it("renames a user and the new handle is what search finds", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const other = await makeUser(ctx.db, "rahim");
    expect((await usernameAvailable(ctx.db, mina.id, "mina")).available).toBe(true);
    expect((await usernameAvailable(ctx.db, mina.id, "rahim1")).available).toBe(false);
    expect((await usernameAvailable(ctx.db, mina.id, "No")).valid).toBe(false);
    const renamed = await updateProfile(ctx.db, mina.id, { username: "mina_new", displayName: "মিনা নতুন" });
    expect(renamed.username).toBe("mina_new");
    expect(renamed.displayName).toBe("মিনা নতুন");
    expect((await searchUsers(ctx.db, other.id, "mina_new"))[0]?.id).toBe(mina.id);
    expect(await searchUsers(ctx.db, other.id, "mina1")).toEqual([]);
  });

  it("requires the current password to change email or phone, and keeps them unique", async () => {
    const mina = await makeUser(ctx.db, "mina");
    await registerUser(
      ctx.db,
      { username: "sara", email: "sara@example.com", password: "password123", displayName: "Sara", phone: "01711111111" },
      authOpts,
    );
    await expect(updateProfile(ctx.db, mina.id, { email: "mina.new@example.com" })).rejects.toMatchObject({
      code: "password_required",
    });
    await expect(
      updateProfile(ctx.db, mina.id, { email: "mina.new@example.com", currentPassword: "wrong-pass" }),
    ).rejects.toMatchObject({ code: "bad_password" });
    const emailed = await updateProfile(ctx.db, mina.id, {
      email: "mina.new@example.com",
      currentPassword: "password123",
    });
    expect(emailed.email).toBe("mina.new@example.com");
    await expect(
      updateProfile(ctx.db, mina.id, { email: "sara@example.com", currentPassword: "password123" }),
    ).rejects.toMatchObject({ code: "email_taken" });
    await expect(updateProfile(ctx.db, mina.id, { email: "not-an-email", currentPassword: "password123" })).rejects.toMatchObject({
      code: "bad_email",
    });
    const phoned = await updateProfile(ctx.db, mina.id, { phone: "01812345678", currentPassword: "password123" });
    expect(phoned.phone).toBe("+8801812345678");
    await expect(
      updateProfile(ctx.db, mina.id, { phone: "+8801711111111", currentPassword: "password123" }),
    ).rejects.toMatchObject({ code: "phone_taken" });
    await expect(updateProfile(ctx.db, mina.id, { displayName: "শুধু নাম" })).resolves.toMatchObject({
      displayName: "শুধু নাম",
    });
  });
});
