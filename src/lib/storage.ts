import { randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { put } from "@vercel/blob";

// Raster formats browsers can display. SVG is left out because it can carry scripts.
export const IMAGE_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

export const MAX_IMAGE_BYTES = 50 * 1024 * 1024;

export class UploadError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

/** Resolves a storage key inside UPLOAD_DIR, or null if it would escape it. */
export function resolveUploadPath(key: string): string | null {
  const root = process.env.UPLOAD_DIR;
  if (!root) return null;
  const base = path.resolve(root);
  const target = path.resolve(base, key);
  return target.startsWith(base + path.sep) ? target : null;
}

/**
 * Stores an image and returns its URL. Uses the local disk when UPLOAD_DIR is
 * set (self-hosted), otherwise Vercel Blob.
 */
export async function saveImage(file: File, folder: string): Promise<string> {
  const extension = EXTENSION_BY_TYPE[file.type];
  if (!extension) {
    throw new UploadError(
      "Unsupported image type. Use JPEG, PNG, WebP, GIF or AVIF.",
      400
    );
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new UploadError("Image is larger than 50 MB.", 413);
  }

  const originalName = file.name || "image";
  const safeBase =
    path
      .basename(originalName, path.extname(originalName))
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 80) || "image";
  const suffix = randomBytes(12).toString("hex");
  const key = `${folder}/${Date.now()}-${safeBase}-${suffix}${extension}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (process.env.UPLOAD_DIR) {
    const target = resolveUploadPath(key);
    if (!target) throw new UploadError("Invalid upload path", 400);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buffer);
    return `/uploads/${key}`;
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    throw new UploadError(
      "Image storage not configured: set UPLOAD_DIR or BLOB_READ_WRITE_TOKEN",
      500
    );
  }
  const blob = await put(key, buffer, {
    access: "public",
    contentType: file.type,
    token,
  });
  return blob.url;
}
