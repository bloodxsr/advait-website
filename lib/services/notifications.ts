import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications } from "@/db/schema";

export async function getUserNotifications(userId: string) {
  const [items, unreadResult] = await Promise.all([
    db
      .select({
        id: notifications.id,
        kind: notifications.kind,
        title: notifications.title,
        body: notifications.body,
        href: notifications.href,
        createdAt: notifications.createdAt,
        readAt: notifications.readAt,
      })
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(30),
    db
      .select({ total: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt))),
  ]);

  return { notifications: items, unreadCount: unreadResult[0]?.total ?? 0 };
}

export async function markUserNotificationsRead(
  userId: string,
  notificationId?: string
) {
  const conditions = [
    eq(notifications.userId, userId),
    isNull(notifications.readAt),
  ];
  if (notificationId) conditions.push(eq(notifications.id, notificationId));

  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(...conditions));
}
