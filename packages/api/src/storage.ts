import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_UPLOAD_BYTES = 25 * 1024 * 1024;
export const PRESIGN_PUT_TTL_SECONDS = 300;
export const PRESIGN_GET_TTL_SECONDS = 900;

export const ALLOWED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  ...ALLOWED_VIDEO_MIME_TYPES,
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

const VIDEO_MIME_SET = new Set<string>(ALLOWED_VIDEO_MIME_TYPES);

const MIME_TO_EXTENSIONS: Record<AllowedMimeType, readonly string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "application/pdf": [".pdf"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
  "video/quicktime": [".mov"],
};

export function getMaxBytesForMimeType(contentType: string): number {
  return VIDEO_MIME_SET.has(contentType.trim().toLowerCase())
    ? MAX_VIDEO_UPLOAD_BYTES
    : MAX_UPLOAD_BYTES;
}

const BLOCKED_EXTENSIONS = new Set([
  ".svg",
  ".html",
  ".htm",
  ".xhtml",
  ".js",
  ".mjs",
  ".cjs",
  ".php",
  ".sh",
  ".bat",
  ".exe",
]);

export class StorageScopeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageScopeError";
  }
}

export interface UploadValidationInput {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export type UploadValidationResult =
  | {
      ok: true;
      safeFileName: string;
      contentType: AllowedMimeType;
      sizeBytes: number;
    }
  | {
      ok: false;
      error: string;
    };

function extractExtension(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? "";
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === base.length - 1) {
    return "";
  }
  return base.slice(dotIdx).toLowerCase();
}

export function sanitizeFileName(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? "file";
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/-{2,}/g, "-")
    .replace(/^[.-]+/, "")
    .slice(0, 120);
  return cleaned || "file";
}

export function validateUploadRequest(
  input: UploadValidationInput,
): UploadValidationResult {
  const { fileName, contentType, sizeBytes } = input;

  if (!fileName || typeof fileName !== "string" || !fileName.trim()) {
    return { ok: false, error: "Nama file wajib diisi" };
  }

  if (fileName.includes("..") || fileName.includes("\0")) {
    return { ok: false, error: "Nama file tidak valid" };
  }

  const ext = extractExtension(fileName);
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: `Ekstensi file ${ext} tidak diizinkan demi keamanan`,
    };
  }

  const normalizedMime = contentType.trim().toLowerCase();
  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(normalizedMime)) {
    return {
      ok: false,
      error: "Tipe file harus JPG, PNG, WebP, PDF, atau video MP4/WebM/MOV",
    };
  }

  const validMime = normalizedMime as AllowedMimeType;
  const allowedExts = MIME_TO_EXTENSIONS[validMime];
  if (!ext || !allowedExts.includes(ext)) {
    return {
      ok: false,
      error:
        "Ekstensi file tidak cocok dengan tipe konten (hanya JPG, PNG, WebP, PDF, MP4, WebM, MOV)",
    };
  }

  if (
    typeof sizeBytes !== "number" ||
    !Number.isInteger(sizeBytes) ||
    sizeBytes <= 0
  ) {
    return { ok: false, error: "Ukuran file tidak valid" };
  }

  const maxBytes = getMaxBytesForMimeType(validMime);
  if (sizeBytes > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: VIDEO_MIME_SET.has(validMime)
        ? `Ukuran video melebihi batas maksimal ${maxMb} MB`
        : `Ukuran file melebihi batas maksimal ${maxMb} MB`,
    };
  }

  return {
    ok: true,
    safeFileName: sanitizeFileName(fileName),
    contentType: validMime,
    sizeBytes,
  };
}

export function buildScopedStorageKey(
  weddingId: string,
  folder: string,
  fileName: string,
): string {
  if (!weddingId || !/^[a-zA-Z0-9-]+$/.test(weddingId)) {
    throw new StorageScopeError("weddingId tidak valid");
  }
  if (!folder || !/^[a-zA-Z0-9_-]+$/.test(folder)) {
    throw new StorageScopeError("folder tidak valid");
  }
  const safeName = sanitizeFileName(fileName);
  return `weddings/${weddingId}/${folder}/${randomUUID()}-${safeName}`;
}

export function assertScopedStorageKey(weddingId: string, key: string): string {
  if (!weddingId || !/^[a-zA-Z0-9-]+$/.test(weddingId)) {
    throw new StorageScopeError("weddingId tidak valid");
  }
  if (!key || typeof key !== "string") {
    throw new StorageScopeError("Storage key wajib diisi");
  }
  if (
    key.includes("..") ||
    key.includes("\\") ||
    key.includes("\0") ||
    key.startsWith("/") ||
    /%2e|%2f|%5c/i.test(key)
  ) {
    throw new StorageScopeError("Storage key mengandung path traversal");
  }
  const expectedPrefix = `weddings/${weddingId}/`;
  if (!key.startsWith(expectedPrefix) || key.length <= expectedPrefix.length) {
    throw new StorageScopeError("Akses file lintas workspace ditolak");
  }
  return key;
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ENDPOINT?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET?.trim(),
  );
}

let cachedS3Client: S3Client | null = null;

function getS3Client(): { client: S3Client; bucket: string } {
  const endpoint = process.env.R2_ENDPOINT?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET?.trim();

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("Storage R2 belum dikonfigurasi");
  }

  if (!cachedS3Client) {
    cachedS3Client = new S3Client({
      region: process.env.R2_REGION?.trim() || "auto",
      endpoint,
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  return { client: cachedS3Client, bucket };
}

export async function createPresignedUploadUrl(params: {
  weddingId: string;
  folder: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}): Promise<{
  key: string;
  uploadUrl: string;
  expiresIn: number;
  maxBytes: number;
}> {
  const validated = validateUploadRequest({
    fileName: params.fileName,
    contentType: params.contentType,
    sizeBytes: params.sizeBytes,
  });
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  const key = buildScopedStorageKey(
    params.weddingId,
    params.folder,
    validated.safeFileName,
  );
  const { client, bucket } = getS3Client();

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: validated.contentType,
    ContentLength: validated.sizeBytes,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: PRESIGN_PUT_TTL_SECONDS,
  });

  return {
    key,
    uploadUrl,
    expiresIn: PRESIGN_PUT_TTL_SECONDS,
    maxBytes: getMaxBytesForMimeType(validated.contentType),
  };
}

export async function createPresignedDownloadUrl(params: {
  weddingId: string;
  key: string;
}): Promise<{
  key: string;
  downloadUrl: string;
  expiresIn: number;
}> {
  const safeKey = assertScopedStorageKey(params.weddingId, params.key);
  const { client, bucket } = getS3Client();

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: safeKey,
  });

  const downloadUrl = await getSignedUrl(client, command, {
    expiresIn: PRESIGN_GET_TTL_SECONDS,
  });

  return {
    key: safeKey,
    downloadUrl,
    expiresIn: PRESIGN_GET_TTL_SECONDS,
  };
}
