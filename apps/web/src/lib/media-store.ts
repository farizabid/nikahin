import type { VendorMediaKind } from "@repo/validation";

const DB_NAME = "nikahin-media-v1";
const DB_VERSION = 1;
const STORE_NAME = "files";

export const MAX_IMAGE_OR_PDF_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
export const MAX_SURVEY_MEDIA_PER_VENDOR = 5;

export const SURVEY_MEDIA_ACCEPT =
  "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,application/pdf";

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

const MIME_SPEC: Record<
  string,
  { kind: VendorMediaKind; exts: readonly string[]; maxBytes: number }
> = {
  "image/jpeg": {
    kind: "image",
    exts: [".jpg", ".jpeg"],
    maxBytes: MAX_IMAGE_OR_PDF_BYTES,
  },
  "image/png": {
    kind: "image",
    exts: [".png"],
    maxBytes: MAX_IMAGE_OR_PDF_BYTES,
  },
  "image/webp": {
    kind: "image",
    exts: [".webp"],
    maxBytes: MAX_IMAGE_OR_PDF_BYTES,
  },
  "application/pdf": {
    kind: "pdf",
    exts: [".pdf"],
    maxBytes: MAX_IMAGE_OR_PDF_BYTES,
  },
  "video/mp4": {
    kind: "video",
    exts: [".mp4"],
    maxBytes: MAX_VIDEO_BYTES,
  },
  "video/webm": {
    kind: "video",
    exts: [".webm"],
    maxBytes: MAX_VIDEO_BYTES,
  },
  "video/quicktime": {
    kind: "video",
    exts: [".mov"],
    maxBytes: MAX_VIDEO_BYTES,
  },
};

const EXT_TO_FALLBACK_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

function extractExtension(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? "";
  const dotIdx = base.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === base.length - 1) return "";
  return base.slice(dotIdx).toLowerCase();
}

export type SurveyMediaValidationResult =
  | { ok: true; kind: VendorMediaKind; mimeType: string }
  | { ok: false; error: string };

export function validateSurveyMediaFile(
  file: File,
): SurveyMediaValidationResult {
  const fileName = file.name?.trim() ?? "";
  if (!fileName) {
    return { ok: false, error: "Nama file tidak valid." };
  }

  if (fileName.includes("..") || fileName.includes("\0")) {
    return { ok: false, error: "Nama file mengandung karakter tidak aman." };
  }

  const ext = extractExtension(fileName);
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: `File berekstensi ${ext} diblokir demi keamanan. Gunakan JPG, PNG, WebP, MP4, WebM, MOV, atau PDF.`,
    };
  }

  const rawMime = (file.type || "").trim().toLowerCase();
  const resolvedMime = rawMime || EXT_TO_FALLBACK_MIME[ext] || "";
  const spec = MIME_SPEC[resolvedMime];

  if (!spec) {
    return {
      ok: false,
      error:
        "Format file belum didukung. Gunakan foto (JPG/PNG/WebP), video (MP4/WebM/MOV), atau brosur PDF.",
    };
  }

  if (!ext || !spec.exts.includes(ext)) {
    return {
      ok: false,
      error: `Ekstensi file (${ext || "tanpa ekstensi"}) tidak cocok dengan tipe file ${resolvedMime}.`,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: "File kosong dan tidak dapat diunggah." };
  }

  if (file.size > spec.maxBytes) {
    const limitLabel = spec.kind === "video" ? "25 MB" : "5 MB";
    const kindLabel =
      spec.kind === "video"
        ? "Video survey"
        : spec.kind === "pdf"
          ? "File PDF"
          : "Foto survey";
    return {
      ok: false,
      error: `${kindLabel} terlalu besar. Batas maksimal ${limitLabel}.`,
    };
  }

  return { ok: true, kind: spec.kind, mimeType: resolvedMime };
}

export function formatMediaSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

export async function saveLocalMediaFile(
  id: string,
  file: File,
): Promise<boolean> {
  if (!id || !file) return false;
  const db = await openMediaDb();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(file, id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getLocalMediaUrl(id: string): Promise<string | null> {
  if (!id || typeof window === "undefined" || typeof URL === "undefined") {
    return null;
  }
  const db = await openMediaDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);

      req.onsuccess = () => {
        const value: unknown = req.result;
        if (value instanceof Blob) {
          resolve(URL.createObjectURL(value));
          return;
        }
        if (
          value &&
          typeof value === "object" &&
          "blob" in value &&
          (value as { blob?: unknown }).blob instanceof Blob
        ) {
          resolve(URL.createObjectURL((value as { blob: Blob }).blob));
          return;
        }
        resolve(null);
      };

      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteLocalMediaFile(id: string): Promise<void> {
  if (!id) return;
  const db = await openMediaDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Helper opsional: coba presign & upload file ke R2 bila user authenticated dan R2 aktif.
 * Jika R2 belum dikonfigurasi atau gagal jaringan, kembalikan null agar caller fallback mulus ke IndexedDB lokal.
 */
export async function tryPresignedR2Upload(
  weddingId: string,
  file: File,
  mimeType: string,
  folder: "vendor-surveys" | "receipts" = "vendor-surveys",
): Promise<{ storageKey: string } | null> {
  if (typeof window === "undefined" || !weddingId) return null;
  try {
    const presignRes = await fetch(
      `/api/v1/weddings/${encodeURIComponent(weddingId)}/uploads/presign`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folder,
          fileName: file.name,
          contentType: mimeType,
          sizeBytes: file.size,
        }),
      },
    );
    if (!presignRes.ok) return null;

    const presignData = (await presignRes.json()) as {
      key?: string;
      uploadUrl?: string;
    };
    if (!presignData.key || !presignData.uploadUrl) return null;

    const putRes = await fetch(presignData.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: file,
    });
    if (!putRes.ok) return null;

    return { storageKey: presignData.key };
  } catch {
    return null;
  }
}

/**
 * Helper opsional: ambil presigned GET download URL dari R2 untuk media yang memiliki storageKey.
 */
export async function tryPresignedR2DownloadUrl(
  weddingId: string,
  storageKey: string,
): Promise<string | null> {
  if (typeof window === "undefined" || !weddingId || !storageKey) return null;
  try {
    const res = await fetch(
      `/api/v1/weddings/${encodeURIComponent(weddingId)}/uploads/download`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: storageKey }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { downloadUrl?: string };
    return data.downloadUrl ?? null;
  } catch {
    return null;
  }
}
