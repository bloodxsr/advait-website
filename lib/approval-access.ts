import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { divisions, posts, projects, resources, users } from "@/db/schema";

type ApprovalType = "projects" | "posts" | "resources";

export function hasDivisionReviewAccess(
  reviewer: { role: string; memberTags: string[] },
  divisionSlug: string | null
): boolean {
  if (reviewer.role === "admin") return true;
  return Boolean(
    divisionSlug &&
    reviewer.memberTags.includes(`lead-${divisionSlug.toLowerCase()}`)
  );
}

export async function getIndependentPublishingAccess(userId: string) {
  const [user] = await db
    .select({ role: users.role, memberTags: users.memberTags, divisionId: users.divisionId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) return { canPublish: false, divisionId: null };
  if (user.role === "admin") return { canPublish: true, divisionId: null };
  return {
    canPublish: Boolean(user.divisionId && user.memberTags.some((tag) => tag.startsWith("lead-"))),
    divisionId: user.divisionId,
  };
}

export async function canReviewApproval(userId: string, type: ApprovalType, itemId: string) {
  const [reviewer] = await db
    .select({ role: users.role, memberTags: users.memberTags })
    .from(users).where(eq(users.id, userId)).limit(1);
  if (!reviewer) return false;

  // Admin privileges outrank every division or member tag.
  if (reviewer.role === "admin") return true;

  let divisionSlug: string | null = null;
  if (type === "projects") {
    const [item] = await db.select({ divisionSlug: divisions.slug }).from(projects).leftJoin(divisions, eq(projects.divisionId, divisions.id)).where(eq(projects.id, itemId)).limit(1);
    divisionSlug = item?.divisionSlug ?? null;
  } else if (type === "posts") {
    const [item] = await db.select({ divisionSlug: divisions.slug }).from(posts).leftJoin(users, eq(posts.authorId, users.id)).leftJoin(divisions, eq(users.divisionId, divisions.id)).where(eq(posts.id, itemId)).limit(1);
    divisionSlug = item?.divisionSlug ?? null;
  } else {
    const [item] = await db.select({ divisionSlug: divisions.slug }).from(resources).leftJoin(users, eq(resources.submittedBy, users.id)).leftJoin(divisions, eq(users.divisionId, divisions.id)).where(eq(resources.id, itemId)).limit(1);
    divisionSlug = item?.divisionSlug ?? null;
  }

  return hasDivisionReviewAccess(reviewer, divisionSlug);
}
