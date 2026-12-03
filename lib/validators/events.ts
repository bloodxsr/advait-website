import { z } from "zod";
import { bucketImageUrlSchema, httpsUrlSchema } from "./url";

export const createEventSchema = z.object({
  title: z.string().min(2, "Title must be at least 2 characters").max(200),
  description: z.string().max(1000).optional(),
  kind: z.enum(["event", "news", "salon", "workshop", "meetup", "hackathon"]).default("event"),
  imageUrl: bucketImageUrlSchema.optional().or(z.literal("")),
  registrationUrl: httpsUrlSchema.optional().or(z.literal("")),
  location: z.string().max(100).optional(),
  startsAt: z.string().datetime().or(z.string().min(4)),
  endsAt: z.string().datetime().optional().or(z.literal("")),
  status: z.enum(["upcoming", "completed", "cancelled"]).default("upcoming"),
});

export const updateEventSchema = createEventSchema.partial();
