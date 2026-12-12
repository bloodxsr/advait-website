import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/db/schema";
import { canManageAdminAccess } from "@/lib/admin-access";
import { sendAdminPromotionCode } from "@/lib/admin-promotion-code";

const requestSchema = z.object({
  userId: z.string().uuid(),
  action: z.enum(["promote", "revoke"]).optional(),
});

export async function POST(request: Request) {
  try {
    const session = await requireRole("admin");
    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid verification code request." }, { status: 400 });
    const [actorRows, targetRows] = await Promise.all([
      db.select({ id: users.id, name: users.name, email: users.email, role: users.role, emailVerifiedAt: users.emailVerifiedAt }).from(users).where(eq(users.id, session.userId)).limit(1),
      db.select({ id: users.id, name: users.name, email: users.email, role: users.role, emailVerifiedAt: users.emailVerifiedAt }).from(users).where(eq(users.id, parsed.data.userId)).limit(1),
    ]);
    const actor = actorRows[0];
    const target = targetRows[0];
    if (!actor || !canManageAdminAccess(actor, process.env.ADMIN_OWNER_EMAIL)) {
      return NextResponse.json({ error: "Only the configured president can manage admin access." }, { status: 403 });
    }
    if (!target) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }
    if (target.id === actor.id) {
      return NextResponse.json({ error: "You cannot change your own admin access." }, { status: 409 });
    }

    const action = parsed.data.action ?? (target.role === "admin" ? "revoke" : "promote");
    if (action === "promote") {
      if (target.role !== "user" || !target.emailVerifiedAt) {
        return NextResponse.json({ error: "Choose a verified member who is not already an admin." }, { status: 409 });
      }
    } else if (target.role !== "admin") {
      return NextResponse.json({ error: "This member does not currently have admin access." }, { status: 409 });
    }

    await sendAdminPromotionCode(actor.id, actor.email, target.id, target.name, target.email, action);
    return NextResponse.json({
      sentTo: actor.email,
      action,
      actor: { name: actor.name, email: actor.email },
      target: { name: target.name, email: target.email },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error instanceof Error && error.message === "FORBIDDEN") return NextResponse.json({ error: "Admin privileges required" }, { status: 403 });
    if (error instanceof Error && error.message === "SMTP_CONFIGURATION_MISSING") return NextResponse.json({ error: "Verification codes need SMTP email configuration." }, { status: 503 });
    console.error("Admin access OTP error:", error);
    return NextResponse.json({ error: "Could not send a verification code." }, { status: 500 });
  }
}
