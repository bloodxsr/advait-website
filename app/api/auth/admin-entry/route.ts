import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { users } from "@/db/schema";
import { getSession, setSessionCookies } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", "/admin");
      return NextResponse.redirect(loginUrl);
    }

    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        tokenVersion: users.tokenVersion,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (
      !user ||
      user.role !== "admin" ||
      user.tokenVersion !== session.tokenVersion
    ) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    const response = NextResponse.redirect(new URL("/admin", request.url));
    await setSessionCookies(response, {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: "admin",
      tokenVersion: user.tokenVersion,
    });
    return response;
  } catch (error) {
    console.error("Admin session refresh failed:", error);
    return NextResponse.json(
      { error: "Could not refresh admin access. Please try again." },
      { status: 503 }
    );
  }
}
