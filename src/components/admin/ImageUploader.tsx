"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UploadCloudIcon, Trash2Icon, ImageOffIcon } from "lucide-react";

interface ImageUploaderProps {
  images: string[];
  onChange: (images: string[]) => void;
}

const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp";

// Web servers in front of the app (nginx) commonly reject request bodies over ~1MB, and a
// PNG straight from a design tool is often several MB. So anything bigger than this is
// resized and re-encoded as WebP (keeps transparency) in the browser before it's sent.
const SHRINK_ABOVE_BYTES = 900 * 1024;
const MAX_SIDE_PX = 2000;

export async function shrinkImage(file: File): Promise<File> {
  if (file.size <= SHRINK_ABOVE_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.85)
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    // If this browser can't shrink it, send the original and let the server handle it.
    return file;
  }
}

export function ImageUploader({ images, onChange }: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);

    const uploaded: string[] = [];
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", await shrinkImage(file));
      try {
        const res = await apiClient.post<{ url: string }>("/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        uploaded.push(res.data.url);
      } catch (err: any) {
        toast.error(err?.response?.data?.error || `Failed to upload ${file.name}`);
      }
    }

    onChange([...images, ...uploaded]);
    setUploading(false);
    if (uploaded.length > 0) toast.success(`${uploaded.length} image(s) uploaded`);
  };

  const removeImage = (url: string) => {
    onChange(images.filter((img) => img !== url));
  };

  return (
    <div>
      <label className="mb-1 block font-semibold">Product Images</label>
      <p className="mb-3 text-sm text-text-muted">
        The first image is used as the main product photo everywhere on the storefront —
        drag it to reorder, or upload it first. JPG, PNG, or WEBP.
      </p>

      {images.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-3">
          {images.map((url, i) => (
            <div
              key={url}
              className="w-[110px] overflow-hidden rounded-[var(--radius-md)] border border-border"
            >
              <div className="relative h-[110px] w-full bg-bg-muted">
                {brokenImages.has(url) ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center">
                    <ImageOffIcon className="size-5 text-[var(--color-error)]" />
                    <span className="text-[10px] text-text-muted">Failed to load</span>
                  </div>
                ) : (
                  <Image
                    src={url}
                    alt="Product"
                    fill
                    className="object-cover"
                    onError={() => setBrokenImages((prev) => new Set(prev).add(url))}
                  />
                )}
                {i === 0 && !brokenImages.has(url) && (
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">
                    Main
                  </span>
                )}
              </div>

              {/* Remove control lives in its own footer strip, outside the image itself. */}
              <button
                type="button"
                onClick={() => removeImage(url)}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 border-0 border-t border-border bg-[var(--color-bg)] py-1.5 text-xs text-[var(--color-error)] hover:bg-bg-subtle"
              >
                <Trash2Icon className="size-3.5" />
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border-2 border-dashed p-8 text-center transition-colors ${
          dragActive ? "border-accent bg-bg-subtle" : "border-border"
        }`}
      >
        <UploadCloudIcon className="size-8 text-text-muted" />
        <div>
          <p className="text-sm font-semibold">Drag and drop images here</p>
          <p className="text-sm text-text-muted">or</p>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? "Uploading..." : "Choose Files"}
        </Button>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          multiple
          disabled={uploading}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
      </div>
    </div>
  );
}
