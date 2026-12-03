import { z } from "zod";

export const httpsUrlSchema = z
  .string()
  .url("Must be a valid URL")
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === "https:";
    } catch {
      return false;
    }
  }, "Only HTTPS URLs are allowed");

export const bucketImageUrlSchema = z
  .string()
  .url("Must be a valid image URL")
  .refine((value) => {
    const storageUrlValue = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!storageUrlValue) return false;

    try {
      const imageUrl = new URL(value);
      const storageUrl = new URL(storageUrlValue);
      return (
        imageUrl.protocol === "https:" &&
        imageUrl.origin === storageUrl.origin &&
        imageUrl.pathname.startsWith("/storage/v1/object/public/media/")
      );
    } catch {
      return false;
    }
  }, "Images must be uploaded to the platform media bucket");
