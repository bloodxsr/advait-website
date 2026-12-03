import { NextResponse } from "next/server";
import { getPostBySlug, deletePost } from "@/lib/services/posts";
import { requireRole } from "@/lib/auth";
import { getClientIp } from "@/lib/client-ip";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const post = await getPostBySlug(slug);

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({ post });
  } catch (err: any) {
    console.error("Get post error:", err);
    return NextResponse.json({ error: "Failed to fetch post" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const admin = await requireRole("admin");
    const { slug } = await params;

    const deleted = await deletePost(slug, admin.userId, getClientIp(req));
    if (!deleted) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin privileges required" }, { status: 403 });
    }
    console.error("Delete post error:", err);
    return NextResponse.json({ error: "Failed to delete post" }, { status: 500 });
  }
}
