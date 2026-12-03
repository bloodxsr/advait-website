import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { emailVerificationTokens, oauthAccounts, users } from "@/db/schema";

const VERIFICATION_TTL_MS = 30 * 60 * 1000;

type VerificationOptions = {
  provider?: "google" | "github" | "microsoft";
  providerAccountId?: string;
};

function getEmailTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM;

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password || !from) {
    throw new Error("SMTP_CONFIGURATION_MISSING");
  }

  return {
    from,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass: password },
    }),
  };
}

export function isEmailDeliveryConfigured(): boolean {
  const configured = Boolean(
    process.env.SMTP_HOST &&
      Number.isInteger(Number(process.env.SMTP_PORT)) &&
      Number(process.env.SMTP_PORT) > 0 &&
      Number(process.env.SMTP_PORT) <= 65535 &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASSWORD &&
      process.env.SMTP_FROM &&
      process.env.AUTH_URL
  );
  if (!configured) return false;

  try {
    const url = new URL(process.env.AUTH_URL!);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export async function sendEmailVerification(
  userId: string,
  email: string,
  options: VerificationOptions = {}
): Promise<void> {
  const authUrl = process.env.AUTH_URL;
  if (!authUrl) {
    throw new Error("AUTH_URL_MISSING");
  }
  const baseUrl = new URL(authUrl);
  if (
    (baseUrl.protocol !== "http:" && baseUrl.protocol !== "https:") ||
    baseUrl.username ||
    baseUrl.password
  ) {
    throw new Error("AUTH_URL_INVALID");
  }

  const { from, transporter } = getEmailTransport();
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");

  await db.transaction(async (tx) => {
    await tx
      .delete(emailVerificationTokens)
      .where(eq(emailVerificationTokens.userId, userId));

    await tx.insert(emailVerificationTokens).values({
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
      provider: options.provider ?? null,
      providerAccountId: options.providerAccountId ?? null,
    });
  });

  const verificationUrl = new URL("/api/auth/verify", baseUrl);
  verificationUrl.searchParams.set("token", rawToken);

  await transporter.sendMail({
    from,
    to: email,
    subject: "Verify your Advait account",
    text: `Confirm your email address for Advait: ${verificationUrl.toString()}\n\nThis link expires in 30 minutes. If you did not request this, you can ignore this email.`,
  });
}

export async function consumeEmailVerification(rawToken: string): Promise<boolean> {
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");

  return db.transaction(async (tx) => {
    const [token] = await tx
      .select()
      .from(emailVerificationTokens)
      .where(
        and(
          eq(emailVerificationTokens.tokenHash, tokenHash),
          gt(emailVerificationTokens.expiresAt, new Date()),
          isNull(emailVerificationTokens.consumedAt)
        )
      )
      .limit(1);

    if (!token) return false;

    const [consumed] = await tx
      .update(emailVerificationTokens)
      .set({ consumedAt: new Date() })
      .where(
        and(
          eq(emailVerificationTokens.id, token.id),
          isNull(emailVerificationTokens.consumedAt)
        )
      )
      .returning({ id: emailVerificationTokens.id });

    if (!consumed) return false;

    await tx
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, token.userId));

    if (token.provider && token.providerAccountId) {
      await tx
        .insert(oauthAccounts)
        .values({
          userId: token.userId,
          provider: token.provider,
          providerAccountId: token.providerAccountId,
        })
        .onConflictDoNothing();

      const [account] = await tx
        .select({ userId: oauthAccounts.userId })
        .from(oauthAccounts)
        .where(
          and(
            eq(oauthAccounts.provider, token.provider),
            eq(oauthAccounts.providerAccountId, token.providerAccountId)
          )
        )
        .limit(1);

      if (!account || account.userId !== token.userId) {
        throw new Error("OAUTH_ACCOUNT_ALREADY_LINKED");
      }
    }

    return true;
  });
}
