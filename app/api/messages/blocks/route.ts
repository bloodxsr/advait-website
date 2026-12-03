import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import {
  blockMessageMember,
  getMessageBlocks,
  unblockMessageMember,
} from "@/lib/services/messages";

const memberSchema = z.object({ memberId: z.string().uuid() });
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const session = await requireUser();
    const blocks = await getMessageBlocks(session.userId);
    return NextResponse.json({ blocks }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Message block list error:", error);
    return NextResponse.json(
      { error: "Could not load blocked members." },
      { status: 500, headers: privateHeaders }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireUser();
    const body: unknown = await request.json();
    const result = memberSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid member ID" },
        { status: 400, headers: privateHeaders }
      );
    }

    await blockMessageMember(session.userId, result.data.memberId);
    return NextResponse.json({ success: true }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "MESSAGE_SELF_BLOCK") {
      return NextResponse.json(
        { error: "You cannot block yourself." },
        { status: 400, headers: privateHeaders }
      );
    }
    if (error instanceof Error && error.message === "MESSAGE_RECIPIENT_NOT_FOUND") {
      return NextResponse.json(
        { error: "Member not found." },
        { status: 404, headers: privateHeaders }
      );
    }
    console.error("Block member error:", error);
    return NextResponse.json(
      { error: "Could not block this member." },
      { status: 500, headers: privateHeaders }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireUser();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400, headers: privateHeaders }
      );
    }

    const result = memberSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid member ID" },
        { status: 400, headers: privateHeaders }
      );
    }

    await unblockMessageMember(session.userId, result.data.memberId);
    return NextResponse.json({ success: true }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Unblock member error:", error);
    return NextResponse.json(
      { error: "Could not unblock this member." },
      { status: 500, headers: privateHeaders }
    );
  }
}
