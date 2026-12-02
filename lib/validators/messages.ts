import { z } from "zod";

export const createMessageSchema = z.object({
  recipientId: z.string().uuid(),
  body: z.string().trim().min(1, "Message cannot be empty").max(4000),
});
