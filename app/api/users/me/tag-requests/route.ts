import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  createMemberTagRequest,
  getMemberTagRequests,
} from "@/lib/services/member-tag-requests";
import { createMemberTagRequestSchema } from "@/lib/validators/member-tag-requests";

export async function GET() {
  try {
    const session = await requireUser();
    const requests = await getMemberTagRequests(session.userId);
    return NextResponse.json({ requests });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.error("Member tag requests load error:", error);
    return NextResponse.json(
      { error: "Failed to load tag requests" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireUser();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const result = createMemberTagRequestSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Select a valid member tag", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const tagRequest = await createMemberTagRequest(
      session.userId,
      result.data.tag
    );
    return NextResponse.json({ request: tagRequest }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "TAG_ALREADY_ASSIGNED") {
      return NextResponse.json(
        { error: "You already have this tag." },
        { status: 409 }
      );
    }
    if (error instanceof Error && error.message === "USER_NOT_FOUND") {
      return NextResponse.json({ error: "Member account not found" }, { status: 404 });
    }
    if (error instanceof Error && error.message === "TAG_REQUEST_PENDING") {
      return NextResponse.json(
        { error: "You already have a pending request for this tag." },
        { status: 409 }
      );
    }

    console.error("Member tag request create error:", error);
    return NextResponse.json(
      { error: "Failed to submit tag request" },
      { status: 500 }
    );
  }
}
