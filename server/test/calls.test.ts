import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CallHub, listCallHistory } from "../src/call-hub";
import { createGroup } from "../src/chats";
import { makeUser, openTestDb } from "./helpers";

const ctx = await openTestDb();

beforeEach(async () => {
  await ctx.reset();
});
afterAll(async () => {
  await ctx.close();
});

function harness() {
  const events: { userId: string; event: string; payload: Record<string, unknown> }[] = [];
  const hub = new CallHub(
    ctx.db,
    (userId, event, payload) => events.push({ userId, event, payload: payload as Record<string, unknown> }),
    60_000,
  );
  return { hub, events };
}

describe("calls", () => {
  it("rings the other person, accepts, and relays a signal only between joined peers", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const sara = await makeUser(ctx.db, "sara");
    const group = await createGroup(ctx.db, mina.id, "কল", [rahim.id, sara.id]);
    const { hub, events } = harness();
    const started = await hub.start(mina.id, group.id, "video");
    expect(started.status).toBe("ringing");
    expect(started.participants.find((person) => person.userId === mina.id)?.status).toBe("joined");
    expect(events.filter((event) => event.event === "call:incoming").map((event) => event.userId).sort()).toEqual(
      [rahim.id, sara.id].sort(),
    );

    const accepted = await hub.respond(rahim.id, started.id, true);
    expect(accepted.status).toBe("active");
    expect(accepted.offerTo).toEqual([mina.id]);

    hub.signal(rahim.id, started.id, mina.id, { type: "offer", sdp: "v=0" });
    expect(events.some((event) => event.event === "call:signal" && event.userId === mina.id)).toBe(true);
    expect(() => hub.signal(sara.id, started.id, mina.id, { type: "offer", sdp: "v=0" })).toThrowError(/Both people/);

    await hub.respond(sara.id, started.id, false);
    await hub.leave(mina.id, started.id);
    await hub.leave(rahim.id, started.id);
    const history = await listCallHistory(ctx.db, mina.id);
    expect(history[0].status).toBe("ended");
    expect(history[0].kind).toBe("video");
    expect(history[0].participants).toHaveLength(3);
  });

  it("stops at six joined participants", async () => {
    const users = [];
    for (let n = 1; n <= 7; n += 1) users.push(await makeUser(ctx.db, "user", n));
    const [host, ...rest] = users;
    const group = await createGroup(
      ctx.db,
      host.id,
      "বড় কল",
      rest.map((person) => person.id),
    );
    const { hub } = harness();
    const started = await hub.start(host.id, group.id, "voice");
    for (const person of rest.slice(0, 5)) {
      const joined = await hub.respond(person.id, started.id, true);
      expect(joined.status).toBe("active");
    }
    await expect(hub.respond(rest[5].id, started.id, true)).rejects.toMatchObject({ code: "call_full" });
  });

  it("records a decline when nobody answers", async () => {
    const mina = await makeUser(ctx.db, "mina");
    const rahim = await makeUser(ctx.db, "rahim");
    const group = await createGroup(ctx.db, mina.id, "দুজন", [rahim.id]);
    const { hub, events } = harness();
    const started = await hub.start(mina.id, group.id, "voice");
    await hub.respond(rahim.id, started.id, false);
    expect(events.some((event) => event.event === "call:ended" && event.payload.status === "declined")).toBe(true);
    const history = await listCallHistory(ctx.db, rahim.id);
    expect(history[0].status).toBe("declined");
  });
});
