import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { messageBlocks, messages, users } from "@/db/schema";
import { getUserDisplayName } from "@/lib/user-display";

export async function getMessageConversations(userId: string) {
  const rows = await db
    .select({
      id: messages.id,
      senderId: messages.senderId,
      recipientId: messages.recipientId,
      body: messages.body,
      createdAt: messages.createdAt,
      readAt: messages.readAt,
    })
    .from(messages)
    .where(or(eq(messages.senderId, userId), eq(messages.recipientId, userId)))
    .orderBy(desc(messages.createdAt))
    .limit(500);

  const blocks = await db
    .select({
      userId: messageBlocks.userId,
      blockedUserId: messageBlocks.blockedUserId,
    })
    .from(messageBlocks)
    .where(
      or(
        eq(messageBlocks.userId, userId),
        eq(messageBlocks.blockedUserId, userId)
      )
    );
  const blockedMemberIds = new Set(
    blocks.map((block) =>
      block.userId === userId ? block.blockedUserId : block.userId
    )
  );

  const grouped = new Map<
    string,
    { lastMessage: string; createdAt: Date; unreadCount: number }
  >();

  for (const row of rows) {
    const memberId = row.senderId === userId ? row.recipientId : row.senderId;
    if (blockedMemberIds.has(memberId)) continue;
    const conversation = grouped.get(memberId);
    if (!conversation) {
      grouped.set(memberId, {
        lastMessage: row.body,
        createdAt: row.createdAt,
        unreadCount: 0,
      });
    }
    if (row.recipientId === userId && row.readAt === null) {
      const current = grouped.get(memberId);
      if (current) current.unreadCount += 1;
    }
  }

  if (grouped.size === 0) return [];

  const members = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(inArray(users.id, [...grouped.keys()]));
  const memberById = new Map(members.map((member) => [member.id, member]));

  return [...grouped.entries()].flatMap(([memberId, conversation]) => {
    const member = memberById.get(memberId);
    if (!member) return [];
    return [{
      memberId,
      memberName: getUserDisplayName(member.name, member.role),
      memberAvatarUrl: member.avatarUrl,
      lastMessage: conversation.lastMessage,
      createdAt: conversation.createdAt,
      unreadCount: conversation.unreadCount,
    }];
  });
}

export async function getMessageThread(userId: string, memberId: string) {
  if (userId === memberId) throw new Error("MESSAGE_SELF_SEND");

  const [block] = await db
    .select({ id: messageBlocks.id })
    .from(messageBlocks)
    .where(
      or(
        and(
          eq(messageBlocks.userId, userId),
          eq(messageBlocks.blockedUserId, memberId)
        ),
        and(
          eq(messageBlocks.userId, memberId),
          eq(messageBlocks.blockedUserId, userId)
        )
      )
    )
    .limit(1);
  if (block) throw new Error("MESSAGE_BLOCKED");

  const [member] = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(eq(users.id, memberId))
    .limit(1);

  if (!member) throw new Error("MESSAGE_RECIPIENT_NOT_FOUND");

  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(messages.senderId, memberId),
        eq(messages.recipientId, userId),
        isNull(messages.readAt)
      )
    );

  const threadRows = await db
    .select({
      id: messages.id,
      senderId: messages.senderId,
      body: messages.body,
      createdAt: messages.createdAt,
      readAt: messages.readAt,
    })
    .from(messages)
    .where(
      or(
        and(eq(messages.senderId, userId), eq(messages.recipientId, memberId)),
        and(eq(messages.senderId, memberId), eq(messages.recipientId, userId))
      )
    )
    .orderBy(desc(messages.createdAt))
    .limit(200);

  return {
    member: {
      id: member.id,
      name: getUserDisplayName(member.name, member.role),
      avatarUrl: member.avatarUrl,
    },
    messages: threadRows.reverse(),
  };
}

export async function createMessage(senderId: string, recipientId: string, body: string) {
  if (senderId === recipientId) throw new Error("MESSAGE_SELF_SEND");

  const [block] = await db
    .select({ id: messageBlocks.id })
    .from(messageBlocks)
    .where(
      or(
        and(
          eq(messageBlocks.userId, senderId),
          eq(messageBlocks.blockedUserId, recipientId)
        ),
        and(
          eq(messageBlocks.userId, recipientId),
          eq(messageBlocks.blockedUserId, senderId)
        )
      )
    )
    .limit(1);
  if (block) throw new Error("MESSAGE_BLOCKED");

  const [recipient] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, recipientId))
    .limit(1);

  if (!recipient) throw new Error("MESSAGE_RECIPIENT_NOT_FOUND");

  const [message] = await db
    .insert(messages)
    .values({ senderId, recipientId, body })
    .returning({
      id: messages.id,
      senderId: messages.senderId,
      body: messages.body,
      createdAt: messages.createdAt,
      readAt: messages.readAt,
    });

  return message;
}

export async function getMessageBlocks(userId: string) {
  return db
    .select({
      memberId: users.id,
      memberName: users.name,
      memberAvatarUrl: users.avatarUrl,
      blockedAt: messageBlocks.createdAt,
    })
    .from(messageBlocks)
    .innerJoin(users, eq(messageBlocks.blockedUserId, users.id))
    .where(eq(messageBlocks.userId, userId))
    .orderBy(desc(messageBlocks.createdAt));
}

export async function blockMessageMember(userId: string, memberId: string) {
  if (userId === memberId) throw new Error("MESSAGE_SELF_BLOCK");

  const [member] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, memberId))
    .limit(1);
  if (!member) throw new Error("MESSAGE_RECIPIENT_NOT_FOUND");

  await db
    .insert(messageBlocks)
    .values({ userId, blockedUserId: memberId })
    .onConflictDoNothing();
}

export async function unblockMessageMember(userId: string, memberId: string) {
  await db
    .delete(messageBlocks)
    .where(
      and(
        eq(messageBlocks.userId, userId),
        eq(messageBlocks.blockedUserId, memberId)
      )
    );
}
