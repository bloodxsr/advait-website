import { db } from "@/lib/db";
import { memberTagRequests, users, notifications, auditLogs } from "@/db/schema";
import { getUserDisplayName } from "@/lib/user-display";
import {
  addApprovedMemberTag,
  DEPARTMENT_MEMBER_TAGS,
  getMemberTagLabel,
  isMemberTag,
  type MemberTag,
} from "@/lib/member-tags";
import { and, desc, eq } from "drizzle-orm";

export async function getMemberTagRequests(userId: string) {
  return db
    .select({
      id: memberTagRequests.id,
      tag: memberTagRequests.tag,
      status: memberTagRequests.status,
      createdAt: memberTagRequests.createdAt,
      reviewedAt: memberTagRequests.reviewedAt,
    })
    .from(memberTagRequests)
    .where(eq(memberTagRequests.userId, userId))
    .orderBy(desc(memberTagRequests.createdAt));
}

export async function getAdminMemberTagRequests() {
  const requests = await db
    .select({
      id: memberTagRequests.id,
      memberId: users.id,
      memberName: users.name,
      memberRole: users.role,
      memberEmail: users.email,
      tag: memberTagRequests.tag,
      status: memberTagRequests.status,
      createdAt: memberTagRequests.createdAt,
      reviewedAt: memberTagRequests.reviewedAt,
    })
    .from(memberTagRequests)
    .innerJoin(users, eq(memberTagRequests.userId, users.id))
    .orderBy(desc(memberTagRequests.createdAt))
    .limit(200);

  return requests.map((request) => ({
    ...request,
    memberName: getUserDisplayName(request.memberName, request.memberRole),
  }));
}

export async function getMemberTagRequestsForReviewer(reviewerId: string) {
  const [reviewer] = await db.select({ role: users.role, memberTags: users.memberTags }).from(users).where(eq(users.id, reviewerId)).limit(1);
  if (!reviewer) throw new Error("UNAUTHORIZED");
  if (reviewer.role === "admin") return { canReview: true, requests: await getAdminMemberTagRequests() };
  const leadTag = reviewer.memberTags.find((tag) => tag.startsWith("lead-"));
  const departmentTag = leadTag ? `division-${leadTag.slice(5)}` : null;
  if (!departmentTag || !DEPARTMENT_MEMBER_TAGS.includes(departmentTag as (typeof DEPARTMENT_MEMBER_TAGS)[number])) return { canReview: false, requests: [] };
  const requests = await getAdminMemberTagRequests();
  return { canReview: true, requests: requests.filter((request) => request.tag === departmentTag) };
}

export async function createMemberTagRequest(userId: string, tag: MemberTag) {
  return db.transaction(async (tx) => {
    const [user] = await tx
      .select({ memberTags: users.memberTags })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");

    if (!user) {
      throw new Error("USER_NOT_FOUND");
    }
    if (user.memberTags.includes(tag)) {
      throw new Error("TAG_ALREADY_ASSIGNED");
    }

    const [pendingRequest] = await tx
      .select({ id: memberTagRequests.id })
      .from(memberTagRequests)
      .where(
        and(
          eq(memberTagRequests.userId, userId),
          eq(memberTagRequests.tag, tag),
          eq(memberTagRequests.status, "pending")
        )
      )
      .limit(1);

    if (pendingRequest) {
      throw new Error("TAG_REQUEST_PENDING");
    }

    const [request] = await tx
      .insert(memberTagRequests)
      .values({ userId, tag })
      .onConflictDoNothing()
      .returning({
        id: memberTagRequests.id,
        tag: memberTagRequests.tag,
        status: memberTagRequests.status,
        createdAt: memberTagRequests.createdAt,
        reviewedAt: memberTagRequests.reviewedAt,
      });

    if (!request) {
      throw new Error("TAG_REQUEST_PENDING");
    }

    // Department requests belong to the matching department lead. Super-admins
    // remain a fallback only when no lead is currently assigned.
    if (DEPARTMENT_MEMBER_TAGS.includes(tag as (typeof DEPARTMENT_MEMBER_TAGS)[number])) {
      const leadTag = `lead-${tag.slice("division-".length)}`;
      const potentialLeads = await tx.select({ id: users.id, memberTags: users.memberTags, role: users.role, email: users.email })
        .from(users);
      const recipients = potentialLeads.filter((candidate) => candidate.memberTags.includes(leadTag));
      const fallbackAdmin = recipients.length === 0
        ? potentialLeads.find((candidate) => candidate.role === "admin" && candidate.email.trim().toLowerCase() === process.env.ADMIN_OWNER_EMAIL?.trim().toLowerCase())
        : undefined;
      const reviewerIds = fallbackAdmin ? [fallbackAdmin.id] : recipients.map((candidate) => candidate.id);

      if (reviewerIds.length > 0) {
        await tx.insert(notifications).values(reviewerIds.map((reviewerId) => ({
          userId: reviewerId,
          kind: "member-tag",
          title: "Department tag request",
          body: `A member requested the ${getMemberTagLabel(tag)} tag for your review.`,
          href: "/admin",
          sourceType: "member-tag-assignment-review",
          sourceId: request.id,
        }))).onConflictDoNothing();
      }
    }

    return request;
  });
}

