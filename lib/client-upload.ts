export type SignedUploadKind =
  | "avatar"
  | "profile-cover"
  | "post-cover"
  | "event"
  | "photo"
  | "gallery";

export async function uploadWithSignedUrl(file: File, kind: SignedUploadKind): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("kind", kind);

  const response = await fetch("/api/uploads", {
    method: "POST",
    body: formData,
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "Could not authorize image upload");
  }

  if (typeof payload.url !== "string" || !payload.url) {
    throw new Error("Upload completed without a usable image URL");
  }

  return payload.url;
}
