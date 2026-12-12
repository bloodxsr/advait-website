import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { adminRoleAudit, users } from "@/db/schema";
import { canManageAdminAccess, getAdminRoleChangeError, normalizeAdminOwnerEmail } from "@/lib/admin-access";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { getClientIp } from "@/lib/client-ip";
import { auditLogs } from "@/db/schema";
import { consumeAdminPromotionCode } from "@/lib/admin-promotion-code";

const roleChangeSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["user", "admin"]),
  confirmationCode: z.string().regex(/^\d{6}$/).optional(),
});

async function getAccessContext() {
  const session = await requireRole("admin");
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) {
    throw new Error("FORBIDDEN");
  }

  return {
    user,
    ownerConfigured: Boolean(normalizeAdminOwnerEmail(process.env.ADMIN_OWNER_EMAIL)),
    canManage: canManageAdminAccess(user, process.env.ADMIN_OWNER_EMAIL),
  };
}

function accessErrorResponse(error: unknown, operation: string) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (message === "FORBIDDEN") {
    return NextResponse.json({ error: "Admin privileges required" }, { status: 403 });
  }
  if (message === "OWNER_NOT_CONFIGURED") {
    return NextResponse.json(
      { error: "Admin access management is not configured. Set ADMIN_OWNER_EMAIL to a verified admin account." },
      { status: 503 }
    );
  }
  if (message === "TARGET_NOT_FOUND") {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }
  if (message === "TARGET_EMAIL_UNVERIFIED") {
    return NextResponse.json(
      { error: "This member must verify their email before receiving admin access." },
      { status: 409 }
    );
  }
  if (message === "INVALID_ROLE_CHANGE") {
    return NextResponse.json({ error: "This admin role change is not allowed." }, { status: 409 });
  }
  if (message === "PROMOTION_CODE_REQUIRED" || message === "PROMOTION_CODE_INVALID") {
    return NextResponse.json({ error: "Enter a valid, unexpired 6-digit verification code from your email." }, { status: 403 });
  }

  console.error(`${operation} error:`, error);
  return NextResponse.json({ error: "Failed to manage admin access" }, { status: 500 });
}

export async function GET() {
  try {
    const context = await getAccessContext();
    const auditEvents = context.canManage
      ? await db
          .select({
            id: adminRoleAudit.id,
            actorEmail: adminRoleAudit.actorEmail,
            targetEmail: adminRoleAudit.targetEmail,
            previousRole: adminRoleAudit.previousRole,
            newRole: adminRoleAudit.newRole,
            createdAt: adminRoleAudit.createdAt,
          })
          .from(adminRoleAudit)
          .orderBy(desc(adminRoleAudit.createdAt))
          .limit(20)
      : [];

    return NextResponse.json({
      currentUserId: context.user.id,
      currentUserName: context.user.name,
      currentUserEmail: context.user.email,
      ownerConfigured: context.ownerConfigured,
      canManageAdminAccess: context.canManage,
      auditEvents,
    });
  } catch (error) {
    return accessErrorResponse(error, "Admin access lookup");
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await getAccessContext();
    if (!context.ownerConfigured) {
      throw new Error("OWNER_NOT_CONFIGURED");
    }
    if (!context.canManage) {
      throw new Error("FORBIDDEN");
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsed = roleChangeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { userId, role } = parsed.data;
    const ownerEmail = normalizeAdminOwnerEmail(process.env.ADMIN_OWNER_EMAIL);
    if (!ownerEmail) {
      throw new Error("OWNER_NOT_CONFIGURED");
    }

    if (!parsed.data.confirmationCode) throw new Error("PROMOTION_CODE_REQUIRED");
    const validCode = await consumeAdminPromotionCode(context.user.id, userId, parsed.data.confirmationCode);
    if (!validCode) throw new Error("PROMOTION_CODE_INVALID");

    const result = await db.transaction(async (tx) => {
      const [actor] = await tx
        .select({
          id: users.id,
          email: users.email,
          role: users.role,
          emailVerifiedAt: users.emailVerifiedAt,
        })
        .from(users)
        .where(eq(users.id, context.user.id))
        .for("update")
        .limit(1);

      if (!actor || !canManageAdminAccess(actor, ownerEmail)) {
        throw new Error("FORBIDDEN");
      }

      const [target] = await tx
        .select({
          id: users.id,
          email: users.email,
          role: users.role,
          emailVerifiedAt: users.emailVerifiedAt,
        })
        .from(users)
        .where(eq(users.id, userId))
        .for("update")
        .limit(1);

      if (!target) {
        throw new Error("TARGET_NOT_FOUND");
      }

      const roleChangeError = getAdminRoleChangeError(
        actor.id,
        target.id,
        target.role,
        role,
        target.emailVerifiedAt !== null
      );
      if (roleChangeError === "TARGET_EMAIL_UNVERIFIED") {
        throw new Error(roleChangeError);
      }
      if (roleChangeError) {
        throw new Error("INVALID_ROLE_CHANGE");
      }

      await tx
        .update(users)
        .set({
          role,
          tokenVersion: sql`${users.tokenVersion} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(users.id, target.id));

      const [auditEvent] = await tx
        .insert(adminRoleAudit)
        .values({
          actorId: actor.id,
          targetId: target.id,
          actorEmail: actor.email,
          targetEmail: target.email,
          previousRole: target.role,
          newRole: role,
        })
        .returning({
          id: adminRoleAudit.id,
          actorEmail: adminRoleAudit.actorEmail,
          targetEmail: adminRoleAudit.targetEmail,
          previousRole: adminRoleAudit.previousRole,
          newRole: adminRoleAudit.newRole,
          createdAt: adminRoleAudit.createdAt,
        });

      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: `admin-role.change.${role}`,
        targetType: "user",
        targetId: target.id,
        metadata: { previousRole: target.role, newRole: role },
        requestIp: getClientIp(request),
      });

      return { user: { id: target.id, role }, auditEvent };
    });

    return NextResponse.json(result);
  } catch (error) {
    return accessErrorResponse(error, "Admin access update");
  }
}
