import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getPendingProjects } from "@/lib/services/projects";
import { getPendingPosts } from "@/lib/services/posts";
import { getPendingResources } from "@/lib/services/resources";
import { canReviewApproval } from "@/lib/approval-access";

export async function GET() {
  try {
    const reviewer = await requireUser();

    const [projects, posts, resources] = await Promise.all([
      getPendingProjects(),
      getPendingPosts(),
      getPendingResources(),
    ]);

    const visibleProjects = (await Promise.all(projects.map(async (item) =>
      (await canReviewApproval(reviewer.userId, "projects", item.id)) ? item : null
    ))).filter((item): item is (typeof projects)[number] => item !== null);
    const visiblePosts = (await Promise.all(posts.map(async (item) =>
      (await canReviewApproval(reviewer.userId, "posts", item.id)) ? item : null
    ))).filter((item): item is (typeof posts)[number] => item !== null);
    const visibleResources = (await Promise.all(resources.map(async (item) =>
      (await canReviewApproval(reviewer.userId, "resources", item.id)) ? item : null
    ))).filter((item): item is (typeof resources)[number] => item !== null);
    const totalPending = visibleProjects.length + visiblePosts.length + visibleResources.length;

    return NextResponse.json({
      summary: {
        totalPending,
        pendingProjects: visibleProjects.length,
        pendingPosts: visiblePosts.length,
        pendingResources: visibleResources.length,
      },
      projects: visibleProjects,
      posts: visiblePosts,
      resources: visibleResources,
    });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get pending approvals error:", err);
    return NextResponse.json({ error: "Failed to fetch approvals" }, { status: 500 });
  }
}
