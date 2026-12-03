import { db } from "@/lib/db";
import { users, divisions, pointsEntries } from "@/db/schema";
import { sql, eq, desc, and } from "drizzle-orm";
import { getUserDisplayName } from "@/lib/user-display";

export async function getMembersByDivision(
  divisionSlug?: string,
  includeEmail = false
) {
  const conditions = [];

  if (divisionSlug && divisionSlug !== "all") {
    conditions.push(eq(divisions.slug, divisionSlug));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const selection = {
      id: users.id,
      name: users.name,
      role: users.role,
      headline: users.headline,
      year: users.year,
      section: users.section,
      department: users.department,
      bio: users.bio,
      avatarUrl: users.avatarUrl,
      techStack: users.techStack,
      memberTags: users.memberTags,
      github: users.github,
      linkedin: users.linkedin,
      portfolio: users.portfolio,
      divisionName: divisions.name,
      divisionSlug: divisions.slug,
      isDivisionLead: users.isDivisionLead,
      isLeader: users.isLeader,
      totalPoints: sql<number>`coalesce(sum(${pointsEntries.points}), 0)::int`,
      ...(includeEmail ? { email: users.email } : {}),
    };

  const result = await db
    .select(selection)
    .from(users)
    .leftJoin(divisions, eq(users.divisionId, divisions.id))
    .leftJoin(pointsEntries, eq(users.id, pointsEntries.userId))
    .where(whereClause)
    .groupBy(users.id, divisions.name, divisions.slug)
    .orderBy(desc(users.isLeader), desc(users.isDivisionLead), users.name);

  return result.map((member) => ({
    ...member,
    name: getUserDisplayName(member.name, member.role),
  }));
}

export async function getMemberById(memberId: string) {
  const [member] = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      headline: users.headline,
      year: users.year,
      section: users.section,
      department: users.department,
      bio: users.bio,
      avatarUrl: users.avatarUrl,
      coverImageUrl: users.coverImageUrl,
      techStack: users.techStack,
      memberTags: users.memberTags,
      github: users.github,
      linkedin: users.linkedin,
      portfolio: users.portfolio,
      divisionName: divisions.name,
      divisionSlug: divisions.slug,
      isDivisionLead: users.isDivisionLead,
      isLeader: users.isLeader,
      totalPoints: sql<number>`coalesce(sum(${pointsEntries.points}), 0)::int`,
    })
    .from(users)
    .leftJoin(divisions, eq(users.divisionId, divisions.id))
    .leftJoin(pointsEntries, eq(users.id, pointsEntries.userId))
    .where(eq(users.id, memberId))
    .groupBy(users.id, divisions.name, divisions.slug)
    .limit(1);

  return member
    ? { ...member, name: getUserDisplayName(member.name, member.role) }
    : null;
}
