import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/db/schema";
import { registerSchema } from "@/lib/validators/auth";
import { isEmailDeliveryConfigured, sendEmailVerification } from "@/lib/email-verification";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getClientIpRateLimitKey, hashRateLimitIdentifier } from "@/lib/client-ip";

const BCRYPT_ROUNDS = 12;
const REGISTRATION_MESSAGE = "If registration can be completed, check your email for next steps.";

export async function POST(req: Request) {
  try {
    const ipLimit = await consumeRateLimit(
      `register:${getClientIpRateLimitKey(req)}`,
      5
    );
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { message: REGISTRATION_MESSAGE },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const result = registerSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    if (!isEmailDeliveryConfigured()) {
      return NextResponse.json(
        { error: "Email verification is not configured. Please try again later." },
        { status: 503 }
      );
    }

    const {
      name,
      email,
      password,
      github,
      intentNote,
      department,
      year,
      section,
    } = result.data;
    const normalizedEmail = email.toLowerCase();
    const emailLimit = await consumeRateLimit(
      `register:email:${hashRateLimitIdentifier(normalizedEmail)}`,
      3
    );
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { message: REGISTRATION_MESSAGE },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing) {
      return NextResponse.json({ message: REGISTRATION_MESSAGE }, { status: 202 });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const [newUser] = await db
      .insert(users)
      .values({
        name,
        email: normalizedEmail,
        passwordHash,
        role: "user",
        memberTags: ["non-advait-member"],
        github: github || null,
        bio: intentNote || null,
        department: department || null,
        year: year || null,
        section: section || null,
      })
      .onConflictDoNothing()
      .returning({ id: users.id, email: users.email });

    if (!newUser) {
      return NextResponse.json({ message: REGISTRATION_MESSAGE }, { status: 202 });
    }

    try {
      await sendEmailVerification(newUser.id, newUser.email);
    } catch (error) {
      console.error("Registration verification email could not be sent:", error);
      return NextResponse.json(
        {
          error:
            "Your account was created, but the verification email could not be sent. Sign in to request a new link.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { message: REGISTRATION_MESSAGE },
      { status: 202 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Account creation could not be completed. Please try again." },
      { status: 500 }
    );
  }
}
