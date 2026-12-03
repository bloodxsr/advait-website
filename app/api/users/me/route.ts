import { NextResponse } from "next/server";
import { createSessionToken, COOKIE_NAME, requireUser } from "@/lib/auth";
import { getUserProfile, updateUserProfile } from "@/lib/services/users";
import { updateProfileSchema } from "@/lib/validators/users";

export async function GET() {
  try {
    const session = await requireUser();
    const profile = await getUserProfile(session.userId);

    if (!profile) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ profile });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get profile error:", err);
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireUser();
    const body = await req.json();

    const result = updateProfileSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateUserProfile(session.userId, result.data);
    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const refreshedSession = await createSessionToken({
      userId: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role as "user" | "admin",
      tokenVersion: updated.tokenVersion,
    });
    const response = NextResponse.json({ profile: updated });
    response.cookies.set(COOKIE_NAME, refreshedSession, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    response.cookies.set("advait_name", encodeURIComponent(updated.name), {
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      sameSite: "lax",
    });
    return response;
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Update profile error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
