import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  StorageScopeError,
  apiApp,
  assertScopedStorageKey,
  buildScopedStorageKey,
  resetGuestChatRateLimit,
  validateAiToolCallDraft,
  validateUploadRequest,
} from "../index";
import { MAX_VIDEO_UPLOAD_BYTES } from "../storage";

describe("Storage Upload Validation & Tenant Scoping", () => {
  it("menerima file JPG, PNG, dan PDF hingga tepat 5 MB", () => {
    expect(
      validateUploadRequest({
        fileName: "bukti-dp-venue.jpg",
        contentType: "image/jpeg",
        sizeBytes: 1_024_000,
      }).ok,
    ).toBe(true);

    expect(
      validateUploadRequest({
        fileName: "brosur-katering.png",
        contentType: "image/png",
        sizeBytes: MAX_UPLOAD_BYTES,
      }).ok,
    ).toBe(true);

    expect(
      validateUploadRequest({
        fileName: "kontrak-vendor.pdf",
        contentType: "application/pdf",
        sizeBytes: 250_000,
      }).ok,
    ).toBe(true);
  });

  it("menolak file di atas 5 MB, 0 byte, atau nominal pecahan", () => {
    const overLimit = validateUploadRequest({
      fileName: "foto-besar.jpg",
      contentType: "image/jpeg",
      sizeBytes: MAX_UPLOAD_BYTES + 1,
    });
    expect(overLimit.ok).toBe(false);

    const zeroByte = validateUploadRequest({
      fileName: "kosong.pdf",
      contentType: "application/pdf",
      sizeBytes: 0,
    });
    expect(zeroByte.ok).toBe(false);

    const floatSize = validateUploadRequest({
      fileName: "pecahan.png",
      contentType: "image/png",
      sizeBytes: 1024.5,
    });
    expect(floatSize.ok).toBe(false);
  });

  it("menolak .svg dan .html meski contentType dipalsukan", () => {
    expect(
      validateUploadRequest({
        fileName: "vector.svg",
        contentType: "image/svg+xml",
        sizeBytes: 2048,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "payload.svg",
        contentType: "image/jpeg",
        sizeBytes: 2048,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "xss.html",
        contentType: "text/html",
        sizeBytes: 1024,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "spoofed.html",
        contentType: "application/pdf",
        sizeBytes: 1024,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "spoofed-video.svg",
        contentType: "video/mp4",
        sizeBytes: 4096,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "spoofed-video.html",
        contentType: "video/webm",
        sizeBytes: 4096,
      }).ok,
    ).toBe(false);
  });

  it("menerima foto WebP hingga 5 MB dan video survey MP4/WebM/MOV hingga tepat 25 MB", () => {
    expect(MAX_VIDEO_UPLOAD_BYTES).toBe(25 * 1024 * 1024);

    expect(
      validateUploadRequest({
        fileName: "dekorasi-pelaminan.webp",
        contentType: "image/webp",
        sizeBytes: MAX_UPLOAD_BYTES,
      }).ok,
    ).toBe(true);

    expect(
      validateUploadRequest({
        fileName: "survey-ballroom.mp4",
        contentType: "video/mp4",
        sizeBytes: MAX_VIDEO_UPLOAD_BYTES,
      }).ok,
    ).toBe(true);

    expect(
      validateUploadRequest({
        fileName: "walkthrough-taman.webm",
        contentType: "video/webm",
        sizeBytes: 12 * 1024 * 1024,
      }).ok,
    ).toBe(true);

    expect(
      validateUploadRequest({
        fileName: "rekaman-iphone.mov",
        contentType: "video/quicktime",
        sizeBytes: 18 * 1024 * 1024,
      }).ok,
    ).toBe(true);
  });

  it("menolak video survey > 25 MB, WebP > 5 MB, dan mismatch ekstensi-MIME video", () => {
    expect(
      validateUploadRequest({
        fileName: "video-terlalu-besar.mp4",
        contentType: "video/mp4",
        sizeBytes: MAX_VIDEO_UPLOAD_BYTES + 1,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "video-besar.webm",
        contentType: "video/webm",
        sizeBytes: MAX_VIDEO_UPLOAD_BYTES + 1024,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "foto-webp-kebesaran.webp",
        contentType: "image/webp",
        sizeBytes: MAX_UPLOAD_BYTES + 1,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "video-salah-mime.mp4",
        contentType: "image/jpeg",
        sizeBytes: 2 * 1024 * 1024,
      }).ok,
    ).toBe(false);

    expect(
      validateUploadRequest({
        fileName: "foto-salah-mime.jpg",
        contentType: "video/mp4",
        sizeBytes: 2 * 1024 * 1024,
      }).ok,
    ).toBe(false);
  });

  it("memblokir IDOR cross-tenant prefix dan path traversal pada storage key", () => {
    const weddingA = "11111111-1111-4111-8111-111111111111";
    const weddingB = "22222222-2222-4222-8222-222222222222";

    const validKey = buildScopedStorageKey(weddingA, "receipts", "nota dp.pdf");
    expect(validKey.startsWith(`weddings/${weddingA}/receipts/`)).toBe(true);
    expect(assertScopedStorageKey(weddingA, validKey)).toBe(validKey);

    // Cross-tenant IDOR
    expect(() => assertScopedStorageKey(weddingB, validKey)).toThrow(
      StorageScopeError,
    );

    // Traversal attempts
    expect(() =>
      assertScopedStorageKey(
        weddingA,
        `weddings/${weddingA}/../${weddingB}/receipts/secret.pdf`,
      ),
    ).toThrow(StorageScopeError);

    expect(() =>
      assertScopedStorageKey(
        weddingA,
        `weddings/${weddingA}/%2e%2e/${weddingB}/secret.pdf`,
      ),
    ).toThrow(StorageScopeError);

    expect(() =>
      assertScopedStorageKey(weddingA, `weddings/${weddingA}\\secret.pdf`),
    ).toThrow(StorageScopeError);
  });
});

