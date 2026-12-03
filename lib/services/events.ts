import { db } from "@/lib/db";
import { auditLogs, events } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import type { z } from "zod";
import type { createEventSchema, updateEventSchema } from "@/lib/validators/events";

export async function getEvents(kind?: string, limit = 50, offset = 0) {
  const conditions = [];

  if (kind && kind !== "all") {
    conditions.push(eq(events.kind, kind));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  return await db
    .select()
    .from(events)
    .where(whereClause)
    .orderBy(desc(events.startsAt))
    .limit(limit)
    .offset(offset);
}

export async function createEvent(
  input: z.infer<typeof createEventSchema>,
  adminId: string,
  requestIp?: string
) {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(events)
      .values({
        title: input.title,
        description: input.description || null,
        kind: input.kind,
        imageUrl: input.imageUrl || null,
        registrationUrl: input.registrationUrl || null,
        location: input.location || null,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        status: input.status,
      })
      .returning();

    await tx.insert(auditLogs).values({
      actorId: adminId,
      action: "event.create",
      targetType: "event",
      targetId: created.id,
      metadata: { title: created.title },
      requestIp: requestIp || null,
    });

    return created;
  });
}

export async function updateEvent(
  id: string,
  input: z.infer<typeof updateEventSchema>,
  adminId: string,
  requestIp?: string
) {
  const values = {
    title: input.title,
    description: input.description,
    kind: input.kind,
    imageUrl: input.imageUrl,
    registrationUrl: input.registrationUrl,
    location: input.location,
    startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
    endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
    status: input.status,
  };

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(events)
      .set(values)
      .where(eq(events.id, id))
      .returning();

    if (updated) {
      await tx.insert(auditLogs).values({
        actorId: adminId,
        action: "event.update",
        targetType: "event",
        targetId: updated.id,
        metadata: { title: updated.title, fields: Object.keys(input) },
        requestIp: requestIp || null,
      });
    }

    return updated || null;
  });
}

export async function deleteEvent(id: string, adminId: string, requestIp?: string) {
  return db.transaction(async (tx) => {
    const [deleted] = await tx.delete(events).where(eq(events.id, id)).returning();

    if (deleted) {
      await tx.insert(auditLogs).values({
        actorId: adminId,
        action: "event.delete",
        targetType: "event",
        targetId: deleted.id,
        metadata: { title: deleted.title },
        requestIp: requestIp || null,
      });
    }

    return deleted || null;
  });
}
