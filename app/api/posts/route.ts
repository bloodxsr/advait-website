import { NextResponse } from "next/server";
import { getPosts, createPost } from "@/lib/services/posts";
import { requireRole, requireUser } from "@/lib/auth";
import { createPostSchema } from "@/lib/validators/posts";
import { parseLimit } from "@/lib/query";
import { contentStatusRequiresAdmin, parseContentStatus } from "@/lib/content-status";
import { getIndependentPublishingAccess } from "@/lib/approval-access";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const subtopic = searchParams.get("subtopic") || undefined;
    const status = parseContentStatus(searchParams.get("status"));
    const limit = parseLimit(searchParams.get("limit"), 20);

    if (!status) {
      return NextResponse.json({ error: "Invalid post status" }, { status: 400 });
    }

    const includePrivate = contentStatusRequiresAdmin(status);
    if (includePrivate) {
      await requireRole("admin");
    }

    const data = await getPosts(subtopic, status, limit, includePrivate);
    return NextResponse.json({ posts: data });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin privileges required" }, { status: 403 });
    }
    console.error("Get posts error:", err);
    return NextResponse.json({ error: "Failed to fetch posts" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireUser();
    const body = await req.json();

    const result = createPostSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const publishingAccess = await getIndependentPublishingAccess(session.userId);
    const post = await createPost(session.userId, result.data, publishingAccess.canPublish);
    return NextResponse.json({ post }, { status: 201 });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Create post error:", err);
    return NextResponse.json({ error: "Failed to create post" }, { status: 500 });
  }
}
