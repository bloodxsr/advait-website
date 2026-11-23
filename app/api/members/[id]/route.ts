import { NextResponse } from "next/server";
import { getMemberById } from "@/lib/services/members";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const member = await getMemberById(id);
    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }
    return NextResponse.json({ member });
  } catch (error) {
    console.error("Public member profile error:", error);
    return NextResponse.json({ error: "Failed to load member profile" }, { status: 500 });
  }
}
