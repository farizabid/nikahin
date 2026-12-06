"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import {
  ApiError,
  acceptWeddingInvite,
  getHealth,
  type HealthStatus,
} from "@/lib/api-client";
import { useGuestWorkspace } from "@/lib/guest-store";

export default function AcceptInvitePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { user, refreshFromServer } = useGuestWorkspace();

  const rawCode = typeof params?.code === "string" ? decodeURIComponent(params.code) : "";
  const inviteCode = rawCode.trim();

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedInUser, setSignedInUser] = useState<{
    name?: string | null;
    email?: string | null;
  } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    tone: "error" | "info" | "success";
    text: string;
  } | null>(null);
  const [accepted, setAccepted] = useState(false);
  const autoAcceptRanRef = useRef(false);
  const activeUser = user ?? signedInUser;

  const formatAcceptInviteError = useCallback((err: unknown): string => {
    if (err instanceof ApiError) {
      if (err.status === 404) {
        return "Kode undangan tidak ditemukan. Periksa kembali tautan atau kode dari pasanganmu.";
      }
      if (err.status === 409) {
        return "Ruang pernikahan ini sudah penuh (maksimal 2 pasangan).";
      }
      if (err.status === 410) {
        return "Kode undangan sudah kedaluwarsa atau sudah terpakai. Minta pasanganmu membuat tautan baru.";
      }
      if (err.status === 401) {
        return "Silakan masuk ke akun terlebih dahulu sebelum menerima undangan.";
      }
      return err.message;
    }
    return "Gagal memproses undangan. Silakan coba lagi.";
  }, []);

  const acceptAndRedirect = useCallback(async () => {
    if (!inviteCode) return;
    await acceptWeddingInvite(inviteCode);
    await refreshFromServer();
    setAccepted(true);
    setStatusMessage({
      tone: "success",
      text: "Selamat! Kamu berhasil bergabung ke ruang persiapan pernikahan kalian.",
    });
    window.setTimeout(() => {
      router.push("/home");
    }, 1000);
  }, [inviteCode, refreshFromServer, router]);

  useEffect(() => {
    void getHealth().then((res) => {
      if (res) setHealth(res);
    });
  }, []);

  const handleGoogleSignIn = async () => {
    if (isBusy) return;
    setStatusMessage(null);

    if (health && !health.dbConfigured) {
      setStatusMessage({
        tone: "info",
        text: "Database server belum aktif di lingkungan ini. Undangan kolaborasi memerlukan koneksi database.",
      });
      return;
    }

    if (health && !health.googleAuthConfigured) {
      setStatusMessage({
        tone: "info",
        text: "Google OAuth belum diaktifkan di server (.env). Silakan masuk atau daftar dengan email di bawah.",
      });
      return;
    }

    setIsBusy(true);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: `/invite/${encodeURIComponent(inviteCode)}?autoAccept=1`,
      });
      if (res?.error) {
        setStatusMessage({
          tone: "error",
          text: res.error.message || "Gagal memulai login Google.",
        });
      }
    } catch {
      setStatusMessage({
        tone: "info",
        text: "Login Google belum tersedia. Silakan gunakan formulir email di bawah.",
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBusy) return;
    setStatusMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password.trim()) {
      setStatusMessage({
        tone: "error",
        text: "Lengkapi email dan kata sandi terlebih dahulu.",
      });
      return;
    }

    if (authTab === "signup" && password.length < 8) {
      setStatusMessage({
        tone: "error",
        text: "Kata sandi minimal 8 karakter.",
      });
      return;
    }

    if (health && !health.dbConfigured) {
      setStatusMessage({
        tone: "info",
        text: "Database server belum aktif. Kamu tetap bisa mencoba Nikahin di Mode Tamu lewat Beranda.",
      });
      return;
    }

    setIsBusy(true);
    try {
      if (authTab === "signup") {
        const res = await authClient.signUp.email({
          email: trimmedEmail,
          password,
          name: name.trim() || trimmedEmail.split("@")[0] || "Pasangan",
        });
        if (res?.error) {
          setStatusMessage({
            tone: "error",
            text: res.error.message || "Pendaftaran gagal. Cek kembali emailmu.",
          });
          return;
        }
      } else {
        const res = await authClient.signIn.email({
          email: trimmedEmail,
          password,
        });
        if (res?.error) {
          setStatusMessage({
            tone: "error",
            text: res.error.message || "Email atau kata sandi tidak sesuai.",
          });
          return;
        }
      }

      setSignedInUser({
        name: authTab === "signup" ? name.trim() || trimmedEmail.split("@")[0] : null,
        email: trimmedEmail,
      });
      setPassword("");

      // CRITICAL ST-01 AC2: ALWAYS call acceptWeddingInvite BEFORE refreshFromServer
      await acceptAndRedirect();
    } catch (err) {
      setStatusMessage({
        tone: "error",
        text: formatAcceptInviteError(err),
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleAcceptInvite = useCallback(async () => {
    if (isBusy || !inviteCode) return;
    setIsBusy(true);
    setStatusMessage(null);

    try {
      await acceptAndRedirect();
    } catch (err) {
      setStatusMessage({
        tone: "error",
        text: formatAcceptInviteError(err),
      });
    } finally {
      setIsBusy(false);
    }
  }, [acceptAndRedirect, formatAcceptInviteError, inviteCode, isBusy]);

  // Auto-accept invite immediately after Google OAuth callback when ?autoAccept=1 is present
  useEffect(() => {
    if (typeof window === "undefined") return;
    const shouldAutoAccept =
      new URLSearchParams(window.location.search).get("autoAccept") === "1";
    if (
      !shouldAutoAccept ||
      !user ||
      !inviteCode ||
      accepted ||
      isBusy ||
      autoAcceptRanRef.current
    ) {
      return;
    }
    autoAcceptRanRef.current = true;
    void handleAcceptInvite();
  }, [accepted, handleAcceptInvite, inviteCode, isBusy, user]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-4 py-10">
      <div
        className="pointer-events-none fixed inset-0 opacity-85"
        style={{
          background:
            "radial-gradient(60% 42% at 15% 0%, var(--brand-tint), transparent 68%), radial-gradient(48% 38% at 90% 8%, var(--brand-accent-tint), transparent 72%)",
        }}
        aria-hidden="true"
      />

      <motion.main
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-[32px] border border-brand-border-accent bg-white shadow-spatial"
      >
        {/* Stationery Card Header */}
        <div className="relative bg-brand-primary px-6 py-7 text-center text-white">
          <div
            className="pointer-events-none absolute inset-3 rounded-[22px] border border-brand-accent-light/30"
            aria-hidden="true"
          />
          <div className="relative flex flex-col items-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-accent-light">
              <HeartHandshake className="h-3.5 w-3.5" />
              Undangan Ruang Pernikahan
            </span>
            <h1 className="mt-4 font-serif text-3xl font-semibold text-white">
              Gabung bersama pasanganmu
            </h1>
            <p className="mt-1.5 text-xs text-white/75">
              Kelola tabungan, budget, vendor &amp; konsep dalam satu ruang tenang
            </p>
            {inviteCode && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-brand-accent-light/40 bg-white/10 px-4 py-1.5 font-mono text-xs font-semibold tracking-widest text-brand-accent-light">
                KODE: {inviteCode}
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 p-6">
          {!inviteCode ? (
            <div className="rounded-2xl bg-[#FFF1F2] p-4 text-center text-sm text-[#BE123C]">
              <ShieldAlert className="mx-auto mb-2 h-6 w-6" />
              Kode undangan tidak ditemukan pada tautan ini.
            </div>
          ) : accepted ? (
            <div className="space-y-3 rounded-2xl bg-semantic-ok/10 p-5 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-semantic-ok" />
              <p className="font-serif text-2xl font-semibold text-brand-primary">
                Berhasil Bergabung!
              </p>
              <p className="text-xs text-ink-secondary">
                Mengalihkan ke Beranda ruang persiapan kalian...
              </p>
              <Link
                href="/home"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-white"
              >
                <span>Buka Beranda Sekarang</span>
                <ArrowRight className="h-4 w-4 text-brand-accent-light" />
              </Link>
            </div>
          ) : activeUser ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-brand-primary/10 bg-brand-tint/60 p-4 text-center">
                <p className="text-xs font-medium text-ink-secondary">
                  Masuk sebagai
                </p>
                <p className="mt-0.5 text-sm font-semibold text-brand-primary">
                  {activeUser.name || activeUser.email}
                </p>
                {activeUser.email && activeUser.name && (
                  <p className="text-xs text-ink-muted">{activeUser.email}</p>
                )}
              </div>

              {statusMessage && (
                <p
                  role="alert"
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-medium leading-relaxed ${
                    statusMessage.tone === "error"
                      ? "bg-[#FFF1F2] text-[#BE123C]"
                      : statusMessage.tone === "success"
                        ? "bg-semantic-ok/12 text-semantic-ok"
                        : "bg-brand-accent-tint text-brand-accent-dark"
                  }`}
                >
                  {statusMessage.text}
                </p>
              )}

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleAcceptInvite()}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-primary px-5 text-sm font-semibold text-white shadow-spatial-soft transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:opacity-60"
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-brand-accent-light" />
                ) : (
                  <HeartHandshake className="h-4 w-4 text-brand-accent-light" />
                )}
                <span>Terima Undangan &amp; Gabung</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-center text-xs leading-relaxed text-ink-secondary sm:text-sm">
                Masuk atau buat akun singkat terlebih dahulu untuk bergabung ke ruang
                persiapan pasanganmu.
              </p>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleGoogleSignIn()}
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
                <span>Lanjut dengan Google (1-Klik)</span>
              </button>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-brand-primary/10" />
                <span className="text-xs font-medium text-ink-muted">
                  atau pakai email
                </span>
                <span className="h-px flex-1 bg-brand-primary/10" />
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-brand-tint p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("signup");
                    setStatusMessage(null);
                  }}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold ${
                    authTab === "signup"
                      ? "bg-white text-brand-primary shadow-sm"
                      : "text-ink-secondary"
                  }`}
                >
                  Daftar Baru
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("signin");
                    setStatusMessage(null);
                  }}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold ${
                    authTab === "signin"
                      ? "bg-white text-brand-primary shadow-sm"
                      : "text-ink-secondary"
                  }`}
                >
                  Masuk
                </button>
              </div>

              <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-3">
                {authTab === "signup" && (
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama panggilanmu"
                    aria-label="Nama panggilan"
                    className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-brand-tint/40 px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                  />
                )}
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@contoh.id"
                  aria-label="Email"
                  className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-brand-tint/40 px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    authTab === "signup"
                      ? "Kata sandi (min. 8 karakter)"
                      : "Kata sandi"
                  }
                  aria-label="Kata sandi"
                  className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-brand-tint/40 px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                />

                {statusMessage && (
                  <p
                    role="alert"
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-medium leading-relaxed ${
                      statusMessage.tone === "error"
                        ? "bg-[#FFF1F2] text-[#BE123C]"
                        : "bg-brand-accent-tint text-brand-accent-dark"
                    }`}
                  >
                    {statusMessage.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-primary px-4 text-sm font-semibold text-white shadow-spatial-soft hover:bg-brand-primary-soft disabled:opacity-60"
                >
                  {isBusy && (
                    <Loader2 className="h-4 w-4 animate-spin text-brand-accent-light" />
                  )}
                  <span>
                    {authTab === "signup" ? "Daftar & Lanjut" : "Masuk & Lanjut"}
                  </span>
                </button>
              </form>
            </div>
          )}

          <div className="border-t border-brand-primary/10 pt-3 text-center">
            <Link
              href="/home"
              className="inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold text-ink-secondary transition-colors hover:text-brand-primary"
            >
              Kembali ke Beranda Nikahin
            </Link>
          </div>
        </div>
      </motion.main>
    </div>
  );
}
