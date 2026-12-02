import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  getUserNotifications,
  markUserNotificationsRead,
} from "@/lib/services/notifications";
import { notificationActionSchema } from "@/lib/validators/notifications";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const session = await requireUser();
    const data = await getUserNotifications(session.userId);
    return NextResponse.json(data, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.error("Notifications load error:", error);
    return NextResponse.json(
      { error: "Could not load notifications." },
      { status: 500, headers: privateHeaders }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireUser();
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400, headers: privateHeaders }
      );
    }

    const result = notificationActionSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Choose a notification or mark all as read." },
        { status: 400, headers: privateHeaders }
      );
    }

    await markUserNotificationsRead(
      session.userId,
      "notificationId" in result.data ? result.data.notificationId : undefined
    );
    return NextResponse.json({ success: true }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.error("Notifications update error:", error);
    return NextResponse.json(
      { error: "Could not update notifications." },
      { status: 500, headers: privateHeaders }
    );
  }
}
