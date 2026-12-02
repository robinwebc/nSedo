import fs from "fs";
import path from "path";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

export type Db = {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; rowCount: number | null }>;
  transaction<T>(fn: (db: Db) => Promise<T>): Promise<T>;
};

export function createPool(databaseUrl: string) {
  return new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 15_000,
  });
}

function clientDb(client: PoolClient): Db {
  return {
    query: (sql, params) => client.query(sql, params as never[]),
    transaction: (fn) => fn(clientDb(client)),
  };
}

export function poolDb(pool: Pool): Db {
  return {
    query: (sql, params) => pool.query(sql, params as never[]),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(clientDb(client));
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

export async function migrate(db: Db, migrationsDir = path.join(__dirname, "..", "migrations")) {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const existing = await db.query("SELECT 1 FROM schema_migrations WHERE id = $1", [file]);
    if (existing.rows.length) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    await db.transaction(async (tx) => {
      await tx.query(sql);
      await tx.query("INSERT INTO schema_migrations (id) VALUES ($1)", [file]);
    });
  }
}
