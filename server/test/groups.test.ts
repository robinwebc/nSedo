import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  addMember,
  createDirect,
  createGroup,
  getConversation,
  listMessages,
  promoteMember,
  removeMember,
  renameGroup,
  sendMessage,
} from "../src/chats";
import { makeUser, openTestDb } from "./helpers";

const ctx = await openTestDb();

beforeEach(async () => {
  await ctx.reset();
});
afterAll(async () => {
  await ctx.close();
});

describe("groups", () => {
  it("makes the creator an admin and posts a system line", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const sara = await makeUser(ctx.db, "sara");
    const group = await createGroup(ctx.db, mina.id, "নকশা দল", [rahim.id, sara.id, rahim.id]);
    expect(group.type).toBe("group");
    expect(group.title).toBe("নকশা দল");
    expect(group.members).toHaveLength(3);
    expect(group.members.find((member) => member.id === mina.id)?.role).toBe("admin");
    expect(group.members.find((member) => member.id === rahim.id)?.role).toBe("member");
    const history = await listMessages(ctx.db, mina.id, group.id, {});
    expect(history.messages[0].kind).toBe("system");
    expect(JSON.parse(history.messages[0].body ?? "{}").key).toBe("group_created");
  });

  it("lets only an admin add, remove, and rename", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const sara = await makeUser(ctx.db, "sara");
    const group = await createGroup(ctx.db, mina.id, "নকশা দল", [rahim.id]);
    await expect(addMember(ctx.db, rahim.id, group.id, sara.id)).rejects.toMatchObject({ status: 403, code: "forbidden" });
    const withSara = await addMember(ctx.db, mina.id, group.id, sara.id);
    expect(withSara?.members).toHaveLength(3);
    await expect(addMember(ctx.db, mina.id, group.id, sara.id)).rejects.toMatchObject({ code: "already_member" });
    const renamed = await renameGroup(ctx.db, mina.id, group.id, "নকশা কক্ষ");
    expect(renamed.title).toBe("নকশা কক্ষ");
    await expect(renameGroup(ctx.db, rahim.id, group.id, "nope")).rejects.toMatchObject({ code: "forbidden" });
    const removed = await removeMember(ctx.db, mina.id, group.id, rahim.id);
    expect(removed?.members.map((member) => member.id)).not.toContain(rahim.id);
    await expect(sendMessage(ctx.db, rahim.id, group.id, { body: "still here?" })).rejects.toMatchObject({
      code: "not_member",
    });
    const seen = await getConversation(ctx.db, sara.id, group.id);
    expect(seen.members).toHaveLength(2);
  });

  it("refuses to drop the last admin and allows a member to leave after a promotion", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const group = await createGroup(ctx.db, mina.id, "দুজন", [rahim.id]);
    await expect(removeMember(ctx.db, mina.id, group.id, mina.id)).rejects.toMatchObject({ code: "last_admin" });
    await promoteMember(ctx.db, mina.id, group.id, rahim.id);
    const left = await removeMember(ctx.db, mina.id, group.id, mina.id);
    expect(left).toBeNull();
    const remaining = await getConversation(ctx.db, rahim.id, group.id);
    expect(remaining.members).toHaveLength(1);
    expect(remaining.members[0].role).toBe("admin");
  });

  it("does not add people to a direct chat", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const sara = await makeUser(ctx.db, "sara");
    const direct = await createDirect(ctx.db, mina.id, rahim.id);
    await expect(addMember(ctx.db, mina.id, direct.id, sara.id)).rejects.toMatchObject({ code: "not_group" });
  });
});
