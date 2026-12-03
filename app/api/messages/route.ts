import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import {
  createMessage,
  getMessageConversations,
  getMessageThread,
} from "@/lib/services/messages";
import { createMessageSchema } from "@/lib/validators/messages";
import { consumeRateLimit } from "@/lib/rate-limit";

const memberIdSchema = z.string().uuid();
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    const session = await requireUser();
    const searchParams = new URL(request.url).searchParams;
    const memberId = searchParams.get("with");

    if (memberId !== null) {
      if (!memberIdSchema.safeParse(memberId).success) {
        return NextResponse.json(
          { error: "Invalid member ID" },
          { status: 400, headers: privateHeaders }
        );
      }
      const thread = await getMessageThread(session.userId, memberId);
      return NextResponse.json({ thread }, { headers: privateHeaders });
    }

    const conversations = await getMessageConversations(session.userId);
    return NextResponse.json({ conversations }, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "MESSAGE_SELF_SEND") {
      return NextResponse.json(
        { error: "You cannot message yourself." },
        { status: 400, headers: privateHeaders }
      );
    }
    if (error instanceof Error && error.message === "MESSAGE_RECIPIENT_NOT_FOUND") {
      return NextResponse.json(
        { error: "Member not found." },
        { status: 404, headers: privateHeaders }
      );
    }
    if (error instanceof Error && error.message === "MESSAGE_BLOCKED") {
      return NextResponse.json(
        { error: "Messaging is unavailable for this member." },
        { status: 403, headers: privateHeaders }
      );
    }

    console.error("Messages load error:", error);
    return NextResponse.json(
      { error: "Could not load messages." },
      { status: 500, headers: privateHeaders }
    );
  }
}

export async function POST(request: Request) {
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

    const result = createMessageSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Enter a message of up to 4,000 characters.", details: result.error.flatten() },
        { status: 400, headers: privateHeaders }
      );
    }

    const rateLimit = await consumeRateLimit(
      `message:user:${session.userId}`,
      20
    );
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Message limit reached. Please try again later." },
        {
          status: 429,
          headers: {
            ...privateHeaders,
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        }
      );
    }

    const message = await createMessage(
      session.userId,
      result.data.recipientId,
      result.data.body
    );
    return NextResponse.json({ message }, { status: 201, headers: privateHeaders });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "MESSAGE_SELF_SEND") {
      return NextResponse.json(
        { error: "You cannot message yourself." },
        { status: 400, headers: privateHeaders }
      );
    }
    if (error instanceof Error && error.message === "MESSAGE_RECIPIENT_NOT_FOUND") {
      return NextResponse.json(
        { error: "Member not found." },
        { status: 404, headers: privateHeaders }
      );
    }
    if (error instanceof Error && error.message === "MESSAGE_BLOCKED") {
      return NextResponse.json(
        { error: "Messaging is unavailable for this member." },
        { status: 403, headers: privateHeaders }
      );
    }

    console.error("Message send error:", error);
    return NextResponse.json(
      { error: "Could not send message." },
      { status: 500, headers: privateHeaders }
    );
  }
}
