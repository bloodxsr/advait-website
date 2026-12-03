import { NextResponse } from "next/server";
import { deleteResource } from "@/lib/services/resources";
import { requireRole } from "@/lib/auth";
import { getClientIp } from "@/lib/client-ip";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole("admin");
    const { id } = await params;

    const deleted = await deleteResource(id, admin.userId, getClientIp(req));
    if (!deleted) {
      return NextResponse.json({ error: "Resource not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin privileges required" }, { status: 403 });
    }
    console.error("Delete resource error:", err);
    return NextResponse.json({ error: "Failed to delete resource" }, { status: 500 });
  }
}