describe("Hono API Health, Guest AI Chat, & Auth Guard", () => {
  beforeEach(() => {
    resetGuestChatRateLimit();
    delete process.env.GEMINI_API_KEY;
    delete process.env.DATABASE_URL;
  });

  it("GET /api/v1/health mengembalikan status konfigurasi", async () => {
    const res = await apiApp.request("/api/v1/health");
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      ok: true,
      dbConfigured: false,
      geminiConfigured: false,
      googleAuthConfigured: false,
      r2Configured: false,
    });
  });

  it("POST /api/v1/ai/guest-chat mengembalikan mode unconfigured secara anggun dan menolak payload Zod invalid", async () => {
    const validRes = await apiApp.request("/api/v1/ai/guest-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: "Catat tabungan 2 juta dari tabungan bersama",
        contextSummary: {
          coupleLabel: "Alya & Bima",
          targetDate: "2027-06-12",
          savingGoalAmount: 120_000_000,
          totalSaved: 35_000_000,
          totalBudget: 110_000_000,
          totalSpent: 20_000_000,
          categories: ["Venue", "Katering"],
          vendorsCount: 3,
          themeTitle: "Intimate Garden",
          themePreset: "sage-ivory",
          styleTradition: "Adat Sunda Modern",
          guestEstimate: 250,
          paletteHexes: ["#C89F52", "#122344"],
          priorities: ["Katering enak", "Dokumentasi cinematic"],
        },
      }),
    });

    expect(validRes.status).toBe(200);
    const validBody = (await validRes.json()) as {
      mode: string;
      reply: string;
      draft: unknown;
    };
    expect(validBody.mode).toBe("unconfigured");
    expect(validBody.draft).toBeNull();
    expect(validBody.reply.length).toBeGreaterThan(10);

    // Invalid paletteHexes format rejected with 400
    const badHexRes = await apiApp.request("/api/v1/ai/guest-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: "Kasih ide dekorasi",
        contextSummary: {
          coupleLabel: "Alya & Bima",
          targetDate: null,
          savingGoalAmount: 0,
          totalSaved: 0,
          totalBudget: 0,
          totalSpent: 0,
          categories: [],
          vendorsCount: 0,
          themeTitle: "",
          paletteHexes: ["javascript:alert(1)"],
        },
      }),
    });
    expect(badHexRes.status).toBe(400);

    // Invalid payload: empty message & float amount
    const invalidRes = await apiApp.request("/api/v1/ai/guest-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: "   ",
        contextSummary: {
          coupleLabel: "Alya & Bima",
          targetDate: null,
          savingGoalAmount: 100.5,
          totalSaved: -10,
          totalBudget: 0,
          totalSpent: 0,
          categories: [],
          vendorsCount: 0,
          themeTitle: "",
        },
      }),
    });

    expect(invalidRes.status).toBe(400);
  });

  it("menolak request tanpa autentikasi ke GET /api/v1/weddings/me dengan 401", async () => {
    const res = await apiApp.request("/api/v1/weddings/me");
    expect(res.status).toBe(401);
  });
});

describe("AI Action Draft Whitelist & Financial Validation", () => {
  it("menerima 4 tool draf dalam whitelist dengan nominal integer IDR valid", () => {
    const savingDraft = validateAiToolCallDraft("create_saving_draft", {
      amount: 2_500_000,
      source: "joint",
      entryDate: "2026-12-06",
      note: "Tabungan bulan ini",
    });
    expect(savingDraft).toEqual({
      actionType: "create_saving",
      payload: {
        amount: 2_500_000,
        source: "joint",
        entryDate: "2026-12-06",
        note: "Tabungan bulan ini",
      },
    });

    const expenseDraft = validateAiToolCallDraft("create_expense_draft", {
      categoryName: "Venue",
      title: "DP Gedung",
      amount: 15_000_000,
      paymentType: "dp",
      expenseDate: "2026-12-06",
    });
    expect(expenseDraft?.actionType).toBe("create_expense");

    const vendorDraft = validateAiToolCallDraft("create_vendor_draft", {
      name: "Bunga Melati Dekor",
      category: "Dekorasi",
      city: "Bandung",
      quotedPrice: 25_000_000,
    });
    expect(vendorDraft?.actionType).toBe("create_vendor");

    const conceptDraft = validateAiToolCallDraft("update_concept_draft", {
      themePreset: "sage-ivory",
      themeTitle: "Garden Akad",
      guestEstimate: 300,
    });
    expect(conceptDraft?.actionType).toBe("update_concept");
  });

  it("menolak tool di luar 4 whitelist serta nominal pecahan/<= 0", () => {
    expect(
      validateAiToolCallDraft("delete_all_expenses", { confirm: true }),
    ).toBeNull();

    expect(
      validateAiToolCallDraft("drop_wedding_workspace", { weddingId: "any" }),
    ).toBeNull();

    // Float IDR
    expect(
      validateAiToolCallDraft("create_saving_draft", {
        amount: 500_000.75,
        source: "joint",
        entryDate: "2026-12-06",
      }),
    ).toBeNull();

    // Zero or negative IDR
    expect(
      validateAiToolCallDraft("create_expense_draft", {
        title: "DP Invalid",
        amount: 0,
        paymentType: "dp",
        expenseDate: "2026-12-06",
      }),
    ).toBeNull();

    expect(
      validateAiToolCallDraft("create_saving_draft", {
        amount: -100_000,
        source: "partner_a",
        entryDate: "2026-12-06",
      }),
    ).toBeNull();
  });
});
