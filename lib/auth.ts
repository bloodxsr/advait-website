import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const authSecret = process.env.AUTH_SECRET;

if (!authSecret || new TextEncoder().encode(authSecret).length < 32) {
  throw new Error("AUTH_SECRET must contain at least 32 bytes of random data");
}

const SECRET_KEY = new TextEncoder().encode(authSecret);
const SESSION_ISSUER = "advait-collective";
const SESSION_AUDIENCE = "advait-web";

export const COOKIE_NAME = "advait_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: "user" | "admin";
  tokenVersion: number;
}

type SessionIdentity = Omit<SessionPayload, "tokenVersion"> & { tokenVersion?: number };

const sessionPayloadSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(["user", "admin"]),
  tokenVersion: z.number().int().nonnegative().default(0),
});

/**
 * Creates an encrypted JWT session token valid for 7 days
 */
export async function createSessionToken(payload: SessionIdentity): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SECRET_KEY);
}

export async function setSessionCookies(
  response: NextResponse,
  user: SessionIdentity
): Promise<void> {
  const token = await createSessionToken(user);
  const options = {
    path: "/",
    maxAge: SESSION_MAX_AGE,
    sameSite: "lax" as const,
  };

  response.cookies.set(COOKIE_NAME, token, {
    ...options,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  response.cookies.set("advait_name", encodeURIComponent(user.name), options);
  response.cookies.set("advait_session_active", "true", options);
  response.cookies.set("advait_role", user.role, options);
}

/**
 * Verifies a JWT session token and returns payload or null
 */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY, {
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
    });
    const result = sessionPayloadSchema.safeParse(payload);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/**
 * Retrieves the current session from request cookies (Server Components / Route Handlers)
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifySessionToken(token);
}

/**
 * Enforces authenticated user; returns session or throws 401
 */
export async function requireUser(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }

  const [user] = await db
    .select({
      email: users.email,
      name: users.name,
      role: users.role,
      tokenVersion: users.tokenVersion,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (
    !user ||
    user.tokenVersion !== session.tokenVersion ||
    (user.role !== "user" && user.role !== "admin")
  ) {
    throw new Error("UNAUTHORIZED");
  }

  return {
    ...session,
    email: user.email,
    name: user.name,
    role: user.role,
    tokenVersion: user.tokenVersion,
  };
}

/**
 * Enforces specific role (e.g. 'admin'); returns session or throws 403
 */
export async function requireRole(role: "user" | "admin"): Promise<SessionPayload> {
  const session = await requireUser();
  if (role !== session.role) {
    throw new Error("FORBIDDEN");
  }

  return session;
}
