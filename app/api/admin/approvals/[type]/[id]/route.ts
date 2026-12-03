import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { reviewProject } from "@/lib/services/projects";
import { reviewPost } from "@/lib/services/posts";
import { reviewResource } from "@/lib/services/resources";
import { reviewItemSchema } from "@/lib/validators/approvals";
import { getClientIp } from "@/lib/client-ip";
import { canReviewApproval } from "@/lib/approval-access";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ type: string; id: string }> }
) {
  try {
    const reviewer = await requireUser();
    const { type, id } = await params;
    const body = await req.json();

    const result = reviewItemSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    if (type !== "projects" && type !== "posts" && type !== "resources") {
      return NextResponse.json({ error: "Invalid approval type." }, { status: 400 });
    }
    if (!await canReviewApproval(reviewer.userId, type, id)) {
      return NextResponse.json({ error: "Only the lead for this division, or the president, can review this item." }, { status: 403 });
    }

    let updatedItem: any = null;

    if (type === "projects") {
      updatedItem = await reviewProject(reviewer.userId, id, result.data, getClientIp(req));
    } else if (type === "posts") {
      updatedItem = await reviewPost(reviewer.userId, id, result.data, getClientIp(req));
    } else if (type === "resources") {
      updatedItem = await reviewResource(reviewer.userId, id, result.data, getClientIp(req));
    } else {
      return NextResponse.json(
        { error: `Invalid approval type: ${type}. Must be 'projects', 'posts', or 'resources'.` },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, item: updatedItem });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin privileges required" }, { status: 403 });
    }
    if (err.message === "ALREADY_REVIEWED") {
      return NextResponse.json({ error: "Item has already been reviewed" }, { status: 409 });
    }
    console.error("Review approval error:", err);
    return NextResponse.json({ error: "Failed to process review" }, { status: 500 });
  }
}
