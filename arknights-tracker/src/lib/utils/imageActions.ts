const FALLBACK_EXTS = [".webp", ".png", ".jpg", ".jpeg", ".gif"];
const EXT_REGEX = /\.(webp|png|jpe?g|gif)$/i;

export function getImageCandidateUrls(url: string): string[] {
  if (!url || url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("http://") || url.startsWith("https://")) {
    return url ? [url] : [];
  }
  const cleanUrl = url.split(/[?#]/)[0];
  const lastDot = cleanUrl.lastIndexOf(".");
  if (lastDot === -1) return [url];

  const base = cleanUrl.substring(0, lastDot);
  const currentExt = cleanUrl.substring(lastDot).toLowerCase();
  const suffix = url.substring(cleanUrl.length);

  const list = [url];
  for (const ext of FALLBACK_EXTS) {
    if (ext !== currentExt) {
      list.push(base + ext + suffix);
    }
  }
  return list;
}

export function resolveDownloadFilename(url: string, filename?: string, forceExt?: string): string {
  const isInline = url.startsWith("data:") || url.startsWith("blob:");
  const cleanUrl = isInline ? "" : url.split(/[?#]/)[0];
  const urlExtMatch = cleanUrl.match(EXT_REGEX);
  const targetExt = forceExt || (urlExtMatch ? `.${urlExtMatch[1].toLowerCase()}` : "");

  if (filename && filename.trim()) {
    const trimmed = filename.trim();
    const fileExtMatch = trimmed.match(EXT_REGEX);
    if (targetExt) {
      const base = fileExtMatch ? trimmed.slice(0, -fileExtMatch[0].length) : trimmed;
      return `${base}${targetExt}`;
    }
    return fileExtMatch ? trimmed : `${trimmed}.png`;
  }

  if (cleanUrl) {
    const segment = cleanUrl.split("/").pop() || "image";
    if (targetExt) {
      const segExtMatch = segment.match(EXT_REGEX);
      const base = segExtMatch ? segment.slice(0, -segExtMatch[0].length) : segment;
      return `${base}${targetExt}`;
    }
    return EXT_REGEX.test(segment) ? segment : `${segment}.png`;
  }

  return "image.png";
}

export async function fetchImageBlob(url: string): Promise<{ blob: Blob; resolvedUrl: string } | null> {
  const candidates = getImageCandidateUrls(url);
  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate);
      if (!response.ok) continue;
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("text/html")) continue;
      const blob = await response.blob();
      if (blob.size > 0) {
        return { blob, resolvedUrl: candidate };
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function blobToPng(blob: Blob): Promise<Blob> {
  if (blob.type === "image/png") return blob;

  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas 2D context unavailable");
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!pngBlob) {
    throw new Error("Failed to convert image to PNG");
  }
  return pngBlob;
}

export async function copyImageToClipboard(url: string): Promise<boolean> {
  if (!url || typeof navigator === "undefined" || !navigator.clipboard?.write) return false;
  try {
    const fetched = await fetchImageBlob(url);
    if (!fetched) return false;
    const pngBlob = await blobToPng(fetched.blob);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
    return true;
  } catch (err) {
    console.error("Failed to copy image:", err);
    return false;
  }
}

export async function downloadImage(url: string, filename?: string): Promise<boolean> {
  if (!url || typeof document === "undefined") return false;
  try {
    const fetched = await fetchImageBlob(url);
    if (fetched) {
      let downloadBlob = fetched.blob;
      let forceExt: string | undefined;
      if (fetched.blob.type !== "image/svg+xml") {
        try {
          downloadBlob = await blobToPng(fetched.blob);
          forceExt = ".png";
        } catch {
          downloadBlob = fetched.blob;
        }
      }
      const objectUrl = URL.createObjectURL(downloadBlob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = resolveDownloadFilename(fetched.resolvedUrl, filename, forceExt);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      return true;
    }
  } catch {
  }

  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = resolveDownloadFilename(url, filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch (err) {
    console.error("Failed to download image:", err);
    return false;
  }
}
