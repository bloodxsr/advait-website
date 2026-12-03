import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { uploadFile } from "@/lib/storage";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  InvalidImageError,
  sanitizeSupportedImage,
} from "@/lib/image-validation";
import { randomUUID } from "node:crypto";
import { z } from "zod";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const runtime = "nodejs";

const uploadKindSchema = z.enum([
  "avatar",
  "profile-cover",
  "post-cover",
  "event",
  "photo",
  "gallery",
]);

export async function POST(req: Request) {
  try {
    const session = await requireUser();
    const rateLimit = await consumeRateLimit(`upload:user:${session.userId}`, 30);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Upload limit reached. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const kind = uploadKindSchema.safeParse(formData.get("kind"));

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!kind.success) {
      return NextResponse.json({ error: "Invalid upload type" }, { status: 400 });
    }

    if (["event", "photo", "gallery"].includes(kind.data) && session.role !== "admin") {
      return NextResponse.json({ error: "Admin role required for this upload" }, { status: 403 });
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File size exceeds 5MB limit" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const sanitized = await sanitizeSupportedImage(buffer, file.type);
    if (!sanitized) {
      return NextResponse.json(
        { error: "File contents must match a JPEG, PNG, or WebP image" },
        { status: 400 }
      );
    }
    if (sanitized.buffer.byteLength > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Processed image exceeds the 5MB limit" },
        { status: 400 }
      );
    }

    const fileId = randomUUID();
    const folders = {
      avatar: "avatars",
      "profile-cover": "profile-covers",
      "post-cover": "posts",
      event: "events",
      photo: "social",
      gallery: "social",
    } as const;
    const ownerFolder =
      kind.data === "event" ? "" : `${session.userId}/`;
    const key = `${folders[kind.data]}/${ownerFolder}${fileId}.${sanitized.image.extension}`;

    const uploaded = await uploadFile(
      sanitized.buffer,
      key,
      sanitized.image.contentType
    );

    return NextResponse.json({ url: uploaded.publicUrl, path: uploaded.path }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized. Please sign in to upload images." }, { status: 401 });
    }
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin role required for this upload" }, { status: 403 });
    }
    if (err instanceof InvalidImageError) {
      return NextResponse.json(
        { error: "Image is corrupt or exceeds the supported dimensions." },
        { status: 400 }
      );
    }
    console.error("Direct upload error:", err);
    return NextResponse.json({ error: "Failed to upload file to storage" }, { status: 500 });
  }
}
