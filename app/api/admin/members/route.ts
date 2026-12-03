import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getMembersByDivision } from "@/lib/services/members";
import { getUserProfile } from "@/lib/services/users";

export async function GET(request: Request) {
  try {
    const session = await requireUser();
    const requestedDivision = new URL(request.url).searchParams.get("division") || undefined;
    const profile = await getUserProfile(session.userId);
    const leadDivision = profile?.divisionSlug || profile?.memberTags.find((tag) => tag.startsWith("lead-"))?.slice(5);
    if (session.role !== "admin" && !leadDivision) {
      return NextResponse.json({ error: "Lead privileges required" }, { status: 403 });
    }
    const division = session.role === "admin" ? requestedDivision : leadDivision;
    const members = await getMembersByDivision(division, true);
    return NextResponse.json({ members });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Admin members error:", error);
    return NextResponse.json({ error: "Failed to fetch members" }, { status: 500 });
  }
}
