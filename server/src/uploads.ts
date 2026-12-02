import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { AppConfig } from "./config";
import type { Db } from "./db";
import { badRequest, HttpError } from "./errors";

const BLOCKED = new Set([
  "exe",
  "bat",
  "cmd",
  "com",
  "msi",
  "dll",
  "sh",
  "apk",
  "js",
  "mjs",
  "html",
  "htm",
  "svg",
]);

export type StoredMedia = {
  id: string;
  url: string;
  name: string;
  mime: string;
  size: number;
};

function safeName(name: string) {
  const base = path.basename(name || "file").replace(/[^\w.\- ()\u0980-\u09FF]+/g, "_");
  return base.slice(0, 120) || "file";
}

function extension(name: string) {
  const match = /\.([a-z0-9]{1,8})$/i.exec(name);
  return match ? match[1].toLowerCase() : "";
}

export function assertAllowedFile(name: string, mime: string, size: number, max: number) {
  if (!size) throw badRequest("That file is empty.", "bad_file");
  if (size > max) throw new HttpError(413, "That file is too large.", "file_too_large");
  const ext = extension(name);
  if (BLOCKED.has(ext) || mime === "image/svg+xml" || mime === "text/html") {
    throw badRequest("That file type is not allowed.", "bad_file");
  }
}

function s3Client(config: AppConfig) {
  return new S3Client({
    region: config.s3.region || "auto",
    endpoint: config.s3.endpoint || undefined,
    credentials: {
      accessKeyId: config.s3.accessKey,
      secretAccessKey: config.s3.secretKey,
    },
    forcePathStyle: true,
  });
}

export async function storeMedia(
  db: Db,
  config: AppConfig,
  ownerId: string,
  file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
  publicBase: string,
): Promise<StoredMedia> {
  const name = safeName(file.originalname);
  const mime = file.mimetype || "application/octet-stream";
  assertAllowedFile(name, mime, file.size, config.maxUploadBytes);
  const id = randomUUID();
  const ext = extension(name);
  const key = ext ? `${id}.${ext}` : id;
  if (config.s3.bucket) {
    if (!config.s3.accessKey || !config.s3.secretKey) {
      throw new HttpError(500, "Object storage is not fully configured.", "storage");
    }
    const client = s3Client(config);
    await client.send(
      new PutObjectCommand({
        Bucket: config.s3.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: mime,
        ContentLength: file.size,
      }),
    );
    await db.query(
      `INSERT INTO media (id, owner_id, storage, path, mime, name, size) VALUES ($1, $2, 's3', $3, $4, $5, $6)`,
      [id, ownerId, key, mime, name, file.size],
    );
    const url = config.s3.publicUrl ? `${config.s3.publicUrl}/${key}` : `${publicBase}/api/media/${id}`;
    return { id, url, name, mime, size: file.size };
  }
  const dir = path.resolve(config.uploadDir);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, key), file.buffer);
  await db.query(
    `INSERT INTO media (id, owner_id, storage, path, mime, name, size) VALUES ($1, $2, 'local', $3, $4, $5, $6)`,
    [id, ownerId, key, mime, name, file.size],
  );
  return { id, url: `${publicBase}/api/media/${id}`, name, mime, size: file.size };
}

export async function openMedia(db: Db, config: AppConfig, id: string) {
  const result = await db.query<{
    storage: "local" | "s3";
    path: string;
    mime: string;
    name: string;
  }>("SELECT storage, path, mime, name FROM media WHERE id = $1", [id]);
  const row = result.rows[0];
  if (!row) throw new HttpError(404, "File not found.", "not_found");
  if (row.storage === "local") {
    const full = path.resolve(config.uploadDir, row.path);
    if (!full.startsWith(path.resolve(config.uploadDir))) throw new HttpError(404, "File not found.", "not_found");
    if (!fs.existsSync(full)) throw new HttpError(404, "File not found.", "not_found");
    return { ...row, stream: fs.createReadStream(full), redirect: null as string | null };
  }
  if (config.s3.publicUrl) {
    return { ...row, stream: null, redirect: `${config.s3.publicUrl}/${row.path}` };
  }
  const client = s3Client(config);
  const object = await client.send(new GetObjectCommand({ Bucket: config.s3.bucket, Key: row.path }));
  return { ...row, stream: object.Body ?? null, redirect: null };
}
