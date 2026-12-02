export type AppConfig = {
  databaseUrl: string;
  jwtSecret: string;
  port: number;
  nodeEnv: string;
  corsOrigins: string[];
  publicBaseUrl: string;
  bcryptRounds: number;
  uploadDir: string;
  maxUploadBytes: number;
  s3: {
    endpoint: string;
    region: string;
    bucket: string;
    accessKey: string;
    secretKey: string;
    publicUrl: string;
  };
  stunUrls: string[];
  turnUrl: string;
  turnUsername: string;
  turnCredential: string;
};

function list(value: string | undefined, fallback: string[]): string[] {
  if (!value || !value.trim()) return fallback;
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const databaseUrl = env.DATABASE_URL?.trim() ?? "";
  const jwtSecret = env.JWT_SECRET?.trim() ?? "";
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  if (!jwtSecret || jwtSecret.length < 16) {
    throw new Error("JWT_SECRET must be at least 16 characters");
  }
  const rounds = Number(env.BCRYPT_ROUNDS ?? 12);
  return {
    databaseUrl,
    jwtSecret,
    port: Number(env.PORT ?? 4000),
    nodeEnv: env.NODE_ENV?.trim() || "development",
    corsOrigins: list(env.CORS_ORIGINS, [...APP_ORIGINS]),
    publicBaseUrl: (env.PUBLIC_BASE_URL ?? "").replace(/\/$/, ""),
    bcryptRounds: Number.isFinite(rounds) && rounds >= 4 ? rounds : 12,
    uploadDir: env.UPLOAD_DIR?.trim() || "uploads",
    maxUploadBytes: Number(env.MAX_UPLOAD_BYTES ?? 10 * 1024 * 1024),
    s3: {
      endpoint: env.S3_ENDPOINT?.trim() ?? "",
      region: env.S3_REGION?.trim() || "auto",
      bucket: env.S3_BUCKET?.trim() ?? "",
      accessKey: env.S3_ACCESS_KEY?.trim() ?? "",
      secretKey: env.S3_SECRET_KEY?.trim() ?? "",
      publicUrl: (env.S3_PUBLIC_URL ?? "").replace(/\/$/, ""),
    },
    stunUrls: list(env.STUN_URLS, ["stun:stun.l.google.com:19302"]),
    turnUrl: env.TURN_URL?.trim() ?? "",
    turnUsername: env.TURN_USERNAME?.trim() ?? "",
    turnCredential: env.TURN_CREDENTIAL?.trim() ?? "",
  };
}

export function iceServers(config: AppConfig) {
  const servers: { urls: string | string[]; username?: string; credential?: string }[] = [];
  if (config.stunUrls.length) servers.push({ urls: config.stunUrls });
  if (config.turnUrl) {
    servers.push({
      urls: config.turnUrl,
      username: config.turnUsername || undefined,
      credential: config.turnCredential || undefined,
    });
  }
  return servers;
}

/** Origins the Android WebView actually uses. Public websites are not included. */
export const APP_ORIGINS = ["https://localhost", "http://localhost", "capacitor://localhost", "ionic://localhost"];

export function originAllowed(origin: string | undefined, allowed: string[], nodeEnv = "development") {
  if (!origin) return true;
  if (APP_ORIGINS.includes(origin)) return true;
  const production = nodeEnv === "production";
  if (!production && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  if (!production && (allowed.includes("*") || allowed.includes(origin))) return true;
  return false;
}
