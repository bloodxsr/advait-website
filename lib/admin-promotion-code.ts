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

export async function sendAdminPromotionCode(actorId: string, actorEmail: string, targetId: string, targetName: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.transaction(async (tx) => {
    await tx.delete(adminPromotionCodes).where(and(eq(adminPromotionCodes.actorId, actorId), eq(adminPromotionCodes.targetId, targetId)));
    await tx.insert(adminPromotionCodes).values({ actorId, targetId, codeHash: hashCode(code), expiresAt: new Date(Date.now() + CODE_TTL_MS) });
  });
  const { from, transporter } = getMailTransport();
  await transporter.sendMail({
    from,
    to: actorEmail,
    subject: "Confirm Advait admin promotion",
    text: `Use this code to promote ${targetName} to an Advait administrator: ${code}\n\nIt expires in 10 minutes. Do not share this code.`,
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
