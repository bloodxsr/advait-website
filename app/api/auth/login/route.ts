import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { users } from "@/db/schema";
import { loginSchema } from "@/lib/validators/auth";
import { setSessionCookies } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { checkRateLimit, clearRateLimit, recordFailedAttempt } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const forwardedFor = req.headers.get("x-forwarded-for");
    const clientKey = forwardedFor?.split(",")[0]?.trim() || "unknown";
    const rateLimit = await checkRateLimit(`login:${clientKey}`);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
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

    // Fetch user
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    // Uniform error message for security (prevent email enumeration)
    const invalidCredentialsError = "Invalid email or password";

    if (!user) {
      await recordFailedAttempt(`login:${clientKey}`);
      return NextResponse.json({ error: invalidCredentialsError }, { status: 401 });
    }

    // Verify password
    if (!user.passwordHash) {
      await recordFailedAttempt(`login:${clientKey}`);
      return NextResponse.json({ error: invalidCredentialsError }, { status: 401 });
    }
    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      await recordFailedAttempt(`login:${clientKey}`);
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
      await recordFailedAttempt(`login:${clientKey}`);
      return NextResponse.json(
        { error: "Access denied: this account does not possess administrative privileges" },
        { status: 403 }
      );
    }

    await clearRateLimit(`login:${clientKey}`);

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
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
