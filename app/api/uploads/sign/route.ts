import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { signUpload } from "@/lib/storage";
import { z } from "zod";
import crypto from "crypto";

const uploadSignSchema = z.object({
  kind: z.enum(["avatar", "profile-cover", "post-cover", "event", "photo", "gallery"]),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  size: z.number().int().positive().max(5 * 1024 * 1024, "File size limit is 5 MB"),
});

export async function POST(req: Request) {
  try {
    const session = await requireUser();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const result = uploadSignSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { kind, contentType } = result.data;

    // Publishing event and Social media content requires admin role.
    if (["event", "photo", "gallery"].includes(kind) && session.role !== "admin") {
      return NextResponse.json({ error: "Admin role required for event uploads" }, { status: 403 });
    }

    const ext = contentType.split("/")[1] || "webp";
    const fileId = crypto.randomUUID();

    let key: string;
    if (kind === "avatar") {
      key = `avatars/${session.userId}/${fileId}.${ext}`;
    } else if (kind === "profile-cover") {
      key = `profile-covers/${session.userId}/${fileId}.${ext}`;
    } else if (kind === "post-cover") {
      key = `posts/${session.userId}/${fileId}.${ext}`;
    } else if (kind === "event") {
      key = `events/${fileId}.${ext}`;
    } else {
      key = `social/${session.userId}/${fileId}.${ext}`;
    }

    const signed = await signUpload(key);
    return NextResponse.json(signed);
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Sign upload error:", err);
    if (err instanceof Error && err.message === "STORAGE_CONFIG_MISSING") {
      return NextResponse.json(
        { error: "Image storage is not configured. Please contact an administrator." },
        { status: 503 }
      );
    }
    if (err instanceof Error && err.message.startsWith("STORAGE_PROVIDER: ")) {
      return NextResponse.json(
        { error: `Storage could not prepare the upload: ${err.message.slice(18)}` },
        { status: 502 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create signed upload URL. Check the storage configuration and try again." },
      { status: 500 }
    );
  }
}
