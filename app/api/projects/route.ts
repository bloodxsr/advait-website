import { NextResponse } from "next/server";
import { getProjects, createProject } from "@/lib/services/projects";
import { requireRole, requireUser } from "@/lib/auth";
import { createProjectSchema } from "@/lib/validators/projects";
import { parseLimit } from "@/lib/query";
import { contentStatusRequiresAdmin, parseContentStatus } from "@/lib/content-status";
import { getIndependentPublishingAccess } from "@/lib/approval-access";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || undefined;
    const subtopic = searchParams.get("subtopic") || undefined;
    const division = searchParams.get("division") || undefined;
    const status = parseContentStatus(searchParams.get("status"));
    const limit = parseLimit(searchParams.get("limit"));

    if (!status) {
      return NextResponse.json({ error: "Invalid project status" }, { status: 400 });
    }

    const includePrivate = contentStatusRequiresAdmin(status);
    if (includePrivate) {
      await requireRole("admin");
    }

    const data = await getProjects(
      { type, subtopic, division, status, limit },
      includePrivate
    );
    return NextResponse.json({ projects: data });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin privileges required" }, { status: 403 });
    }
    console.error("Get projects error:", err);
    return NextResponse.json({ error: "Failed to fetch projects" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireUser();
    const body = await req.json();

    const result = createProjectSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const publishingAccess = await getIndependentPublishingAccess(session.userId);
    if (
      publishingAccess.divisionId &&
      result.data.divisionId &&
      result.data.divisionId !== publishingAccess.divisionId
    ) {
      return NextResponse.json({ error: "Division leads can publish only within their own division." }, { status: 403 });
    }
    const project = await createProject(
      session.userId,
      { ...result.data, divisionId: result.data.divisionId || publishingAccess.divisionId || undefined },
      publishingAccess.canPublish
    );
    return NextResponse.json({ project }, { status: 201 });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Create project error:", err);
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}
