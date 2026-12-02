import "dotenv/config";
import http from "http";
import { createApp, ensureUploadDir } from "./app";
import { closeOrphanCalls } from "./call-hub";
import { loadConfig } from "./config";
import { createPool, migrate, poolDb } from "./db";
import { Realtime } from "./realtime";

async function main() {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  const db = poolDb(pool);
  await migrate(db);
  await closeOrphanCalls(db);
  ensureUploadDir(config.uploadDir);
  const realtime = new Realtime(db, config);
  const app = createApp(db, config, realtime);
  const server = http.createServer(app);
  realtime.attach(server);
  server.listen(config.port, "0.0.0.0", () => {
    console.log(`nSedo API listening on 0.0.0.0:${config.port}`);
  });
  const shutdown = () => {
    server.close(() => {
      void pool.end().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
