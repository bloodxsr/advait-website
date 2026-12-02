import { z } from "zod";
import { MEMBER_TAG_VALUES } from "@/lib/member-tags";

export const createMemberTagRequestSchema = z.object({
  tag: z.enum(MEMBER_TAG_VALUES),
});

export const reviewMemberTagRequestSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});