export async function reviewMemberTagRequest(
  requestId: string,
  adminId: string,
  decision: "approved" | "rejected",
  requestIp?: string
) {
  return db.transaction(async (tx) => {
    const [reviewer] = await tx.select({ role: users.role, memberTags: users.memberTags }).from(users).where(eq(users.id, adminId)).limit(1);
    if (!reviewer) throw new Error("UNAUTHORIZED");
    const [requestRef] = await tx
      .select()
      .from(memberTagRequests)
      .where(eq(memberTagRequests.id, requestId))
      .limit(1);

    if (!requestRef) {
      throw new Error("TAG_REQUEST_NOT_FOUND");
    }

    const [user] = await tx
      .select({ memberTags: users.memberTags })
      .from(users)
      .where(eq(users.id, requestRef.userId))
      .for("update");

    if (!user) {
      throw new Error("TAG_REQUEST_NOT_FOUND");
    }

    const [request] = await tx
      .select()
      .from(memberTagRequests)
      .where(eq(memberTagRequests.id, requestId))
      .for("update");

    if (!request) {
      throw new Error("TAG_REQUEST_NOT_FOUND");
    }
    if (!isMemberTag(request.tag)) {
      throw new Error("INVALID_MEMBER_TAG");
    }
    if (reviewer.role !== "admin") {
      const leadTag = reviewer.memberTags.find((tag) => tag.startsWith("lead-"));
      if (!leadTag || request.tag !== `division-${leadTag.slice(5)}`) throw new Error("FORBIDDEN");
    }
    if (request.status !== "pending") {
      throw new Error("TAG_REQUEST_ALREADY_REVIEWED");
    }
    if (
      decision === "approved" &&
      (request.tag === "advait-member" || request.tag === "non-advait-member")
    ) {
      throw new Error("MEMBERSHIP_TAG_RETIRED");
    }

    if (decision === "approved") {
      const memberTags = addApprovedMemberTag(user.memberTags, request.tag);

      await tx
        .update(users)
        .set({ memberTags, updatedAt: new Date() })
        .where(eq(users.id, request.userId));
    }

    const [reviewedRequest] = await tx
      .update(memberTagRequests)
      .set({
        status: decision,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      })
      .where(eq(memberTagRequests.id, request.id))
      .returning({
        id: memberTagRequests.id,
        tag: memberTagRequests.tag,
        status: memberTagRequests.status,
        createdAt: memberTagRequests.createdAt,
        reviewedAt: memberTagRequests.reviewedAt,
      });

    await tx
      .insert(notifications)
      .values({
        userId: request.userId,
        kind: "member-tag",
        title: `Tag request ${decision}`,
        body: `Your request for "${getMemberTagLabel(request.tag)}" was ${decision}.`,
        href: "/dashboard/edit",
        sourceType: "member-tag-review",
        sourceId: request.id,
      })
      .onConflictDoNothing();

    await tx.insert(auditLogs).values({
      actorId: adminId,
      action: `member-tag.review.${decision}`,
      targetType: "member-tag-request",
      targetId: request.id,
      metadata: { userId: request.userId, tag: request.tag },
      requestIp: requestIp || null,
    });

    return reviewedRequest;
  });
}
