import { db } from "@/lib/db";
import { posts, users, subtopics, pointsEntries, notifications, auditLogs } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import type { z } from "zod";
import type { createPostSchema } from "@/lib/validators/posts";

export async function getPosts(
  subtopicSlug?: string,
  status = "approved",
  limit = 50,
  includePrivate = false
) {
  const conditions = [];

  // Public users only see approved posts
  if (status && status !== "all") {
    conditions.push(eq(posts.status, status));
  }

  if (subtopicSlug && subtopicSlug !== "all") {
    conditions.push(eq(subtopics.slug, subtopicSlug));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const selection = {
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      excerpt: posts.excerpt,
      bodyMd: posts.bodyMd,
      coverImageUrl: posts.coverImageUrl,
      readTime: posts.readTime,
      status: posts.status,
      createdAt: posts.createdAt,
      subtopicId: subtopics.id,
      subtopicName: subtopics.name,
      subtopicSlug: subtopics.slug,
      authorId: users.id,
      authorName: users.name,
      authorAvatar: users.avatarUrl,
      authorRole: users.headline,
      ...(includePrivate
        ? { reviewNote: posts.reviewNote, authorEmail: users.email }
        : {}),
    };

  return await db
    .select(selection)
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(subtopics, eq(posts.subtopicId, subtopics.id))
    .where(whereClause)
    .orderBy(desc(posts.createdAt))
    .limit(limit);
}

export async function getPostBySlug(slug: string) {
  const [post] = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      excerpt: posts.excerpt,
      bodyMd: posts.bodyMd,
      coverImageUrl: posts.coverImageUrl,
      readTime: posts.readTime,
      status: posts.status,
      createdAt: posts.createdAt,
      subtopicName: subtopics.name,
      subtopicSlug: subtopics.slug,
      authorId: users.id,
      authorName: users.name,
      authorAvatar: users.avatarUrl,
      authorHeadline: users.headline,
    })
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(subtopics, eq(posts.subtopicId, subtopics.id))
    .where(and(eq(posts.slug, slug), eq(posts.status, "approved")))
    .limit(1);

  return post || null;
}

export async function getPendingPosts() {
  return await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      excerpt: posts.excerpt,
      bodyMd: posts.bodyMd,
      coverImageUrl: posts.coverImageUrl,
      readTime: posts.readTime,
      status: posts.status,
      createdAt: posts.createdAt,
      subtopicId: subtopics.id,
      subtopicName: subtopics.name,
      subtopicSlug: subtopics.slug,
      authorId: users.id,
      authorName: users.name,
      authorEmail: users.email,
    })
    .from(posts)
    .leftJoin(users, eq(posts.authorId, users.id))
    .leftJoin(subtopics, eq(posts.subtopicId, subtopics.id))
    .where(eq(posts.status, "pending"))
    .orderBy(desc(posts.createdAt));
}

export async function createPost(
  authorId: string,
  input: z.infer<typeof createPostSchema>,
  isAdmin = false
) {
  const status = isAdmin ? "approved" : "pending";

  // Generate unique slug
  const baseSlug = input.title
    .toLowerCase()
    .replace(/[^\w ]+/g, "")
    .replace(/ +/g, "-")
    .slice(0, 60);
  const slug = `${baseSlug}-${Date.now().toString(36)}`;

  return await db.transaction(async (tx) => {
    const [newPost] = await tx
      .insert(posts)
      .values({
        slug,
        title: input.title,
        excerpt: input.excerpt || null,
        bodyMd: input.bodyMd,
        coverImageUrl: input.coverImageUrl || null,
        subtopicId: input.subtopicId || null,
        authorId,
        readTime: input.readTime || "5 min read",
        status,
      })
      .returning();

    // If published by admin, award 25 points immediately
    if (status === "approved") {
      await tx.insert(pointsEntries).values({
        userId: authorId,
        points: 25,
        reason: `Published Hall of Flames dispatch: "${input.title}"`,
        sourceType: "post",
        sourceId: newPost.id,
      });
    } else {
      await tx.insert(notifications).values({
        userId: authorId,
        kind: "submission",
        title: "Blog submitted",
        body: `Your blog submission "${newPost.title}" is awaiting review.`,
        href: "/publish",
        sourceType: "post-submission",
        sourceId: newPost.id,
      }).onConflictDoNothing();
    }

    return newPost;
  });
}

export async function reviewPost(
  adminId: string,
  postId: string,
  input: { decision: "approved" | "rejected"; note?: string },
  requestIp?: string
) {
  return await db.transaction(async (tx) => {
    const [row] = await tx
      .update(posts)
      .set({
        status: input.decision,
        reviewedBy: adminId,
        reviewNote: input.note || null,
        reviewedAt: new Date(),
      })
      .where(and(eq(posts.id, postId), eq(posts.status, "pending")))
      .returning();

    if (!row) {
      throw new Error("ALREADY_REVIEWED");
    }

    // Award 25 points when approved
    if (input.decision === "approved") {
      await tx
        .insert(pointsEntries)
        .values({
          userId: row.authorId,
          points: 25,
          reason: `Hall of Flames dispatch approved & published: "${row.title}"`,
          sourceType: "post",
          sourceId: row.id,
          awardedBy: adminId,
        })
        .onConflictDoNothing();
    }

    await tx
      .insert(notifications)
      .values({
        userId: row.authorId,
        kind: "submission",
        title: `Blog ${input.decision}`,
        body: `Your blog submission "${row.title}" was ${input.decision}.${input.note ? ` Admin note: ${input.note}` : ""}`,
        href: input.decision === "approved" ? `/hall-of-flames/${row.slug}` : "/publish",
        sourceType: "post-review",
        sourceId: row.id,
      })
      .onConflictDoNothing();

    await tx.insert(auditLogs).values({
      actorId: adminId,
      action: `post.review.${input.decision}`,
      targetType: "post",
      targetId: row.id,
      metadata: { note: input.note || null },
      requestIp: requestIp || null,
    });

    return row;
  });
}

export async function deletePost(idOrSlug: string, adminId: string, requestIp?: string) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
  const condition = isUuid ? eq(posts.id, idOrSlug) : eq(posts.slug, idOrSlug);

  return db.transaction(async (tx) => {
    const [deleted] = await tx.delete(posts).where(condition).returning();

    if (deleted) {
      await tx.insert(auditLogs).values({
        actorId: adminId,
        action: "post.delete",
        targetType: "post",
        targetId: deleted.id,
        metadata: { slug: deleted.slug, title: deleted.title },
        requestIp: requestIp || null,
      });
    }

    return deleted || null;
  });
}
