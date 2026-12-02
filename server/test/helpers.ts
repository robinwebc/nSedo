import type { Pool } from "pg";
import { createPool, migrate, poolDb, type Db } from "../src/db";
import { registerUser, type SelfUser } from "../src/users";

export const authOpts = {
  rounds: 4,
  jwtSecret: process.env.JWT_SECRET || "test-secret-please-change",
};

export async function openTestDb() {
  const pool: Pool = createPool(process.env.DATABASE_URL!);
  const db = poolDb(pool);
  await migrate(db);
  return {
    db,
    async reset() {
      await db.query(
        `TRUNCATE media, call_participants, calls, message_receipts, messages,
         direct_pairs, conversation_members, conversations, contacts, users CASCADE`,
      );
    },
    async close() {
      await pool.end();
    },
  };
}

export function user(prefix: string, n = 1) {
  return {
    username: `${prefix}${n}`,
    email: `${prefix}${n}@example.com`,
    password: "password123",
    displayName: `${prefix} ${n}`,
  };
}

export async function makeUser(db: Db, prefix: string, n = 1): Promise<SelfUser & { password: string }> {
  const input = user(prefix, n);
  const created = await registerUser(db, input, authOpts);
  return { ...created.user, password: input.password };
}
