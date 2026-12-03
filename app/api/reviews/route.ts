import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { canReviewApproval } from "@/lib/approval-access";
import { getPendingProjects } from "@/lib/services/projects";
import { getPendingPosts } from "@/lib/services/posts";
import { getPendingResources } from "@/lib/services/resources";

export async function GET() {
  try {
    const reviewer = await requireUser();
    const [projects, posts, resources] = await Promise.all([getPendingProjects(), getPendingPosts(), getPendingResources()]);
    const candidates = [
      ...projects.map((item) => ({ ...item, type: "projects" as const, title: item.name })),
      ...posts.map((item) => ({ ...item, type: "posts" as const })),
      ...resources.map((item) => ({ ...item, type: "resources" as const })),
    ];
    const allowed = await Promise.all(candidates.map(async (item) => (await canReviewApproval(reviewer.userId, item.type, item.id)) ? item : null));
    return NextResponse.json({ items: allowed.filter(Boolean) });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error("Review queue error:", error);
    return NextResponse.json({ error: "Could not load review queue" }, { status: 500 });
  }
}
