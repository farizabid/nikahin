"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, HeartHandshake, MessageCircle, X } from "lucide-react";
import { useGuestWorkspace } from "@/lib/guest-store";
import { formatIndoDate } from "@/lib/utils";

export function CoupleInviteModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { snapshot } = useGuestWorkspace();
  const [copied, setCopied] = useState(false);
  const [googleNotice, setGoogleNotice] = useState(false);

  const coupleName = `${snapshot.profile.partnerAName} & ${snapshot.profile.partnerBName}`;
  const inviteCode = snapshot.clientMigrationId.slice(0, 8).toUpperCase();
  const inviteUrl = `https://nikahin.app/invite/${inviteCode}`;
  const waMessage = encodeURIComponent(
    `Halo sayang! Yuk kelola tabungan, budget & persiapan pernikahan ${coupleName} bareng di Nikahin: ${inviteUrl}`,
  );
  const waHref = `https://wa.me/?text=${waMessage}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#101B30]/45 p-4 backdrop-blur-sm"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-modal-title"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-[28px] border border-brand-border-accent bg-white shadow-2xl"
          >
            {/* Stationery Invitation Header */}
            <div className="relative bg-brand-primary p-6 text-white">
              <div
                className="pointer-events-none absolute inset-3 rounded-[20px] border border-brand-accent-light/30"
                aria-hidden="true"
              />
              <div className="relative flex items-start justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-accent-light">
                  <HeartHandshake className="h-3.5 w-3.5" />
                  Kartu Undangan Pasangan
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup modal undangan pasangan"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/90 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative mt-4 text-center">
                <h2
                  id="invite-modal-title"
                  className="font-script text-4xl text-brand-accent-light"
                >
                  {coupleName}
                </h2>
                <p className="mt-1 text-xs text-white/75">
                  {snapshot.profile.isDateUnsure
                    ? "Ruang persiapan bersama"
                    : formatIndoDate(snapshot.profile.targetDate)}
                </p>
              </div>
            </div>

            {/* Body */}
            <div className="space-y-4 p-6">
              <p className="text-sm leading-relaxed text-ink-secondary">
                Saat ini datamu tersimpan lokal di mode tamu. Hubungkan akun
                Google 1-klik agar data sinkron otomatis dan kalian bisa
                mengelolanya berdua.
              </p>

              <button
                type="button"
                onClick={() => setGoogleNotice(true)}
                className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary shadow-sm transition-all hover:border-brand-accent"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.3 14.28A7.2 7.2 0 0 1 4.92 12c0-.79.14-1.56.38-2.28v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4.01-3.1Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4.01 3.1c.94-2.84 3.58-4.95 6.7-4.95Z"
                  />
                </svg>
                <span>Simpan dengan Google (1-Klik)</span>
              </button>

              {googleNotice && (
                <p className="rounded-xl bg-brand-accent-tint px-3.5 py-2 text-xs font-medium text-brand-accent-dark">
                  Snapshot lokal ({inviteCode}) siap dimigrasi otomatis begitu
                  koneksi Google OAuth server diaktifkan di Tahap 2.
                </p>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#0E8A7D] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-95 sm:text-sm"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Kirim via WA</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-brand-tint px-4 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint sm:text-sm"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-semantic-ok" />
                      <span>Tautan Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Salin Undangan</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
