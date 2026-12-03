import { db } from "@/lib/db";
import { socialPosts, users, divisions, notifications, auditLogs } from "@/db/schema";
import { eq, desc, and, ne } from "drizzle-orm";

export interface CreateSocialPostInput {
  title: string;
  caption?: string;
  type: "photo" | "gallery" | "news";
  imageUrls: string[];
  divisionId?: string;
}

export async function getSocialPosts(type?: string, divisionSlug?: string, limit = 50, offset = 0) {
  const conditions = [];

  if (type && type !== "all") {
    conditions.push(eq(socialPosts.type, type));
  }

  if (divisionSlug && divisionSlug !== "all") {
    conditions.push(eq(divisions.slug, divisionSlug));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  return await db
    .select({
      id: socialPosts.id,
      title: socialPosts.title,
      caption: socialPosts.caption,
      type: socialPosts.type,
      imageUrls: socialPosts.imageUrls,
      divisionId: socialPosts.divisionId,
      divisionName: divisions.name,
      divisionSlug: divisions.slug,
      authorName: users.name,
      authorAvatar: users.avatarUrl,
      createdAt: socialPosts.createdAt,
    })
    .from(socialPosts)
    .leftJoin(divisions, eq(socialPosts.divisionId, divisions.id))
    .leftJoin(users, eq(socialPosts.authorId, users.id))
    .where(whereClause)
    .orderBy(desc(socialPosts.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function createSocialPost(
  authorId: string,
  input: CreateSocialPostInput,
  requestIp?: string
) {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(socialPosts)
      .values({
        title: input.title,
        caption: input.caption || null,
        type: input.type,
        imageUrls: input.imageUrls,
        divisionId: input.divisionId || null,
        authorId,
      })
      .returning();

    const recipients = await tx
      .select({ id: users.id })
      .from(users)
      .where(ne(users.id, authorId));

    if (recipients.length > 0) {
      await tx
        .insert(notifications)
        .values(
          recipients.map((recipient) => ({
            userId: recipient.id,
            kind: "social",
            title: "New Social update",
            body: created.title,
            href: "/social",
            sourceType: "social-post",
            sourceId: created.id,
          }))
        )
        .onConflictDoNothing();
    }

    await tx.insert(auditLogs).values({
      actorId: authorId,
      action: "social-post.create",
      targetType: "social-post",
      targetId: created.id,
      metadata: { title: created.title, type: created.type },
      requestIp: requestIp || null,
    });

    return created;
  });
}

export async function deleteSocialPost(id: string, adminId: string, requestIp?: string) {
  return db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(socialPosts)
      .where(eq(socialPosts.id, id))
      .returning();

    if (deleted) {
      await tx.insert(auditLogs).values({
        actorId: adminId,
        action: "social-post.delete",
        targetType: "social-post",
        targetId: deleted.id,
        metadata: { title: deleted.title },
        requestIp: requestIp || null,
      });
    }

    return deleted || null;
  });
}
