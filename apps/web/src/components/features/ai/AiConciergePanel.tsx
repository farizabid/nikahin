"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Loader2,
  PencilLine,
  Send,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { AiActionDraftSchema, type AiActionDraft } from "@repo/validation";
import { useGuestWorkspace, type RemoteAiMessage } from "@/lib/guest-store";
import { parseLocalAiPrompt } from "@/lib/ai-draft-parser";
import {
  ApiError,
  cancelAiDraft,
  confirmAiDraft,
  sendAuthenticatedAiChat,
  sendGuestAiChat,
} from "@/lib/api-client";
import { formatIDR, formatIndoDate, cn } from "@/lib/utils";
import { getThemeMeta } from "@/lib/themes";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  draft?: AiActionDraft | null;
  serverDraftId?: string | null;
  draftStatus?: "pending" | "confirming" | "confirmed" | "cancelled" | "edited";
  sourcePrompt?: string;
  engine?: "gemini" | "local";
}

const WELCOME_TURN: ChatTurn = {
  id: "welcome",
  role: "assistant",
  content:
    'Halo! Ceritakan saja santai — misal "catat tabungan 5 juta" atau "DP gedung 10 juta". Aku siapkan kartu pratinjaunya dulu sebelum disimpan.',
};

function mapRemoteMessagesToTurns(messages: RemoteAiMessage[]): ChatTurn[] {
  return messages.map((msg, idx) => {
    const safeDraft = msg.draft
      ? parseSafeAiDraft({
          actionType: msg.draft.actionType,
          payload: msg.draft.payload,
        })
      : null;

    const prevMsg = idx > 0 ? messages[idx - 1] : null;
    const sourcePrompt =
      msg.role === "assistant" && prevMsg?.role === "user"
        ? prevMsg.content
        : undefined;

    return {
      id: msg.id,
      role: msg.role,
      content: msg.content,
      draft: safeDraft,
      serverDraftId: safeDraft && msg.draft?.id ? msg.draft.id : null,
      draftStatus: safeDraft && msg.draft ? msg.draft.status : undefined,
      sourcePrompt,
      engine: msg.role === "assistant" ? "gemini" : undefined,
    };
  });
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

const CONFIRM_SUMMARY_LABELS: Record<AiActionDraft["actionType"], string> = {
  create_saving: "Setoran tabungan berhasil dicatat!",
  create_expense: "Pengeluaran berhasil dicatat ke budget!",
  create_vendor: "Vendor baru berhasil masuk daftar survey!",
  update_concept: "Konsep pernikahan berhasil diperbarui!",
};

function parseSafeAiDraft(raw: unknown): AiActionDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const validated = AiActionDraftSchema.safeParse(raw);
  return validated.success ? validated.data : null;
}

