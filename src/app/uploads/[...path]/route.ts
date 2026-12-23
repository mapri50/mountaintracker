import { createReadStream, promises as fs } from "fs";
import path from "path";
import { Readable } from "stream";
import { IMAGE_TYPES, resolveUploadPath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Files are public to anyone with the URL, like Vercel Blob; names carry a random suffix.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  const filePath = resolveUploadPath(segments.join("/"));
  const contentType =
    filePath && IMAGE_TYPES[path.extname(filePath).toLowerCase()];
  if (!filePath || !contentType) {
    return new Response("Not found", { status: 404 });
  }

  const stat = await fs.stat(filePath).catch(() => null);
  if (!stat?.isFile()) return new Response("Not found", { status: 404 });

  const body = Readable.toWeb(createReadStream(filePath)) as ReadableStream;
  return new Response(body, {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(stat.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
