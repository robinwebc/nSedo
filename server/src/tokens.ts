import jwt from "jsonwebtoken";

export type TokenPayload = { sub: string; username: string };

export function signToken(payload: TokenPayload, secret: string) {
  return jwt.sign(payload, secret, { expiresIn: "15d" });
}

export function readToken(token: string, secret: string): TokenPayload {
  const decoded = jwt.verify(token, secret);
  if (typeof decoded === "string" || !decoded.sub || !decoded.username) {
    throw new Error("bad token");
  }
  return { sub: decoded.sub, username: String(decoded.username) };
}
