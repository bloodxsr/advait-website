import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { divisions, posts, projects, resources, users } from "@/db/schema";
import { canManageAdminAccess } from "@/lib/admin-access";

type ApprovalType = "projects" | "posts" | "resources";

export async function canReviewApproval(userId: string, type: ApprovalType, itemId: string) {
  const [reviewer] = await db
    .select({ email: users.email, role: users.role, emailVerifiedAt: users.emailVerifiedAt, memberTags: users.memberTags })
    .from(users).where(eq(users.id, userId)).limit(1);
  if (!reviewer) return false;

  // The configured president has the final override; ordinary admins do not.
  if (canManageAdminAccess(reviewer, process.env.ADMIN_OWNER_EMAIL)) return true;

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

  return Boolean(divisionSlug && reviewer.memberTags.includes(`lead-${divisionSlug.toLowerCase()}`));
}
