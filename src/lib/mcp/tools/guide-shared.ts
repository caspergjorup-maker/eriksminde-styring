import { GUIDE_MIMES } from "@/lib/farm-guides";

export const GUIDE_CATEGORIES = ["generelt", "maskine", "bygning", "forsyning", "mark"] as const;

export const GUIDE_MIME_EXTENSIONS: Record<(typeof GUIDE_MIMES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

export function guideMediaTypeFor(mime: string): "video" | "image" {
  return mime.startsWith("video/") ? "video" : "image";
}

/** Decode base64 (also accepts a `data:…;base64,` prefix) without Node-only Buffer APIs. */
export function decodeBase64(input: string): Uint8Array {
  const raw = input.replace(/^data:[^,]*base64,/, "").replace(/\s+/g, "");
  if (!raw) throw new Error("Filen er tom.");
  if (raw.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw))
    throw new Error("Filen er ikke gyldig base64.");
  const bin = atob(raw);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
