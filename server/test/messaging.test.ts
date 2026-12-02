import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  createDirect,
  listMessages,
  markDelivered,
  markRead,
  sendMessage,
} from "../src/chats";
import { HttpError } from "../src/errors";
import { addContact, listContacts, removeContact, searchUsers } from "../src/users";
import { makeUser, openTestDb } from "./helpers";

const ctx = await openTestDb();

beforeEach(async () => {
  await ctx.reset();
});
afterAll(async () => {
  await ctx.close();
});

describe("messaging", () => {
  it("opens one direct chat per pair and keeps history in order", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const first = await createDirect(ctx.db, mina.id, rahim.id);
    const again = await createDirect(ctx.db, rahim.id, mina.id);
    expect(again.id).toBe(first.id);
    expect(first.type).toBe("direct");
    expect(first.members).toHaveLength(2);
    await expect(createDirect(ctx.db, mina.id, mina.id)).rejects.toBeInstanceOf(HttpError);

    await sendMessage(ctx.db, rahim.id, first.id, { body: "কালকের নকশা দেখেছ?" });
    await sendMessage(ctx.db, mina.id, first.id, { body: "দেখেছি।" });
    await sendMessage(ctx.db, rahim.id, first.id, { body: "সন্ধ্যায় পাঠাচ্ছি।" });
    const page = await listMessages(ctx.db, mina.id, first.id, { limit: 10 });
    expect(page.messages.map((message) => message.body)).toEqual([
      "কালকের নকশা দেখেছ?",
      "দেখেছি।",
      "সন্ধ্যায় পাঠাচ্ছি।",
    ]);
    expect(page.hasMore).toBe(false);
    expect(page.messages[1].tick).toBe("sent");
    expect(page.messages[0].tick).toBeNull();
  });

  it("moves ticks from sent to delivered to read", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const chat = await createDirect(ctx.db, mina.id, rahim.id);
    const sent = await sendMessage(ctx.db, mina.id, chat.id, { body: "hello" });
    expect(sent.tick).toBe("sent");
    const delivered = await markDelivered(ctx.db, rahim.id, [sent.id]);
    expect(delivered).toHaveLength(1);
    const afterDelivered = await listMessages(ctx.db, mina.id, chat.id, {});
    expect(afterDelivered.messages[0].tick).toBe("delivered");
    const read = await markRead(ctx.db, rahim.id, chat.id);
    expect(read.map((row) => row.messageId)).toContain(sent.id);
    const afterRead = await listMessages(ctx.db, mina.id, chat.id, {});
    expect(afterRead.messages[0].tick).toBe("read");
    const stranger = await makeUser(ctx.db, "sara");
    await expect(listMessages(ctx.db, stranger.id, chat.id, {})).rejects.toMatchObject({ code: "not_member" });
  });

  it("pages older messages", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const chat = await createDirect(ctx.db, mina.id, rahim.id);
    for (let n = 1; n <= 5; n += 1) {
      await sendMessage(ctx.db, mina.id, chat.id, { body: `n${n}` });
    }
    const latest = await listMessages(ctx.db, mina.id, chat.id, { limit: 2 });
    expect(latest.hasMore).toBe(true);
    expect(latest.messages.map((message) => message.body)).toEqual(["n4", "n5"]);
    const oldest = latest.messages[0];
    const earlier = await listMessages(ctx.db, mina.id, chat.id, {
      limit: 2,
      before: oldest.createdAt,
      beforeId: oldest.id,
    });
    expect(earlier.messages.map((message) => message.body)).toEqual(["n2", "n3"]);
  });

  it("searches people and stores contacts", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const found = await searchUsers(ctx.db, mina.id, "rah");
    expect(found.map((person) => person.username)).toEqual([rahim.username]);
    const self = await searchUsers(ctx.db, mina.id, "mina");
    expect(self).toHaveLength(0);
    const contact = await addContact(ctx.db, mina.id, rahim.username);
    expect(contact.id).toBe(rahim.id);
    await addContact(ctx.db, mina.id, rahim.username.toUpperCase());
    expect(await listContacts(ctx.db, mina.id)).toHaveLength(1);
    await removeContact(ctx.db, mina.id, rahim.id);
    expect(await listContacts(ctx.db, mina.id)).toHaveLength(0);
    await expect(addContact(ctx.db, mina.id, mina.username)).rejects.toBeInstanceOf(HttpError);
  });
});
