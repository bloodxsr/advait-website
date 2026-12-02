import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getAdminMemberTagRequests } from "@/lib/services/member-tag-requests";

export async function GET() {
  try {
    await requireRole("admin");
    const requests = await getAdminMemberTagRequests();
    return NextResponse.json({ requests });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    console.error("Admin tag requests load error:", error);
    return NextResponse.json(
      { error: "Failed to load tag requests" },
      { status: 500 }
    );
  }
}
