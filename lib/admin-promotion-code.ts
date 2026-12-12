import { createHash, randomInt } from "node:crypto";
import nodemailer from "nodemailer";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { adminPromotionCodes } from "@/db/schema";

const CODE_TTL_MS = 10 * 60 * 1000;

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function getMailTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM;
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password || !from) {
    throw new Error("SMTP_CONFIGURATION_MISSING");
  }
  return { from, transporter: nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass: password } }) };
}

export type AdminAccessOtpAction = "promote" | "revoke";

export async function sendAdminPromotionCode(
  actorId: string,
  actorEmail: string,
  targetId: string,
  targetName: string,
  targetEmail?: string,
  action: AdminAccessOtpAction = "promote"
) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.transaction(async (tx) => {
    await tx.delete(adminPromotionCodes).where(and(eq(adminPromotionCodes.actorId, actorId), eq(adminPromotionCodes.targetId, targetId)));
    await tx.insert(adminPromotionCodes).values({ actorId, targetId, codeHash: hashCode(code), expiresAt: new Date(Date.now() + CODE_TTL_MS) });
  });
  const { from, transporter } = getMailTransport();
  const targetLabel = targetEmail ? `${targetName} (${targetEmail})` : targetName;
  const actionLabel = action === "revoke"
    ? `Revoke Advait administrator access from ${targetLabel}`
    : `Promote ${targetLabel} to an Advait administrator`;
  await transporter.sendMail({
    from,
    to: actorEmail,
    subject: action === "revoke" ? "Confirm Advait admin revocation" : "Confirm Advait admin promotion",
    text: `Invoked by: ${actorEmail}\nAction: ${actionLabel}\n\nVerification OTP: ${code}\n\nIt expires in 10 minutes. Do not share this code.`,
  });
}

export async function consumeAdminPromotionCode(actorId: string, targetId: string, code: string) {
  const codeHash = hashCode(code);
  return db.transaction(async (tx) => {
    const [record] = await tx.select().from(adminPromotionCodes).where(and(
      eq(adminPromotionCodes.actorId, actorId),
      eq(adminPromotionCodes.targetId, targetId),
      eq(adminPromotionCodes.codeHash, codeHash),
      gt(adminPromotionCodes.expiresAt, new Date()),
      isNull(adminPromotionCodes.consumedAt),
    )).for("update").limit(1);
    if (!record) return false;
    const [consumed] = await tx.update(adminPromotionCodes).set({ consumedAt: new Date() }).where(and(eq(adminPromotionCodes.id, record.id), isNull(adminPromotionCodes.consumedAt))).returning({ id: adminPromotionCodes.id });
    return Boolean(consumed);
  });
}
