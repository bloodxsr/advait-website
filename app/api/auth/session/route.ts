import { NextResponse } from "next/server";
import { createSessionToken, COOKIE_NAME, getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserDisplayName } from "@/lib/user-display";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        headline: users.headline,
        avatarUrl: users.avatarUrl,
        year: users.year,
        department: users.department,
        tokenVersion: users.tokenVersion,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (!user) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    if (user.tokenVersion !== session.tokenVersion) {
      const response = NextResponse.json(
        { authenticated: false, user: null },
        { headers: { "Cache-Control": "private, no-store" } }
      );
      response.cookies.delete(COOKIE_NAME);
      return response;
    }

    const displayName = getUserDisplayName(user.name, user.role);
    const response = NextResponse.json({
      authenticated: true,
      user: { ...user, name: displayName },
    }, { headers: { "Cache-Control": "private, no-store" } });

    if (
      session.name !== displayName ||
      session.email !== user.email ||
      session.role !== user.role
    ) {
      const token = await createSessionToken({
        userId: user.id,
        name: displayName,
        email: user.email,
        role: user.role as "user" | "admin",
        tokenVersion: user.tokenVersion,
      });
      response.cookies.set(COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch (error) {
    console.error("Session lookup error:", error);
    return NextResponse.json(
      { authenticated: false, user: null },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
