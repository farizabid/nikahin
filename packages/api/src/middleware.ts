import { and, eq, getDb, isDatabaseConfigured, weddingMembers } from "@repo/db";
import type { Context, MiddlewareHandler } from "hono";
import { getAuth } from "./auth";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export interface AppVariables {
  user: AuthenticatedUser;
  weddingId: string;
  memberRole: "owner" | "partner";
}

export type AppEnv = {
  Variables: AppVariables;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const hasCookie = Boolean(c.req.header("cookie")?.trim());
  const hasAuthHeader = Boolean(c.req.header("authorization")?.trim());

  if (!hasCookie && !hasAuthHeader) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  if (!isDatabaseConfigured()) {
    return c.json({ error: "Database belum dikonfigurasi (.env)" }, 503);
  }

  try {
    const session = await getAuth().api.getSession({
      headers: c.req.raw.headers,
    });

    if (!session?.user) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    c.set("user", {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    });

    await next();
  } catch {
    return c.json({ error: "Unauthorized" }, 401);
  }
};

export const requireWeddingMember: MiddlewareHandler<AppEnv> = async (
  c,
  next,
) => {
  const weddingId = c.req.param("weddingId");
  if (!weddingId || !isValidUuid(weddingId)) {
    return c.json({ error: "weddingId tidak valid" }, 400);
  }

  const user = c.get("user");
  const db = getDb();

  const [membership] = await db
    .select({
      weddingId: weddingMembers.weddingId,
      role: weddingMembers.role,
    })
    .from(weddingMembers)
    .where(
      and(
        eq(weddingMembers.weddingId, weddingId),
        eq(weddingMembers.userId, user.id),
      ),
    )
    .limit(1);

  if (!membership) {
    return c.json(
      { error: "Forbidden: Anda bukan anggota workspace pernikahan ini" },
      403,
    );
  }

  c.set("weddingId", membership.weddingId);
  c.set("memberRole", membership.role);

  await next();
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const GUEST_AI_MAX_REQUESTS = 20;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const guestChatBuckets = new Map<string, RateLimitBucket>();

function extractClientIp(c: Context): string {
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return c.req.header("x-real-ip")?.trim() || "unknown";
}

export function resetGuestChatRateLimit(): void {
  guestChatBuckets.clear();
}

export const guestChatRateLimit: MiddlewareHandler = async (c, next) => {
  const now = Date.now();
  const ip = extractClientIp(c);

  if (guestChatBuckets.size > 1000) {
    for (const [key, bucket] of guestChatBuckets.entries()) {
      if (bucket.resetAt <= now) {
        guestChatBuckets.delete(key);
      }
    }
  }

  const current = guestChatBuckets.get(ip);
  if (!current || current.resetAt <= now) {
    guestChatBuckets.set(ip, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    await next();
    return;
  }

  if (current.count >= GUEST_AI_MAX_REQUESTS) {
    const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    c.header("Retry-After", String(retryAfter));
    return c.json(
      { error: "Terlalu banyak permintaan. Coba lagi dalam 1 menit." },
      429,
    );
  }

  current.count += 1;
  await next();
};
