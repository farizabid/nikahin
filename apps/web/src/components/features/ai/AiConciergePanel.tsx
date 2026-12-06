"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  PencilLine,
  Send,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import type { AiActionDraft } from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import { parseLocalAiPrompt } from "@/lib/ai-draft-parser";
import { formatIDR, formatIndoDate, cn } from "@/lib/utils";
import { getThemeMeta } from "@/lib/themes";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  draft?: AiActionDraft | null;
  draftStatus?: "pending" | "confirmed" | "edited";
  sourcePrompt?: string;
}

const SUGGESTION_PROMPTS = [
  "Catat tabungan 5 juta",
  "DP gedung 10 juta",
  "Ubah tema sage 300 tamu",
] as const;

const SOURCE_LABELS: Record<string, string> = {
  partner_a: "Pasangan A",
  partner_b: "Pasangan B",
  joint: "Tabungan Bersama",
  other: "Lainnya",
};

const PAYMENT_LABELS: Record<string, string> = {
  dp: "DP / Uang Muka",
  termin: "Termin",
  lunas: "Pelunasan",
  harian: "Pengeluaran Harian",
};

export function AiConciergePanel({
  compact = false,
  onAfterConfirm,
}: {
  compact?: boolean;
  onAfterConfirm?: () => void;
}) {
  const { snapshot, applyAiDraft } = useGuestWorkspace();
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Halo! Ceritakan saja santai — misal \"catat tabungan 5 juta\" atau \"DP gedung 10 juta\". Aku siapkan kartu pratinjaunya dulu sebelum disimpan.",
    },
  ]);

  const sendPrompt = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const parsed = parseLocalAiPrompt(trimmed, {
      partnerAName: snapshot.profile.partnerAName,
      partnerBName: snapshot.profile.partnerBName,
      categories: snapshot.budgetCategories,
    });

    const assistantTurn: ChatTurn = {
      id: `a_${Date.now() + 1}`,
      role: "assistant",
      content: parsed.reply,
      draft: parsed.draft,
      draftStatus: parsed.draft ? "pending" : undefined,
      sourcePrompt: trimmed,
    };

    setTurns((prev) => [...prev, userTurn, assistantTurn]);
    setInput("");
  };

  const handleConfirmDraft = (turnId: string, draft: AiActionDraft) => {
    const result = applyAiDraft(draft);
    setTurns((prev) => [
      ...prev.map((turn) =>
        turn.id === turnId
          ? { ...turn, draftStatus: "confirmed" as const }
          : turn,
      ),
      {
        id: `c_${Date.now()}`,
        role: "assistant",
        content: result.summary,
      },
    ]);
    if (result.ok) {
      onAfterConfirm?.();
    }
  };

  const handleEditDraft = (turnId: string, originalPrompt?: string) => {
    setTurns((prev) =>
      prev.map((turn) =>
        turn.id === turnId
          ? { ...turn, draftStatus: "edited" as const }
          : turn,
      ),
    );
    if (originalPrompt) {
      setInput(originalPrompt);
    }
  };

  return (
    <div className={cn("flex h-full flex-col", compact ? "gap-3" : "gap-4")}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-primary to-brand-primary-soft text-brand-accent-light shadow-jewel">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-serif text-xl font-semibold leading-tight text-brand-primary">
              Asisten Nikahin
            </h2>
            <p className="text-[11px] font-medium text-ink-secondary">
              Bantu catat · wajib konfirmasi
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent-tint px-2.5 py-1 text-[11px] font-semibold text-brand-accent-dark">
          <ShieldCheck className="h-3 w-3" />
          Pratinjau Aman
        </span>
      </div>

      {/* Quick Chips */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTION_PROMPTS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => sendPrompt(chip)}
            className="min-h-[36px] rounded-full border border-brand-border-accent bg-white/85 px-3 py-1 text-xs font-medium text-brand-primary transition-colors hover:bg-brand-accent-tint"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Conversation Stream */}
      <div
        className={cn(
          "flex-1 space-y-3 overflow-y-auto pr-1",
          compact ? "max-h-[46vh]" : "max-h-[380px]",
        )}
      >
        <AnimatePresence initial={false}>
          {turns.map((turn) => (
            <motion.div
              key={turn.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className={cn(
                "flex flex-col gap-2",
                turn.role === "user" ? "items-end" : "items-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm",
                  turn.role === "user"
                    ? "rounded-br-md bg-brand-primary text-white"
                    : "rounded-bl-md bg-brand-tint/80 text-ink-primary",
                )}
              >
                {turn.content}
              </div>

              {/* Mandatory Human-in-the-Loop Preview Card */}
              {turn.draft && (
                <div className="w-full rounded-2xl border border-brand-accent/40 bg-white p-3.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-brand-accent-tint px-2.5 py-0.5 text-[11px] font-semibold text-brand-accent-dark">
                      {turn.draft.actionType === "create_saving" &&
                        "Draf Setoran Tabungan"}
                      {turn.draft.actionType === "create_expense" &&
                        "Draf Pengeluaran Budget"}
                      {turn.draft.actionType === "create_vendor" &&
                        "Draf Kandidat Vendor"}
                      {turn.draft.actionType === "update_concept" &&
                        "Draf Konsep & Tema"}
                    </span>
                    {turn.draftStatus === "confirmed" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-semantic-ok">
                        <Check className="h-3.5 w-3.5" />
                        Tersimpan
                      </span>
                    )}
                    {turn.draftStatus === "edited" && (
                      <span className="text-[11px] font-medium text-ink-muted">
                        Dibatalkan untuk diubah
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 space-y-1.5 text-xs">
                    {turn.draft.actionType === "create_saving" && (
                      <>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">Nominal</span>
                          <span className="font-semibold text-brand-primary tabular-nums">
                            {formatIDR(turn.draft.payload.amount)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">Sumber</span>
                          <span className="font-medium text-ink-primary">
                            {SOURCE_LABELS[turn.draft.payload.source] ??
                              turn.draft.payload.source}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">Tanggal</span>
                          <span className="font-medium text-ink-primary">
                            {formatIndoDate(turn.draft.payload.entryDate)}
                          </span>
                        </div>
                      </>
                    )}

                    {turn.draft.actionType === "create_expense" && (
                      <>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">Judul</span>
                          <span className="text-right font-semibold text-brand-primary">
                            {turn.draft.payload.title}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">Nominal</span>
                          <span className="font-semibold text-brand-primary tabular-nums">
                            {formatIDR(turn.draft.payload.amount)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">
                            Kategori &amp; Jenis
                          </span>
                          <span className="text-right font-medium text-ink-primary">
                            {turn.draft.payload.categoryName ?? "Venue"} ·{" "}
                            {PAYMENT_LABELS[turn.draft.payload.paymentType] ??
                              turn.draft.payload.paymentType}
                          </span>
                        </div>
                      </>
                    )}

                    {turn.draft.actionType === "create_vendor" && (
                      <>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">Vendor</span>
                          <span className="font-semibold text-brand-primary">
                            {turn.draft.payload.name}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">Estimasi</span>
                          <span className="font-semibold text-brand-primary tabular-nums">
                            {formatIDR(turn.draft.payload.quotedPrice)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-ink-secondary">Kategori</span>
                          <span className="font-medium text-ink-primary">
                            {turn.draft.payload.category}
                          </span>
                        </div>
                      </>
                    )}

                    {turn.draft.actionType === "update_concept" && (
                      <>
                        {turn.draft.payload.themePreset && (
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-ink-secondary">Tema</span>
                            <span className="font-semibold text-brand-primary">
                              {getThemeMeta(turn.draft.payload.themePreset).name}
                            </span>
                          </div>
                        )}
                        {turn.draft.payload.guestEstimate !== undefined && (
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-ink-secondary">
                              Estimasi Tamu
                            </span>
                            <span className="font-semibold text-brand-primary tabular-nums">
                              {turn.draft.payload.guestEstimate} tamu
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {turn.draftStatus === "pending" && turn.draft && (
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (turn.draft) {
                            handleConfirmDraft(turn.id, turn.draft);
                          }
                        }}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-soft"
                      >
                        <Check className="h-3.5 w-3.5 text-brand-accent-light" />
                        <span>Konfirmasi &amp; Simpan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleEditDraft(turn.id, turn.sourcePrompt)
                        }
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-brand-primary/15 px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-brand-tint hover:text-brand-primary"
                      >
                        <PencilLine className="h-3.5 w-3.5" />
                        <span>Ubah</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="flex items-center gap-2 rounded-2xl border border-brand-primary/15 bg-white p-1.5 shadow-sm focus-within:border-brand-accent"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ketik mis. catat tabungan 5 juta..."
          aria-label="Tulis pesan untuk Asisten Nikahin"
          className="min-h-[40px] flex-1 bg-transparent px-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Kirim pesan ke Asisten Nikahin"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-brand-accent-light transition-colors hover:bg-brand-primary-soft"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
