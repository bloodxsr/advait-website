import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { emailVerificationTokens, users } from "@/db/schema";
import { isEmailDeliveryConfigured, sendEmailVerification } from "@/lib/email-verification";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("email" in body) ||
      typeof body.email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)
    ) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    if (!isEmailDeliveryConfigured()) {
      return NextResponse.json(
        { error: "Email verification is not configured. Please try again later." },
        { status: 503 }
      );
    }

    const email = body.email.toLowerCase();
    const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const emailKey = createHash("sha256").update(email).digest("hex");
    const limits = await Promise.all([
      checkRateLimit(`resend-verification:ip:${clientIp}`),
      checkRateLimit(`resend-verification:email:${emailKey}`),
    ]);
    const exceeded = limits.find((limit) => !limit.allowed);
    if (exceeded) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(exceeded.retryAfterSeconds) } }
      );
    }

    const [user] = await db
      .select({ id: users.id, email: users.email, emailVerifiedAt: users.emailVerifiedAt })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (user && !user.emailVerifiedAt) {
      const [previousToken] = await db
        .select({
          provider: emailVerificationTokens.provider,
          providerAccountId: emailVerificationTokens.providerAccountId,
        })
        .from(emailVerificationTokens)
        .where(
          and(
            eq(emailVerificationTokens.userId, user.id),
            isNull(emailVerificationTokens.consumedAt)
          )
        )
        .orderBy(desc(emailVerificationTokens.createdAt))
        .limit(1);

      await sendEmailVerification(user.id, user.email, {
        provider:
          previousToken?.provider === "google" ||
          previousToken?.provider === "github" ||
          previousToken?.provider === "microsoft"
            ? previousToken.provider
            : undefined,
        providerAccountId: previousToken?.providerAccountId ?? undefined,
      });
    }

    return NextResponse.json({
      message: "If the account needs verification, a new link has been sent.",
    });
  } catch (error) {
    console.error("Resend verification error:", error);
    return NextResponse.json(
      { error: "Verification email could not be sent. Please try again later." },
      { status: 500 }
    );
  }
}
