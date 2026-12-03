import { createHash } from "node:crypto";

export function getClientIp(request: Request): string {
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function getClientIpRateLimitKey(request: Request): string {
  const hash = createHash("sha256").update(getClientIp(request)).digest("hex");
  return `ip:${hash}`;
}

export function hashRateLimitIdentifier(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
