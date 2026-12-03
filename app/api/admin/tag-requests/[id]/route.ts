import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { reviewMemberTagRequest } from "@/lib/services/member-tag-requests";
import { reviewMemberTagRequestSchema } from "@/lib/validators/member-tag-requests";
import { getClientIp } from "@/lib/client-ip";

const requestIdSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("admin");
    const { id } = await params;
    if (!requestIdSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid request ID" }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const result = reviewMemberTagRequestSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Select approve or reject", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const reviewedRequest = await reviewMemberTagRequest(
      id,
      admin.userId,
      result.data.decision,
      getClientIp(request)
    );
    return NextResponse.json({ request: reviewedRequest });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "TAG_REQUEST_NOT_FOUND") {
      return NextResponse.json({ error: "Tag request not found" }, { status: 404 });
    }
    if (error instanceof Error && error.message === "INVALID_MEMBER_TAG") {
      return NextResponse.json(
        { error: "This tag is no longer available for approval." },
        { status: 409 }
      );
    }
    if (error instanceof Error && error.message === "MEMBERSHIP_TAG_RETIRED") {
      return NextResponse.json(
        { error: "Membership status is now determined by approved department tags." },
        { status: 409 }
      );
    }
    if (
      error instanceof Error &&
      error.message === "TAG_REQUEST_ALREADY_REVIEWED"
    ) {
      return NextResponse.json(
        { error: "This request has already been reviewed." },
        { status: 409 }
      );
    }

    console.error("Admin tag request review error:", error);
    return NextResponse.json(
      { error: "Failed to review tag request" },
      { status: 500 }
    );
  }
}
