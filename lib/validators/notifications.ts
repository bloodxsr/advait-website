import { z } from "zod";

export const notificationActionSchema = z.union([
  z.object({ notificationId: z.string().uuid() }).strict(),
  z.object({ markAllRead: z.literal(true) }).strict(),
]);
