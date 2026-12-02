"use client";

import { useEffect, useRef } from "react";
import { httpClient } from "@/core/http/http-client";

const maxBytes = 1024 * 1024;
const maxImages = 8;
const maxSourceBytes = 20 * maxBytes;
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const uploadedImage = /\/uploads\/sharing\/[0-9a-f]{32}\.(?:jpg|png|webp)/g;

async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to prepare the image.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.84, 0.66, 0.48]) {
      const image = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality)
      );
      if (image && imageTypes.has(image.type) && image.size <= maxBytes)
        return image;
    }
    throw new Error(
      "This image is too large after compression. Choose a smaller image."
    );
  } finally {
    bitmap.close();
  }
}

async function uploadImage(file: File): Promise<string> {
  const image = await compressImage(file);
  const extension =
    image.type === "image/webp"
      ? "webp"
      : image.type === "image/png"
        ? "png"
        : "jpg";
  const form = new FormData();
  form.set("file", image, `image.${extension}`);
  const { data } = await httpClient.post<{ url: string }>(
    "/api/v1/sharing/images",
    form
  );
  return data.url;
}

export function clipboardImage(clipboard: DataTransfer): File | undefined {
  return (
    Array.from(clipboard.files).find((file) =>
      file.type.startsWith("image/")
    ) ??
    Array.from(clipboard.items)
      .find((item) => item.type.startsWith("image/"))
      ?.getAsFile() ??
    undefined
  );
}

export function useComposerImages() {
  const assets = useRef(new Map<string, { file: File; uploaded?: string }>());

  useEffect(() => {
    const staged = assets.current;
    return () => {
      for (const url of staged.keys()) URL.revokeObjectURL(url);
      staged.clear();
    };
  }, []);

  function stage(file: File): string {
    if (!imageTypes.has(file.type))
      throw new Error("Choose a JPEG, PNG, or WebP image.");
    if (file.size === 0 || file.size > maxSourceBytes)
      throw new Error("Choose a non-empty image under 20 MiB.");
    const url = URL.createObjectURL(file);
    assets.current.set(url, { file });
    return url;
  }

  async function resolve(cover: string, markdown = "") {
    const alreadyUploaded = new Set(
      `${cover}\n${markdown}`.match(uploadedImage) ?? []
    );
    const used = [...assets.current].filter(
      ([url]) => cover === url || markdown.includes(url)
    );
    if (alreadyUploaded.size + used.length > maxImages)
      throw new Error(
        "Use up to 8 uploaded images per article, including the cover."
      );

    let coverImageUrl = cover;
    let bodyMarkdown = markdown;
    for (const [url, asset] of used) {
      asset.uploaded ??= await uploadImage(asset.file);
      if (coverImageUrl === url) coverImageUrl = asset.uploaded;
      bodyMarkdown = bodyMarkdown.replaceAll(url, asset.uploaded);
    }
    return { coverImageUrl: coverImageUrl || null, bodyMarkdown };
  }

  return { stage, resolve };
}
