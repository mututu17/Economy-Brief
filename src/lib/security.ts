import { timingSafeEqual } from "node:crypto";

type Buckets = Map<string, number[]>;
const g = globalThis as unknown as { __ebRate?: Buckets };
const buckets: Buckets = (g.__ebRate ??= new Map());

/** 단순 슬라이딩 윈도우 요청 제한 (메모리, 단일 프로세스용) */
export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - hits[0])) / 1000) };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { ok: true, retryAfter: 0 };
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

/** 브라우저에서 같은 출처로 보낸 요청인지 확인 (CSRF 방지) */
export function isSameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Authorization: Bearer <CRON_SECRET> 검증 */
export function hasCronSecret(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !auth.startsWith("Bearer ")) return false;
  const a = Buffer.from(auth.slice(7));
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function tooMany(retryAfter: number, message = "요청이 너무 많습니다. 잠시 후 다시 시도하세요.") {
  return Response.json({ ok: false, error: message }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
}
