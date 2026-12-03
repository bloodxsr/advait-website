import sharp from "sharp";

export type SupportedImage = {
  contentType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
};

export class InvalidImageError extends Error {
  constructor() {
    super("INVALID_IMAGE");
    this.name = "InvalidImageError";
  }
}

export async function sanitizeSupportedImage(
  buffer: Buffer,
  declaredContentType: string
): Promise<{ buffer: Buffer; image: SupportedImage } | null> {
  const image = detectSupportedImage(buffer);
  if (!image || image.contentType !== declaredContentType) return null;

  const imagePipeline = sharp(buffer, {
    failOn: "error",
    limitInputPixels: 25_000_000,
  });

  try {
    const metadata = await imagePipeline.metadata();
    const expectedFormat = image.extension === "jpg" ? "jpeg" : image.extension;
    if (metadata.format !== expectedFormat || !metadata.width || !metadata.height) {
      return null;
    }

    let sanitized: Buffer;
    switch (image.extension) {
      case "jpg":
        sanitized = await imagePipeline.rotate().jpeg({ quality: 85, mozjpeg: true }).toBuffer();
        break;
      case "png":
        sanitized = await imagePipeline.rotate().png({ compressionLevel: 9 }).toBuffer();
        break;
      case "webp":
        sanitized = await imagePipeline.rotate().webp({ quality: 85 }).toBuffer();
        break;
    }

    return { buffer: sanitized, image };
  } catch {
    throw new InvalidImageError();
  }
}

export function detectSupportedImage(buffer: Uint8Array): SupportedImage | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { contentType: "image/jpeg", extension: "jpg" };
  }

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { contentType: "image/png", extension: "png" };
  }

  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { contentType: "image/webp", extension: "webp" };
  }

  return null;
}
