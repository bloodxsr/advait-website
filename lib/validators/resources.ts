import { z } from "zod";
import { httpsUrlSchema } from "./url";

export const createResourceSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().max(800).optional(),
  link: httpsUrlSchema,
  category: z.string().default("General"),
  tags: z.array(z.string()).default([]),
});

export const reviewResourceSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().max(500).optional(),
});
