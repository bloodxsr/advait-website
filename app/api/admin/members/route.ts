import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getMembersByDivision } from "@/lib/services/members";

export async function GET(request: Request) {
  try {
    await requireRole("admin");
    const division = new URL(request.url).searchParams.get("division") || undefined;
    const members = await getMembersByDivision(division, true);
    return NextResponse.json({ members });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin privileges required" }, { status: 403 });
    }
    console.error("Admin members error:", error);
    return NextResponse.json({ error: "Failed to fetch members" }, { status: 500 });
  }
}
