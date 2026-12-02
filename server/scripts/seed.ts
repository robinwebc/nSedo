import "dotenv/config";
import { createDirect, createGroup, sendMessage } from "../src/chats";
import { loadConfig } from "../src/config";
import { createPool, migrate, poolDb } from "../src/db";
import { registerUser } from "../src/users";

const people = [
  { username: "mina", email: "mina@nsedo.app", password: "MinaPass123!", displayName: "মিনা হাসান" },
  { username: "rahim", email: "rahim@nsedo.app", password: "RahimPass123!", displayName: "রহিম করিম" },
  { username: "sara", email: "sara@nsedo.app", password: "SaraPass123!", displayName: "সারা আহমেদ" },
];

async function main() {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  const db = poolDb(pool);
  await migrate(db);
  const opts = { rounds: config.bcryptRounds, jwtSecret: config.jwtSecret };
  const ids: Record<string, string> = {};
  for (const person of people) {
    const existing = await db.query<{ id: string }>("SELECT id FROM users WHERE username = $1", [person.username]);
    if (existing.rows[0]) {
      ids[person.username] = existing.rows[0].id;
      continue;
    }
    const created = await registerUser(db, person, opts);
    ids[person.username] = created.user.id;
  }

  const direct = await createDirect(db, ids.mina, ids.rahim);
  const count = await db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM messages WHERE conversation_id = $1 AND kind = 'text'",
    [direct.id],
  );
  if (Number(count.rows[0]?.n ?? 0) === 0) {
    await sendMessage(db, ids.rahim, direct.id, { body: "কালকের নকশা দেখেছ?" });
    await sendMessage(db, ids.mina, direct.id, { body: "দেখেছি। বাঁকের জায়গাটা একটু ফাঁকা রাখো।" });
    await sendMessage(db, ids.rahim, direct.id, { body: "ঠিক আছে, সন্ধ্যায় পাঠাচ্ছি।" });
  }

  const groups = await db.query<{ id: string }>(
    "SELECT id FROM conversations WHERE type = 'group' AND title = $1 LIMIT 1",
    ["নকশা দল"],
  );
  if (!groups.rows[0]) {
    const group = await createGroup(db, ids.mina, "নকশা দল", [ids.rahim, ids.sara]);
    await sendMessage(db, ids.mina, group.id, { body: "সবাইকে স্বাগতম। এখানে নকশার কথা হবে।" });
    await sendMessage(db, ids.sara, group.id, { body: "আমি ফাইলটা আজ রাতে রেখে দেব।" });
  }

  await pool.end();
  console.log("Seeded mina, rahim, and sara.");
  console.log("Passwords: MinaPass123!  RahimPass123!  SaraPass123!");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
