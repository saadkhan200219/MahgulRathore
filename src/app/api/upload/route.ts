import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "products");
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
// PNGs (screenshots, AI-generated art) routinely exceed 5MB, so the ceiling is generous —
// everything is resized and re-encoded below anyway, so what gets stored is small.
const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_DIMENSION = 2000; // px, longest side

export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "Only JPG, PNG, WEBP allowed" }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "File must be under 10MB" }, { status: 400 });
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());

    // Re-encode every upload through sharp instead of trusting the raw bytes
    // as-is. This validates the file is genuinely a decodable image (so a
    // corrupt/truncated upload is rejected here with a clear error, instead
    // of silently saving a file that later shows as broken on the site),
    // auto-corrects orientation, and caps runaway dimensions.
    // JPEGs stay JPEG. PNGs and WebPs are stored as WebP: it keeps transparency but is
    // roughly 10x smaller than a PNG, so product pages load fast. (Also avoids sharp's PNG
    // `quality` mode, which needs an optional color-reduction library.)
    const ext = file.type === "image/jpeg" ? "jpg" : "webp";
    let outputBuffer: Buffer;
    try {
      const pipeline = sharp(inputBuffer)
        .rotate()
        .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true });

      outputBuffer =
        ext === "jpg"
          ? await pipeline.jpeg({ quality: 85 }).toBuffer()
          : await pipeline.webp({ quality: 85 }).toBuffer();
    } catch (err) {
      console.error("Image processing failed for upload:", file.name, file.type, file.size, err);
      return NextResponse.json(
        { error: "That file doesn't look like a valid image. Please try a different one." },
        { status: 400 }
      );
    }

    if (!existsSync(UPLOAD_DIR)) {
      await mkdir(UPLOAD_DIR, { recursive: true });
    }

    const filename = `${randomUUID()}.${ext}`;
    const filePath = path.join(UPLOAD_DIR, filename);
    await writeFile(filePath, outputBuffer);

    return NextResponse.json({ url: `/uploads/products/${filename}` }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    console.error("POST /api/upload failed:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
