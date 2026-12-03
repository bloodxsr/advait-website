import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { users } from "@/db/schema";
import { loginSchema } from "@/lib/validators/auth";
import { setSessionCookies } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getClientIpRateLimitKey, hashRateLimitIdentifier } from "@/lib/client-ip";

const BCRYPT_ROUNDS = 12;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("login-timing-placeholder-not-a-real-account", BCRYPT_ROUNDS);

export async function POST(req: Request) {
  try {
    const ipKey = `login:${getClientIpRateLimitKey(req)}`;
    const ipLimit = await consumeRateLimit(ipKey, 20);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { email, password, role } = result.data;
    const emailKey = `login:email:${hashRateLimitIdentifier(email)}`;
    const emailLimit = await consumeRateLimit(emailKey, 10);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

    // Fetch user
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    // Uniform error message for security (prevent email enumeration)
    const invalidCredentialsError = "Invalid email or password";

    const passwordMatch = await bcrypt.compare(
      password,
      user?.passwordHash || DUMMY_PASSWORD_HASH
    );
    if (!user || !user.passwordHash || !passwordMatch) {
      return NextResponse.json({ error: invalidCredentialsError }, { status: 401 });
    }

    if (!user.emailVerifiedAt) {
      return NextResponse.json(
        {
          error: "Please verify your email before signing in.",
          code: "EMAIL_NOT_VERIFIED",
        },
        { status: 403 }
      );
    }

    // Enforce role requirement when admin login is selected
    if (role === "admin" && user.role !== "admin") {
      return NextResponse.json(
        { error: invalidCredentialsError },
        { status: 401 }
      );
    }

    // Create session token
    const response = NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        year: user.year,
        avatarUrl: user.avatarUrl,
      },
    });

    await setSessionCookies(response, {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "user" | "admin",
      tokenVersion: user.tokenVersion,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
