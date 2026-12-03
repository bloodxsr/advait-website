import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { users } from "@/db/schema";
import { COOKIE_NAME, getSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST() {
  const session = await getSession();
  if (session) {
    await db
      .update(users)
      .set({ tokenVersion: sql`${users.tokenVersion} + 1` })
      .where(eq(users.id, session.userId));
  }

  const response = NextResponse.json({ success: true });

  response.cookies.delete(COOKIE_NAME);
  response.cookies.delete("advait_session_active");
  response.cookies.delete("advait_name");
  response.cookies.delete("advait_role");

  return response;
}
