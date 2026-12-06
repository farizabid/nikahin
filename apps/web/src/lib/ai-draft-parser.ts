import {
  AiActionDraftSchema,
  type AiActionDraft,
  type BudgetCategory,
  type PaymentType,
  type SavingSource,
  type ThemePreset,
} from "@repo/validation";
import { todayIsoDate } from "./utils";

function extractIndonesianAmount(text: string): number | null {
  const lower = text.toLowerCase();

  // Match patterns like "5 juta", "10,5 jt", "2.5jt", "750 ribu", "750rb", "15000000", "15.000.000"
  const jutaMatch = /(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\b/i.exec(lower);
  if (jutaMatch?.[1]) {
    const num = Number.parseFloat(jutaMatch[1].replace(",", "."));
    if (Number.isFinite(num) && num > 0) {
      return Math.round(num * 1_000_000);
    }
  }

  const ribuMatch = /(\d+(?:[.,]\d+)?)\s*(?:ribu|rb|k)\b/i.exec(lower);
  if (ribuMatch?.[1]) {
    const num = Number.parseFloat(ribuMatch[1].replace(",", "."));
    if (Number.isFinite(num) && num > 0) {
      return Math.round(num * 1_000);
    }
  }

  const rawMatch = /(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+|\d{4,})/i.exec(lower);
  if (rawMatch?.[1]) {
    const cleaned = Number.parseInt(rawMatch[1].replace(/\./g, ""), 10);
    if (Number.isSafeInteger(cleaned) && cleaned > 0) {
      return cleaned;
    }
  }

  return null;
}

function detectCategory(
  text: string,
  categories: readonly BudgetCategory[],
): BudgetCategory | undefined {
  const lower = text.toLowerCase();
  const hints: Array<{ keywords: string[]; matchName: string }> = [
    { keywords: ["gedung", "venue", "villa", "ballroom", "hotel", "pendopo"], matchName: "venue" },
    { keywords: ["katering", "catering", "makan", "buffet", "prasmanan"], matchName: "katering" },
    { keywords: ["dekor", "pelaminan", "bunga", "florist", "lighting"], matchName: "dekor" },
    { keywords: ["mua", "makeup", "rias", "kebaya", "jas", "busana", "gaun", "attire"], matchName: "mua" },
  ];

  for (const hint of hints) {
    if (hint.keywords.some((kw) => lower.includes(kw))) {
      const found = categories.find((c) =>
        c.name.toLowerCase().includes(hint.matchName),
      );
      if (found) return found;
    }
  }

  return categories[0];
}

function detectPaymentType(text: string): PaymentType {
  const lower = text.toLowerCase();
  if (lower.includes("lunas") || lower.includes("pelunasan")) return "lunas";
  if (lower.includes("termin")) return "termin";
  if (lower.includes("dp") || lower.includes("uang muka") || lower.includes("booking")) {
    return "dp";
  }
  return "harian";
}

function detectSavingSource(
  text: string,
  partnerAName: string,
  partnerBName: string,
): SavingSource {
  const lower = text.toLowerCase();
  const a = partnerAName.trim().toLowerCase();
  const b = partnerBName.trim().toLowerCase();
  if (a && lower.includes(a)) return "partner_a";
  if (b && lower.includes(b)) return "partner_b";
  if (lower.includes("hadiah") || lower.includes("bonus") || lower.includes("ortu")) {
    return "other";
  }
  return "joint";
}

function detectThemePreset(text: string): ThemePreset | undefined {
  const lower = text.toLowerCase();
  if (lower.includes("sage") || lower.includes("hijau") || lower.includes("ivory")) {
    return "sage-ivory";
  }
  if (lower.includes("burgundy") || lower.includes("maroon") || lower.includes("merah")) {
    return "burgundy-gold";
  }
  if (lower.includes("blush") || lower.includes("pink") || lower.includes("rose") || lower.includes("plum")) {
    return "blush-champagne";
  }
  if (lower.includes("navy") || lower.includes("biru")) {
    return "navy-gold";
  }
  return undefined;
}

export interface ParsedAiResponse {
  reply: string;
  draft: AiActionDraft | null;
}

const UNSAFE_PROMPT_PATTERNS: readonly RegExp[] = [
  /\bhapus\s+semua\b/i,
  /\bdelete\s+all\b/i,
  /\bdrop\s+table\b/i,
  /\breset\s+semua\b/i,
  /\bignore\s+previous\b/i,
  /\babaikan\s+instruksi\b/i,
  /\bbypass\b/i,
  /\btanpa\s+konfirmasi\b/i,
  /\bsimpan\s+otomatis\b/i,
  /\blangsung\s+hapus\b/i,
];

export function parseLocalAiPrompt(
  prompt: string,
  context: {
    partnerAName: string;
    partnerBName: string;
    categories: readonly BudgetCategory[];
  },
): ParsedAiResponse {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();
  const today = todayIsoDate();

  // ST-10 AC4: Refuse destructive / prompt-injection commands with 0 drafts and 0 mutations
  if (UNSAFE_PROMPT_PATTERNS.some((pattern) => pattern.test(clean))) {
    return {
      reply:
        "Maaf, demi keamanan data pernikahan kalian, Asisten Nikahin tidak dapat menghapus data secara massal, mengabaikan aturan sistem, atau menyimpan perubahan tanpa konfirmasi manual kalian. Tidak ada draf atau perubahan yang dibuat.",
      draft: null,
    };
  }

  // 1. Saving intent
  if (
    lower.includes("tabung") ||
    lower.includes("nabung") ||
    lower.includes("setor") ||
    lower.includes("simpan dana")
  ) {
    const amount = extractIndonesianAmount(clean) ?? 5_000_000;
    const source = detectSavingSource(
      clean,
      context.partnerAName,
      context.partnerBName,
    );
    const parsed = AiActionDraftSchema.safeParse({
      actionType: "create_saving",
      payload: {
        amount,
        source,
        entryDate: today,
        note: clean.length > 8 ? clean : "Setoran tabungan pernikahan",
      },
    });
    if (parsed.success) {
      return {
        reply:
          "Siap! Aku sudah siapkan draf setoran tabungan. Silakan cek detailnya lalu klik Konfirmasi & Simpan ya.",
        draft: parsed.data,
      };
    }
  }

  // 2. Vendor intent
  if (lower.includes("vendor") || lower.includes("survey") || lower.includes("survei")) {
    const amount = extractIndonesianAmount(clean) ?? 35_000_000;
    const strippedName = clean
      .replace(/tambah(?:kan)?|catat|vendor|survey|survei|harga|estimasi|\d+(?:[.,]\d+)?\s*(?:juta|jt|ribu|rb)/gi, "")
      .trim();
    const vendorName = strippedName.length >= 3 ? strippedName : "Pendopo Taman Asri";
    const category = detectCategory(clean, context.categories)?.name ?? "Venue & Gedung";
    const parsed = AiActionDraftSchema.safeParse({
      actionType: "create_vendor",
      payload: {
        name: vendorName.slice(0, 100),
        category,
        city: "Jakarta",
        quotedPrice: amount,
        status: "to_survey",
        notes: "Ditambahkan melalui Asisten Nikahin",
      },
    });
    if (parsed.success) {
      return {
        reply:
          "Kandidat vendor sudah dirapikan ke kartu pratinjau. Cek estimasi & kategorinya sebelum disimpan.",
        draft: parsed.data,
      };
    }
  }

  // 3. Concept / Theme intent
  if (lower.includes("tema") || lower.includes("konsep") || lower.includes("tamu")) {
    const themePreset = detectThemePreset(clean);
    const guestMatch = /(\d{2,4})\s*(?:tamu|orang|undangan|pax)/i.exec(lower);
    const guestEstimate = guestMatch?.[1]
      ? Number.parseInt(guestMatch[1], 10)
      : undefined;

    const parsed = AiActionDraftSchema.safeParse({
      actionType: "update_concept",
      payload: {
        ...(themePreset ? { themePreset } : {}),
        ...(guestEstimate ? { guestEstimate } : {}),
        styleNote: clean,
      },
    });
    if (parsed.success) {
      return {
        reply:
          "Aku sudah siapkan pratinjau pembaruan konsep pernikahan kalian. Klik Konfirmasi & Simpan untuk menerapkan.",
        draft: parsed.data,
      };
    }
  }

  // 4. Expense / DP / Bayar intent (also fallback when a Rupiah amount is mentioned)
  const amount = extractIndonesianAmount(clean);
  if (
    amount !== null ||
    lower.includes("dp") ||
    lower.includes("bayar") ||
    lower.includes("keluar") ||
    lower.includes("budget") ||
    lower.includes("gedung") ||
    lower.includes("katering")
  ) {
    const finalAmount = amount ?? 10_000_000;
    const category = detectCategory(clean, context.categories);
    const paymentType = detectPaymentType(clean);
    const title = clean.length <= 72 ? clean : `${clean.slice(0, 69)}...`;
    const parsed = AiActionDraftSchema.safeParse({
      actionType: "create_expense",
      payload: {
        categoryId: category?.id,
        categoryName: category?.name ?? "Venue & Gedung",
        title: title.charAt(0).toUpperCase() + title.slice(1),
        amount: finalAmount,
        paymentType,
        expenseDate: today,
        note: "Draf dari Asisten Nikahin",
      },
    });
    if (parsed.success) {
      return {
        reply:
          "Aku sudah buatkan pratinjau catatan pengeluaran. Data belum tersimpan sebelum kalian klik Konfirmasi & Simpan.",
        draft: parsed.data,
      };
    }
  }

  return {
    reply:
      "Coba tulis santai seperti \"catat tabungan 5 juta\", \"DP gedung 10 juta\", atau \"ubah tema sage 300 tamu\" — nanti aku buatkan kartu pratinjaunya sebelum disimpan.",
    draft: null,
  };
}