export function AiConciergePanel({
  compact = false,
  onAfterConfirm,
}: {
  compact?: boolean;
  onAfterConfirm?: () => void;
}) {
  const {
    snapshot,
    mode,
    weddingId,
    remoteAiMessages,
    savingsSummary,
    budgetSummary,
    applyAiDraft,
    setThemePreset,
    refreshFromServer,
  } = useGuestWorkspace();

  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [activeEngine, setActiveEngine] = useState<"gemini" | "local" | null>(
    null,
  );
  const [remainingQuota, setRemainingQuota] = useState<number | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>(() =>
    mode === "authenticated" && remoteAiMessages.length > 0
      ? mapRemoteMessagesToTurns(remoteAiMessages)
      : [WELCOME_TURN],
  );

  const prevModeRef = useRef(mode);
  const streamRef = useRef<HTMLDivElement>(null);

  // Hydrate authenticated AI chat history from remoteAiMessages (GAP-03)
  useEffect(() => {
    if (prevModeRef.current === "authenticated" && mode === "guest") {
      setTurns([WELCOME_TURN]);
      setActiveEngine(null);
      setRemainingQuota(null);
    }
    prevModeRef.current = mode;

    if (mode !== "authenticated" || remoteAiMessages.length === 0) return;

    setTurns((prev) => {
      const isDefaultOrEmpty =
        prev.length === 0 || (prev.length === 1 && prev[0]?.id === "welcome");
      if (!isDefaultOrEmpty) return prev;
      return mapRemoteMessagesToTurns(remoteAiMessages);
    });
    setActiveEngine((prev) => prev ?? "gemini");
  }, [mode, remoteAiMessages]);

  useEffect(() => {
    const el = streamRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns, isSending]);

  const buildLocalFallbackTurn = (trimmed: string): ChatTurn => {
    const parsed = parseLocalAiPrompt(trimmed, {
      partnerAName: snapshot.profile.partnerAName,
      partnerBName: snapshot.profile.partnerBName,
      categories: snapshot.budgetCategories,
    });

    setActiveEngine("local");
    return {
      id: `a_${Date.now() + 1}`,
      role: "assistant",
      content: parsed.reply,
      draft: parsed.draft,
      serverDraftId: null,
      draftStatus: parsed.draft ? "pending" : undefined,
      sourcePrompt: trimmed,
      engine: "local",
    };
  };

  const sendPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const historyForGuest = turns
      .filter((t) => t.id !== "welcome")
      .slice(-10)
      .map((t) => ({ role: t.role, content: t.content }));

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    setTurns((prev) => [...prev, userTurn]);
    setInput("");
    setIsSending(true);

    try {
      if (mode === "authenticated" && weddingId) {
        const res = await sendAuthenticatedAiChat(weddingId, trimmed);
        if (typeof res.remainingQuota === "number") {
          setRemainingQuota(res.remainingQuota);
        }

        if (res.mode === "gemini") {
          const safeDraft = res.draft
            ? parseSafeAiDraft({
                actionType: res.draft.actionType,
                payload: res.draft.payload,
              })
            : null;
          setActiveEngine("gemini");
          setTurns((prev) => [
            ...prev,
            {
              id: res.messageId || `a_${Date.now() + 1}`,
              role: "assistant",
              content: res.reply,
              draft: safeDraft,
              serverDraftId: safeDraft && res.draft?.id ? res.draft.id : null,
              draftStatus: safeDraft ? "pending" : undefined,
              sourcePrompt: trimmed,
              engine: "gemini",
            },
          ]);
          void refreshFromServer();
          return;
        }

        // If quota is exhausted on server, respect the server message directly
        if (res.mode === "error" && res.remainingQuota === 0) {
          setActiveEngine("gemini");
          setTurns((prev) => [
            ...prev,
            {
              id: `a_${Date.now() + 1}`,
              role: "assistant",
              content:
                res.reply ||
                "Kuota harian Asisten AI (50 pesan/hari) sudah tercapai. Coba lagi besok ya!",
              engine: "gemini",
            },
          ]);
          return;
        }

        // Otherwise fallback smoothly to local parser
        setTurns((prev) => [...prev, buildLocalFallbackTurn(trimmed)]);
        return;
      }

      // Guest Mode: call real Gemini guest endpoint first, fallback smoothly to local parser
      const contextSummary = {
        coupleLabel: `${snapshot.profile.partnerAName} & ${snapshot.profile.partnerBName}`,
        targetDate: snapshot.profile.isDateUnsure
          ? null
          : snapshot.profile.targetDate,
        savingGoalAmount: snapshot.savingGoalAmount,
        totalSaved: savingsSummary.totalSaved,
        totalBudget: budgetSummary.totalAllocated,
        totalSpent: budgetSummary.totalSpent,
        categories: snapshot.budgetCategories.map((c) => c.name),
        vendorsCount: snapshot.vendors.length,
        themeTitle: snapshot.concept.themeTitle,
        themePreset: snapshot.concept.themePreset,
        styleTradition: snapshot.concept.styleNote,
        guestEstimate: snapshot.concept.guestEstimate,
        paletteHexes: snapshot.concept.paletteHexes ?? [],
        priorities: snapshot.concept.priorities ?? [],
      };

      const res = await sendGuestAiChat({
        message: trimmed,
        contextSummary,
        history: historyForGuest,
      });

      if (res.mode === "gemini") {
        const safeDraft = parseSafeAiDraft(res.draft);
        setActiveEngine("gemini");
        setTurns((prev) => [
          ...prev,
          {
            id: `a_${Date.now() + 1}`,
            role: "assistant",
            content: res.reply,
            draft: safeDraft,
            serverDraftId: null,
            draftStatus: safeDraft ? "pending" : undefined,
            sourcePrompt: trimmed,
            engine: "gemini",
          },
        ]);
        return;
      }

      setTurns((prev) => [...prev, buildLocalFallbackTurn(trimmed)]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setTurns((prev) => [
          ...prev,
          {
            id: `a_${Date.now() + 1}`,
            role: "assistant",
            content:
              err.message ||
              "Batas pesan AI sementara tercapai. Tunggu sebentar lalu coba lagi ya.",
          },
        ]);
        return;
      }
      setTurns((prev) => [...prev, buildLocalFallbackTurn(trimmed)]);
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirmDraft = async (
    turnId: string,
    draft: AiActionDraft,
    serverDraftId?: string | null,
  ) => {
    // Authenticated server draft: MUST confirm via server transaction endpoint
    if (mode === "authenticated" && weddingId && serverDraftId) {
      setTurns((prev) =>
        prev.map((turn) =>
          turn.id === turnId
            ? { ...turn, draftStatus: "confirming" as const }
            : turn,
        ),
      );

      try {
        await confirmAiDraft(weddingId, serverDraftId);
        if (
          draft.actionType === "update_concept" &&
          draft.payload.themePreset
        ) {
          setThemePreset(draft.payload.themePreset);
        }
        await refreshFromServer();
        setTurns((prev) => [
          ...prev.map((turn) =>
            turn.id === turnId
              ? { ...turn, draftStatus: "confirmed" as const }
              : turn,
          ),
          {
            id: `c_${Date.now()}`,
            role: "assistant",
            content: CONFIRM_SUMMARY_LABELS[draft.actionType],
          },
        ]);
        onAfterConfirm?.();
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : "Gagal menyimpan draf ke server. Coba konfirmasi lagi.";
        setTurns((prev) => [
          ...prev.map((turn) =>
            turn.id === turnId
              ? { ...turn, draftStatus: "pending" as const }
              : turn,
          ),
          {
            id: `e_${Date.now()}`,
            role: "assistant",
            content: msg,
          },
        ]);
      }
      return;
    }

    // Guest mode or local fallback draft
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

  const handleEditDraft = (
    turnId: string,
    originalPrompt?: string,
    serverDraftId?: string | null,
  ) => {
    if (mode === "authenticated" && weddingId && serverDraftId) {
      void cancelAiDraft(weddingId, serverDraftId)
        .then(() => refreshFromServer())
        .catch(() => {
          // Best-effort cancel
        });
    }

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
      <div className="flex flex-wrap items-center justify-between gap-2">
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
        <div className="flex flex-wrap items-center gap-1.5">
          {activeEngine === "gemini" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-brand-border-accent bg-white px-2.5 py-1 text-[10px] font-semibold text-brand-primary shadow-sm">
              <Sparkles className="h-3 w-3 text-brand-accent-dark" />
              Gemini AI
              {remainingQuota !== null ? ` · ${remainingQuota}` : ""}
            </span>
          )}
          {activeEngine === "local" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-1 text-[10px] font-semibold text-ink-secondary">
              Mode Lokal
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent-tint px-2.5 py-1 text-[11px] font-semibold text-brand-accent-dark">
            <ShieldCheck className="h-3 w-3" />
            Pratinjau Aman
          </span>
        </div>
      </div>

      {/* Quick Chips */}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTION_PROMPTS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isSending}
            onClick={() => void sendPrompt(chip)}
            className="min-h-[38px] rounded-full border border-brand-border-accent bg-white/85 px-3 py-1 text-xs font-medium text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Conversation Stream */}
      <div
        ref={streamRef}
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
                  "max-w-[92%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm",
                  turn.role === "user"
                    ? "rounded-br-md bg-brand-primary text-white"
                    : "rounded-bl-md bg-brand-tint/80 text-ink-primary",
                )}
              >
                {turn.content}
              </div>

              {/* Mandatory Human-in-the-Loop Preview Card (0 Auto-Mutation) */}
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
                    {turn.draftStatus === "cancelled" && (
                      <span className="text-[11px] font-medium text-ink-muted">
                        Dibatalkan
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
                        {turn.draft.payload.note && (
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-ink-secondary">Catatan</span>
                            <span className="text-right font-medium text-ink-primary">
                              {turn.draft.payload.note}
                            </span>
                          </div>
                        )}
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
                            {turn.draft.payload.city
                              ? ` · ${turn.draft.payload.city}`
                              : ""}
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
                        {turn.draft.payload.themeTitle && (
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-ink-secondary">Judul</span>
                            <span className="text-right font-semibold text-brand-primary">
                              {turn.draft.payload.themeTitle}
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

                  {(turn.draftStatus === "pending" ||
                    turn.draftStatus === "confirming") &&
                    turn.draft && (
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={turn.draftStatus === "confirming"}
                          onClick={() => {
                            if (turn.draft) {
                              void handleConfirmDraft(
                                turn.id,
                                turn.draft,
                                turn.serverDraftId,
                              );
                            }
                          }}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-65"
                        >
                          {turn.draftStatus === "confirming" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-accent-light" />
                          ) : (
                            <Check className="h-3.5 w-3.5 text-brand-accent-light" />
                          )}
                          <span>
                            {turn.draftStatus === "confirming"
                              ? "Menyimpan..."
                              : "Konfirmasi & Simpan"}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={turn.draftStatus === "confirming"}
                          onClick={() =>
                            handleEditDraft(
                              turn.id,
                              turn.sourcePrompt,
                              turn.serverDraftId,
                            )
                          }
                          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-brand-primary/15 px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-brand-tint hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-50"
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

        {isSending && (
          <div className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-brand-tint/70 px-3.5 py-2.5 text-xs text-ink-secondary">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-accent-dark" />
            <span>Asisten Nikahin sedang menyusun jawaban...</span>
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="flex items-center gap-2 rounded-2xl border border-brand-primary/15 bg-white p-1.5 shadow-sm focus-within:border-brand-accent"
      >
        <input
          type="text"
          value={input}
          disabled={isSending}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ketik mis. catat tabungan 5 juta..."
          aria-label="Tulis pesan untuk Asisten Nikahin"
          className="min-h-[44px] flex-1 bg-transparent px-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          aria-label="Kirim pesan ke Asisten Nikahin"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-brand-accent-light transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-50"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>
    </div>
  );
}
