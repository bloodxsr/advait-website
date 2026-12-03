import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { canManageAdminAccess } from "@/lib/admin-access";
import { requireRole } from "@/lib/auth";
import { getClientIp } from "@/lib/client-ip";
import { ASSIGNABLE_LEADERSHIP_TAG_OPTIONS, type AssignableLeadershipTag } from "@/lib/member-tags";
import { auditLogs, divisions, users } from "@/db/schema";

const leadershipSchema = z.object({
  userId: z.string().uuid(),
  tag: z.enum(ASSIGNABLE_LEADERSHIP_TAG_OPTIONS.map((item) => item.value) as [AssignableLeadershipTag, ...AssignableLeadershipTag[]]),
  assigned: z.boolean(),
});

export async function PATCH(request: Request) {
  try {
    const session = await requireRole("admin");
    const [actor] = await db.select({ email: users.email, role: users.role, emailVerifiedAt: users.emailVerifiedAt }).from(users).where(eq(users.id, session.userId)).limit(1);
    if (!actor || !canManageAdminAccess(actor, process.env.ADMIN_OWNER_EMAIL)) {
      return NextResponse.json({ error: "Only the configured super admin can assign leadership roles." }, { status: 403 });
    }
    const parsed = leadershipSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid leadership assignment", details: parsed.error.flatten() }, { status: 400 });

    const { userId, tag, assigned } = parsed.data;
    const definition = ASSIGNABLE_LEADERSHIP_TAG_OPTIONS.find((item) => item.value === tag)!;
    const result = await db.transaction(async (tx) => {
      const [target] = await tx.select({ id: users.id, memberTags: users.memberTags, isDivisionLead: users.isDivisionLead, isLeader: users.isLeader }).from(users).where(eq(users.id, userId)).for("update").limit(1);
      if (!target) throw new Error("TARGET_NOT_FOUND");
      const tags = assigned ? [...new Set([...target.memberTags, tag])] : target.memberTags.filter((item) => item !== tag);
      let divisionId: string | null | undefined;
      if (assigned && "divisionSlug" in definition && definition.divisionSlug) {
        const [division] = await tx.select({ id: divisions.id }).from(divisions).where(eq(divisions.slug, definition.divisionSlug)).limit(1);
        divisionId = division?.id;
      }
      const [updated] = await tx.update(users).set({
        memberTags: tags,
        isDivisionLead: definition.value.startsWith("lead-") ? assigned : target.isDivisionLead,
        isLeader: target.isLeader,
        ...(divisionId ? { divisionId } : {}),
        updatedAt: new Date(),
      }).where(eq(users.id, target.id)).returning({ id: users.id, memberTags: users.memberTags, isDivisionLead: users.isDivisionLead, isLeader: users.isLeader });
      await tx.insert(auditLogs).values({ actorId: session.userId, action: `leadership.${assigned ? "assign" : "remove"}`, targetType: "user", targetId: userId, metadata: { tag }, requestIp: getClientIp(request) });
      return updated;
    });
    return NextResponse.json({ user: result });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error instanceof Error && error.message === "TARGET_NOT_FOUND") return NextResponse.json({ error: "Member not found" }, { status: 404 });
    console.error("Leadership assignment error:", error);
    return NextResponse.json({ error: "Could not update leadership assignment" }, { status: 500 });
  }
}
