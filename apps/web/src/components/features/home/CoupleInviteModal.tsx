"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  HeartHandshake,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  Palette,
  RefreshCw,
  X,
} from "lucide-react";
import { useGuestWorkspace } from "@/lib/guest-store";
import { authClient } from "@/lib/auth-client";
import {
  ApiError,
  createWeddingInvite,
  getHealth,
  type HealthStatus,
  type WeddingInviteResponse,
} from "@/lib/api-client";
import { formatIndoDate } from "@/lib/utils";

function resolveAbsoluteInviteUrl(inviteUrl: string): string {
  if (/^https?:\/\//i.test(inviteUrl)) return inviteUrl;
  if (typeof window !== "undefined") {
    return `${window.location.origin}${inviteUrl.startsWith("/") ? "" : "/"}${inviteUrl}`;
  }
  return inviteUrl;
}

export function CoupleInviteModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    snapshot,
    mode,
    weddingId,
    memberCount,
    user,
    refreshFromServer,
    signOut,
  } = useGuestWorkspace();

  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<{ tone: "info" | "error"; text: string } | null>(
    null,
  );
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const healthFetchedRef = useRef(false);

  // Authenticated invite generation state
  const [inviteData, setInviteData] = useState<WeddingInviteResponse | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Guest email quick auth inside modal
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailTab, setEmailTab] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const coupleName = `${snapshot.profile.partnerAName} & ${snapshot.profile.partnerBName}`;

  const generateInvite = useCallback(async (activeWeddingId: string) => {
    setIsGenerating(true);
    setNotice(null);
    try {
      const res = await createWeddingInvite(activeWeddingId);
      setInviteData(res);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Gagal membuat tautan undangan. Silakan coba lagi.";
      setNotice({ tone: "error", text: msg });
    } finally {
      setIsGenerating(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    if (!healthFetchedRef.current) {
      healthFetchedRef.current = true;
      void getHealth().then((res) => {
        if (res) setHealth(res);
      });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (
      mode === "authenticated" &&
      weddingId &&
      memberCount < 2 &&
      !inviteData &&
      !isGenerating
    ) {
      void generateInvite(weddingId);
    }
  }, [open, mode, weddingId, memberCount, inviteData, isGenerating, generateInvite]);

  const fallbackCode = snapshot.clientMigrationId.slice(0, 8).toUpperCase();
  const displayCode = inviteData?.code ?? fallbackCode;
  const shareUrl = inviteData
    ? resolveAbsoluteInviteUrl(inviteData.inviteUrl)
    : resolveAbsoluteInviteUrl(`/invite/${fallbackCode}`);

  const waMessage = encodeURIComponent(
    `Halo sayang! Yuk kelola tabungan, budget & persiapan pernikahan ${coupleName} bareng di Nikahin: ${shareUrl}`,
  );
  const waHref = `https://wa.me/?text=${waMessage}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleGoogleConnect = async () => {
    if (isAuthLoading) return;
    setNotice(null);

    if (health && !health.dbConfigured) {
      setNotice({
        tone: "info",
        text: `Database server belum aktif. Data lokal (${fallbackCode}) tetap aman tersimpan di perangkatmu.`,
      });
      return;
    }

    if (health && !health.googleAuthConfigured) {
      setNotice({
        tone: "info",
        text: "Google OAuth belum diatur di server (.env). Kamu bisa simpan & sinkronkan ruang ini dengan email di bawah.",
      });
      setShowEmailForm(true);
      return;
    }

    setIsAuthLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/home",
      });
      if (res?.error) {
        setNotice({
          tone: "error",
          text:
            res.error.message ||
            "Gagal terhubung ke Google. Silakan coba pakai email.",
        });
      }
    } catch {
      setNotice({
        tone: "info",
        text: "Login Google belum tersedia di server ini. Gunakan email di bawah untuk menyimpan akun.",
      });
      setShowEmailForm(true);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleEmailConnect = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isAuthLoading) return;
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password.trim()) {
      setNotice({
        tone: "error",
        text: "Lengkapi email dan kata sandi terlebih dahulu.",
      });
      return;
    }

    if (emailTab === "signup" && password.length < 8) {
      setNotice({
        tone: "error",
        text: "Kata sandi minimal 8 karakter untuk mendaftar akun baru.",
      });
      return;
    }

    if (health && !health.dbConfigured) {
      setNotice({
        tone: "info",
        text: "Database server belum terhubung. Data tetap aman di Mode Tamu perangkat ini.",
      });
      return;
    }

    setIsAuthLoading(true);
    try {
      if (emailTab === "signup") {
        const res = await authClient.signUp.email({
          email: trimmedEmail,
          password,
          name: snapshot.profile.partnerAName || trimmedEmail.split("@")[0] || "Pasangan",
        });
        if (res?.error) {
          setNotice({
            tone: "error",
            text:
              res.error.message ||
              "Pendaftaran gagal. Coba masuk jika email sudah terdaftar.",
          });
          return;
        }
      } else {
        const res = await authClient.signIn.email({
          email: trimmedEmail,
          password,
        });
        if (res?.error) {
          setNotice({
            tone: "error",
            text: res.error.message || "Email atau kata sandi tidak sesuai.",
          });
          return;
        }
      }

      await refreshFromServer();
      setShowEmailForm(false);
      setPassword("");
    } catch {
      setNotice({
        tone: "info",
        text: "Server autentikasi belum tersedia saat ini. Datamu tetap aman di perangkat ini.",
      });
    } finally {
      setIsAuthLoading(false);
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
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#101B30]/45 p-4 backdrop-blur-sm"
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
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[28px] border border-brand-border-accent bg-white shadow-2xl"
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
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white/90 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent-light"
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
              {/* Quick Link to Konsep & Tema Acara inside Account Panel */}
              <Link
                href="/konsep"
                onClick={onClose}
                className="flex min-h-[54px] items-center justify-between gap-3 rounded-2xl border border-brand-primary/12 bg-canvas/80 px-4 py-3 transition-colors hover:border-brand-accent hover:bg-brand-accent-tint/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-primary text-brand-accent-light">
                    <Palette className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-brand-primary">
                      Konsep &amp; Tema Acara
                    </p>
                    <p className="truncate text-[11px] text-ink-secondary">
                      {snapshot.concept.themeTitle || "Atur palet warna, tema, & prioritas"}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </Link>

              {mode === "authenticated" && weddingId ? (
                <>
                  {/* Synced Account Status */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand-border-accent bg-brand-accent-tint/60 px-4 py-3">
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary">
                        <CheckCircle2 className="h-4 w-4 text-semantic-ok" />
                        <span>Tersinkronisasi · {memberCount}/2 Pasangan</span>
                      </p>
                      {user?.email && (
                        <p className="mt-0.5 truncate text-[11px] text-ink-secondary">
                          {user.email}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInviteData(null);
                        void signOut();
                      }}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-ink-secondary transition-colors hover:bg-white hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Keluar</span>
                    </button>
                  </div>

                  {memberCount >= 2 ? (
                    <div className="rounded-2xl border border-semantic-ok/25 bg-semantic-ok/10 p-4 text-center">
                      <p className="text-sm font-semibold text-brand-primary">
                        Ruang persiapan kalian sudah terhubung berdua!
                      </p>
                      <p className="mt-1 text-xs text-ink-secondary">
                        Semua perubahan tabungan, budget, vendor, dan konsep otomatis
                        sinkron antara kalian berdua.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm leading-relaxed text-ink-secondary">
                        Kirimkan tautan undangan khusus ini ke pasanganmu agar kalian
                        bisa mengelola tabungan, budget, dan vendor bersama.
                      </p>

                      {/* Invite Code Box */}
                      <div className="rounded-2xl border border-brand-primary/12 bg-brand-tint/50 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                            Kode Undangan Aktif
                          </span>
                          <button
                            type="button"
                            disabled={isGenerating}
                            onClick={() => void generateInvite(weddingId)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-brand-accent-dark transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${isGenerating ? "animate-spin" : ""}`}
                            />
                            <span>Buat Baru</span>
                          </button>
                        </div>

                        {isGenerating && !inviteData ? (
                          <div className="mt-2 flex items-center gap-2 text-xs text-ink-secondary">
                            <Loader2 className="h-4 w-4 animate-spin text-brand-accent-dark" />
                            <span>Menyiapkan tautan undangan aman...</span>
                          </div>
                        ) : (
                          <>
                            <p className="mt-1 font-mono text-base font-bold tracking-wider text-brand-primary">
                              {displayCode}
                            </p>
                            {inviteData?.expiresAt && (
                              <p className="mt-0.5 text-[11px] text-ink-muted">
                                Berlaku hingga {formatIndoDate(inviteData.expiresAt)}
                              </p>
                            )}
                          </>
                        )}
                      </div>

                      {notice && (
                        <p
                          role="alert"
                          className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                            notice.tone === "error"
                              ? "bg-[#FFF1F2] text-[#BE123C]"
                              : "bg-brand-accent-tint text-brand-accent-dark"
                          }`}
                        >
                          {notice.text}
                        </p>
                      )}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#0E8A7D] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:text-sm"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>Kirim via WA</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopy()}
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-brand-tint px-4 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:text-sm"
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
                    </>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    Saat ini datamu tersimpan lokal di mode tamu. Hubungkan akun
                    agar data tersinkron otomatis ke cloud dan kalian bisa membuat
                    tautan undangan pasangan.
                  </p>

                  <button
                    type="button"
                    disabled={isAuthLoading}
                    onClick={() => void handleGoogleConnect()}
                    className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary shadow-sm transition-all hover:border-brand-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-60"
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

                  <button
                    type="button"
                    onClick={() => {
                      setShowEmailForm((prev) => !prev);
                      setNotice(null);
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-tint/70 px-4 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  >
                    <Mail className="h-4 w-4 text-brand-accent-dark" />
                    <span>
                      {showEmailForm
                        ? "Sembunyikan form email"
                        : "Simpan / Masuk dengan Email"}
                    </span>
                  </button>

                  {showEmailForm && (
                    <form
                      onSubmit={(e) => void handleEmailConnect(e)}
                      className="space-y-3 rounded-2xl border border-brand-primary/10 bg-brand-tint/40 p-4"
                    >
                      <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1">
                        <button
                          type="button"
                          onClick={() => setEmailTab("signup")}
                          className={`min-h-[38px] rounded-lg text-xs font-semibold ${
                            emailTab === "signup"
                              ? "bg-brand-primary text-white"
                              : "text-ink-secondary"
                          }`}
                        >
                          Daftar Baru
                        </button>
                        <button
                          type="button"
                          onClick={() => setEmailTab("signin")}
                          className={`min-h-[38px] rounded-lg text-xs font-semibold ${
                            emailTab === "signin"
                              ? "bg-brand-primary text-white"
                              : "text-ink-secondary"
                          }`}
                        >
                          Sudah Punya Akun
                        </button>
                      </div>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@contoh.id"
                        aria-label="Email akun"
                        className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                      />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          emailTab === "signup"
                            ? "Kata sandi (min. 8 karakter)"
                            : "Kata sandi"
                        }
                        aria-label="Kata sandi"
                        className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isAuthLoading}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 text-xs font-semibold text-white hover:bg-brand-primary-soft disabled:opacity-60"
                      >
                        {isAuthLoading && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-accent-light" />
                        )}
                        <span>
                          {emailTab === "signup"
                            ? "Buat Akun & Migrasi Data Tamu"
                            : "Masuk & Sinkronkan"}
                        </span>
                      </button>
                    </form>
                  )}

                  {notice && (
                    <p
                      role="alert"
                      className={`rounded-xl px-3.5 py-2 text-xs font-medium leading-relaxed ${
                        notice.tone === "error"
                          ? "bg-[#FFF1F2] text-[#BE123C]"
                          : "bg-brand-accent-tint text-brand-accent-dark"
                      }`}
                    >
                      {notice.text}
                    </p>
                  )}

                  {inviteData ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#0E8A7D] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:text-sm"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>Kirim via WA</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopy()}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-brand-tint px-4 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:text-sm"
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
                  ) : (
                    <p className="rounded-2xl border border-brand-border-subtle bg-brand-tint/60 px-4 py-3 text-center text-xs leading-relaxed text-ink-secondary">
                      Masuk atau daftar akun di atas terlebih dahulu untuk membuat tautan undangan aktif bagi pasanganmu.
                    </p>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
