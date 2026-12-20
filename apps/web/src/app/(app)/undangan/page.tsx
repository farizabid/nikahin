"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Mail,
  MessageCircle,
  PencilLine,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useGuestWorkspace } from "@/lib/guest-store";
import {
  createRemoteInvitations,
  deleteRemoteInvitation,
  updateRemoteInvitation,
  type InvitationRsvpStatus,
  type InvitationSide,
  type InvitationTag,
  type RemoteInvitationGuest,
} from "@/lib/api-client";
import { cn, createLocalId, formatIndoDate } from "@/lib/utils";

type GuestTag = InvitationTag;
type GuestSide = InvitationSide;
type RsvpStatus = InvitationRsvpStatus;
type SentFilter = "all" | "unsent" | "sent";
type WeddingInvitationGuest = RemoteInvitationGuest;

const RSVP_META: Record<
  RsvpStatus,
  { label: string; badgeClass: string; next: RsvpStatus }
> = {
  pending: {
    label: "Menunggu",
    badgeClass: "bg-brand-tint text-ink-muted hover:text-brand-primary",
    next: "hadir",
  },
  hadir: {
    label: "Hadir",
    badgeClass: "bg-[#EAF6F5] text-[#0B6E64]",
    next: "tidak_hadir",
  },
  tidak_hadir: {
    label: "Tidak Hadir",
    badgeClass: "bg-[#FFF1F2] text-[#BE123C]",
    next: "pending",
  },
};

interface InvitationStoreData {
  guests: WeddingInvitationGuest[];
  template: string;
  invitationUrl: string;
}

const TAG_META: Record<
  GuestTag,
  { label: string; badgeClass: string; activeClass: string }
> = {
  teman: {
    label: "Teman",
    badgeClass: "bg-brand-tint text-brand-primary",
    activeClass: "border-brand-primary bg-brand-primary text-white",
  },
  keluarga: {
    label: "Keluarga",
    badgeClass: "bg-[#EAF6F5] text-[#0B6E64]",
    activeClass: "border-[#0B6E64] bg-[#0B6E64] text-white",
  },
  tetangga: {
    label: "Tetangga",
    badgeClass: "bg-[#FEF3C7] text-[#92400E]",
    activeClass: "border-[#92400E] bg-[#92400E] text-white",
  },
  vip: {
    label: "VIP",
    badgeClass: "bg-brand-accent-tint text-brand-accent-dark",
    activeClass: "border-brand-accent-dark bg-brand-accent-dark text-white",
  },
};

const TAG_LIST: readonly GuestTag[] = ["teman", "keluarga", "tetangga", "vip"];

const DEFAULT_TEMPLATE = `Halo {nama_tamu} 👋

Dengan penuh rasa syukur, kami {pasangan} bermaksud mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada acara pernikahan kami:

📅 Tanggal: {tanggal}
📍 Lokasi: {kota}
{link_baris}
Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila {nama_tamu} berkenan hadir. Terima kasih banyak 🙏`;

function normalizeIndonesianWaNumber(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

function buildPersonalizedMessage(
  template: string,
  params: {
    guestId?: string;
    guestName: string;
    coupleLabel: string;
    dateLabel: string;
    cityLabel: string;
    invitationUrl: string;
  },
): string {
  let cleanLink = params.invitationUrl.trim();
  if (cleanLink && params.guestId) {
    const sep = cleanLink.includes("?") ? "&" : "?";
    cleanLink = `${cleanLink}${sep}guest=${encodeURIComponent(params.guestId)}&to=${encodeURIComponent(params.guestName)}`;
  }
  const linkLine = cleanLink ? `💌 Undangan digital: ${cleanLink}\n` : "";
  return template
    .replaceAll("{nama_tamu}", params.guestName)
    .replaceAll("{pasangan}", params.coupleLabel)
    .replaceAll("{tanggal}", params.dateLabel)
    .replaceAll("{kota}", params.cityLabel)
    .replaceAll("{link_baris}", linkLine)
    .replaceAll("{link_undangan}", cleanLink);
}

function getStorageKey(weddingId: string | null): string {
  return `nikahin:invitations:${weddingId ?? "guest"}:v1`;
}

function titleCaseIndonesian(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (!word) return "";
      if (word.toUpperCase() === "RT" || word.toUpperCase() === "RW" || word.toUpperCase() === "VIP") {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function parseBulkGuestsText(
  rawText: string,
  partnerAName: string,
  partnerBName: string,
): Array<Omit<WeddingInvitationGuest, "id" | "sent" | "sentAt">> {
  const lines = rawText.split(/\r?\n/);
  const results: Array<Omit<WeddingInvitationGuest, "id" | "sent" | "sentAt">> = [];

  const aTokens = partnerAName
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3 && w !== "pasangan");
  const bTokens = partnerBName
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3 && w !== "pasangan");

  for (const line of lines) {
    if (!line.trim()) continue;
    const rawCols = line.includes("\t")
      ? line.split("\t").map((c) => c.trim())
      : line.split(",").map((c) => c.trim());

    // Remove leading index column if empty or pure row number (e.g. "1" or "")
    const cols = [...rawCols];
    if (cols.length >= 3 && (cols[0] === "" || /^\d+$/.test(cols[0] ?? ""))) {
      cols.shift();
    }

    const rawName = (cols[0] ?? "").trim();
    if (!rawName || /^nama$/i.test(rawName)) continue;

    let pax = 1;
    let phone = "";
    let label = "";

    for (let i = 1; i < cols.length; i++) {
      const col = (cols[i] ?? "").trim();
      if (!col) continue;
      const digitsOnly = col.replace(/[^\d]/g, "");
      if (/^\d{1,2}$/.test(col)) {
        pax = Math.max(1, Math.min(20, Number.parseInt(col, 10)));
      } else if (
        /^(\+?62|0?8)\d[\d\s\-()]{6,}$/.test(col) &&
        digitsOnly.length >= 9 &&
        digitsOnly.length <= 15
      ) {
        phone = digitsOnly.startsWith("8") ? `0${digitsOnly}` : col;
      } else {
        label = label ? `${label} ${col}` : col;
      }
    }

    const lowerLabel = label.toLowerCase();
    let tag: GuestTag = "teman";
    if (lowerLabel.includes("vip")) tag = "vip";
    else if (lowerLabel.includes("keluarga")) tag = "keluarga";
    else if (lowerLabel.includes("tetangga")) tag = "tetangga";

    let side: GuestSide = "joint";
    const matchesA =
      aTokens.some((tok) => lowerLabel.includes(tok)) ||
      (lowerLabel.includes("faris") || lowerLabel.includes("fariz"));
    const matchesB =
      bTokens.some((tok) => lowerLabel.includes(tok)) ||
      lowerLabel.includes("sarah");

    if (matchesA && !matchesB) {
      side = "partner_a";
    } else if (matchesB && !matchesA) {
      side = "partner_b";
    }

    results.push({
      name: titleCaseIndonesian(rawName).slice(0, 120),
      phone,
      tag,
      side,
      pax,
      note: "",
    });
  }

  return results;
}

export default function UndanganPage() {
  const {
    snapshot,
    mode,
    weddingId,
    remoteInvitations,
    budgetSummary,
    updateConcept,
  } = useGuestWorkspace();

  const partnerAName = snapshot.profile.partnerAName?.trim() || "Pasangan A";
  const partnerBName = snapshot.profile.partnerBName?.trim() || "Pasangan B";
  const coupleLabel = `${partnerAName} & ${partnerBName}`;
  const dateLabel = snapshot.profile.isDateUnsure
    ? "Segera diinformasikan"
    : formatIndoDate(snapshot.profile.targetDate);
  const cityLabel = snapshot.profile.city?.trim() || "Segera diinformasikan";

  const [guests, setGuests] = useState<WeddingInvitationGuest[]>([]);
  const [template, setTemplate] = useState<string>(DEFAULT_TEMPLATE);
  const [invitationUrl, setInvitationUrl] = useState<string>("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  // Filters
  const [tagFilter, setTagFilter] = useState<GuestTag | "all">("all");
  const [sideFilter, setSideFilter] = useState<GuestSide | "all">("all");
  const [sentFilter, setSentFilter] = useState<SentFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // UI Controls
  const [templateOpen, setTemplateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importRaw, setImportRaw] = useState("");
  const [editingTargetPax, setEditingTargetPax] = useState(false);
  const [targetPaxInput, setTargetPaxInput] = useState("");
  const [batchQueueIds, setBatchQueueIds] = useState<string[] | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form fields
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formTag, setFormTag] = useState<GuestTag>("teman");
  const [formSide, setFormSide] = useState<GuestSide>("partner_a");
  const [formPax, setFormPax] = useState<number>(2);
  const [formNote, setFormNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const storageKey = getStorageKey(weddingId);
  const isAuthenticated = mode === "authenticated" && Boolean(weddingId);

  // Hydrate: Postgres when authenticated (synced between both partners!), localStorage in Guest Mode
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<InvitationStoreData>;
        if (!isAuthenticated && Array.isArray(parsed.guests)) {
          setGuests(parsed.guests);
        }
        if (typeof parsed.template === "string" && parsed.template.trim()) {
          setTemplate(parsed.template);
        } else {
          setTemplate(DEFAULT_TEMPLATE);
        }
        if (typeof parsed.invitationUrl === "string") {
          setInvitationUrl(parsed.invitationUrl);
        } else {
          setInvitationUrl("");
        }
      } else {
        if (!isAuthenticated) setGuests([]);
        setTemplate(DEFAULT_TEMPLATE);
        setInvitationUrl("");
      }
    } catch {
      if (!isAuthenticated) setGuests([]);
    }
    setLoadedKey(storageKey);
  }, [storageKey, isAuthenticated]);

  // Sync guest list from Postgres whenever authenticated workspace loads/refreshes
  useEffect(() => {
    if (isAuthenticated) {
      setGuests(remoteInvitations);
    }
  }, [isAuthenticated, remoteInvitations]);

  // Persist template & (in Guest Mode) guests to localStorage
  useEffect(() => {
    if (typeof window === "undefined" || loadedKey !== storageKey) return;
    try {
      const payload: InvitationStoreData = {
        guests: isAuthenticated ? [] : guests,
        template,
        invitationUrl,
      };
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [guests, template, invitationUrl, storageKey, loadedKey, isAuthenticated]);

  // Auto-dismiss feedback
  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3500);
    return () => window.clearTimeout(t);
  }, [feedback]);

  // Escape key closes drawer
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const sideLabel = useCallback(
    (side: GuestSide): string => {
      if (side === "partner_a") return `Dari ${partnerAName}`;
      if (side === "partner_b") return `Dari ${partnerBName}`;
      return "Bersama";
    },
    [partnerAName, partnerBName],
  );

  const stats = useMemo(() => {
    let totalPax = 0;
    let sentCount = 0;
    let attendingGuests = 0;
    let attendingPax = 0;
    let partnerACount = 0;
    let partnerBCount = 0;
    let jointCount = 0;
    for (const g of guests) {
      const pax = Math.max(1, g.pax || 1);
      totalPax += pax;
      if (g.sent) sentCount += 1;
      if (g.rsvpStatus === "hadir") {
        attendingGuests += 1;
        attendingPax += pax;
      }
      if (g.side === "partner_a") partnerACount += 1;
      else if (g.side === "partner_b") partnerBCount += 1;
      else jointCount += 1;
    }
    return {
      totalGuests: guests.length,
      totalPax,
      sentCount,
      unsentCount: guests.length - sentCount,
      attendingGuests,
      attendingPax,
      partnerACount,
      partnerBCount,
      jointCount,
    };
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return guests.filter((g) => {
      if (tagFilter !== "all" && g.tag !== tagFilter) return false;
      if (sideFilter !== "all" && g.side !== sideFilter) return false;
      if (sentFilter === "sent" && !g.sent) return false;
      if (sentFilter === "unsent" && g.sent) return false;
      if (q) {
        const hay = `${g.name} ${g.phone} ${g.note} ${TAG_META[g.tag].label} ${sideLabel(g.side)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [guests, tagFilter, sideFilter, sentFilter, searchQuery, sideLabel]);

  const readyToSendGuests = useMemo(
    () =>
      filteredGuests
        .filter((g) => !g.sent)
        .sort((a, b) => {
          const aHas = normalizeIndonesianWaNumber(a.phone).length >= 9 ? 1 : 0;
          const bHas = normalizeIndonesianWaNumber(b.phone).length >= 9 ? 1 : 0;
          return bHas - aHas;
        }),
    [filteredGuests],
  );

  const currentBatchGuest = useMemo(() => {
    if (!batchQueueIds || batchQueueIds.length === 0) return null;
    for (const id of batchQueueIds) {
      const found = guests.find((g) => g.id === id);
      if (found) return found;
    }
    return null;
  }, [batchQueueIds, guests]);

  const startBatchQueue = () => {
    if (readyToSendGuests.length === 0) {
      setFeedback(
        "Semua tamu di filter ini sudah terkirim atau belum punya nomor WA.",
      );
      return;
    }
    setBatchQueueIds(readyToSendGuests.map((g) => g.id));
  };

  const handleBatchSendNext = () => {
    if (!currentBatchGuest || !batchQueueIds) return;
    handleSendWa(currentBatchGuest);
    const remaining = batchQueueIds.filter((id) => id !== currentBatchGuest.id);
    if (remaining.length === 0) {
      setBatchQueueIds(null);
      setFeedback("Mantap! Seluruh antrean undangan WhatsApp sudah dibuka.");
    } else {
      setBatchQueueIds(remaining);
    }
  };

  const handleBatchSkip = () => {
    if (!currentBatchGuest || !batchQueueIds) return;
    const remaining = batchQueueIds.filter((id) => id !== currentBatchGuest.id);
    setBatchQueueIds(remaining.length > 0 ? remaining : null);
  };

  const plannedPax =
    snapshot.concept.guestEstimate || snapshot.profile.guestEstimate || 0;
  const paxDiff = plannedPax > 0 ? stats.totalPax - plannedPax : 0;
  const budgetPerPax =
    budgetSummary.totalAllocated > 0 && stats.totalPax > 0
      ? Math.round(budgetSummary.totalAllocated / stats.totalPax)
      : 0;

  const handleSyncPaxToProfile = () => {
    if (stats.totalPax <= 0) return;
    updateConcept({ guestEstimate: stats.totalPax });
    setEditingTargetPax(false);
    setFeedback(
      `Target tamu diperbarui ke ${stats.totalPax} pax (tersinkron ke Budget & Konsep).`,
    );
  };

  const handleSaveTargetPax = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = Number.parseInt(targetPaxInput.replace(/[^\d]/g, ""), 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 50000) {
      setFeedback("Masukkan target pax antara 1 sampai 50.000.");
      return;
    }
    updateConcept({ guestEstimate: parsed });
    setEditingTargetPax(false);
    setFeedback(
      `Target kapasitas tamu disimpan: ${parsed.toLocaleString("id-ID")} pax (tersinkron ke Budget & pasangan).`,
    );
  };

  const parsedImportPreview = useMemo(
    () => parseBulkGuestsText(importRaw, partnerAName, partnerBName),
    [importRaw, partnerAName, partnerBName],
  );

  const handleBulkImport = () => {
    if (parsedImportPreview.length === 0) return;

    const existingByName = new Map<string, WeddingInvitationGuest>();
    for (const g of guests) {
      const key = g.name.trim().toLowerCase();
      if (!existingByName.has(key)) {
        existingByName.set(key, g);
      }
    }

    const toCreate: Array<Omit<WeddingInvitationGuest, "id" | "sent" | "sentAt">> = [];
    const updatesMap = new Map<
      string,
      { phone: string; pax: number; tag: GuestTag; side: GuestSide }
    >();

    for (const item of parsedImportPreview) {
      const key = item.name.trim().toLowerCase();
      const existing = existingByName.get(key);
      if (existing) {
        const nextPhone = item.phone || existing.phone;
        if (
          nextPhone !== existing.phone ||
          item.pax !== existing.pax ||
          item.tag !== existing.tag ||
          item.side !== existing.side
        ) {
          updatesMap.set(existing.id, {
            phone: nextPhone,
            pax: item.pax,
            tag: item.tag,
            side: item.side,
          });
        }
      } else {
        toCreate.push(item);
        existingByName.set(key, {
          ...item,
          id: "pending",
          sent: false,
          sentAt: null,
        });
      }
    }

    const optimisticGuests: WeddingInvitationGuest[] = toCreate.map((item) => ({
      ...item,
      id: createLocalId("inv"),
      sent: false,
      sentAt: null,
    }));
    const localIds = new Set(optimisticGuests.map((g) => g.id));

    setGuests((prev) => [
      ...optimisticGuests,
      ...prev.map((g) => {
        const patch = updatesMap.get(g.id);
        return patch ? { ...g, ...patch } : g;
      }),
    ]);

    setImportRaw("");
    setImportOpen(false);

    const createdCount = optimisticGuests.length;
    const updatedCount = updatesMap.size;
    const summaryParts: string[] = [];
    if (createdCount > 0) summaryParts.push(`${createdCount} tamu baru diimpor`);
    if (updatedCount > 0) summaryParts.push(`${updatedCount} tamu diperbarui`);
    setFeedback(
      summaryParts.length > 0
        ? `${summaryParts.join(" & ")}${isAuthenticated ? " & disinkronkan ke pasangan!" : "!"}`
        : "Semua tamu pada daftar tersebut sudah ada dengan data yang sama.",
    );

    if (isAuthenticated && weddingId) {
      if (toCreate.length > 0) {
        void createRemoteInvitations(weddingId, toCreate)
          .then((res) => {
            if (res.invitations.length > 0) {
              setGuests((prev) => [
                ...res.invitations,
                ...prev.filter((g) => !localIds.has(g.id)),
              ]);
            }
          })
          .catch(() => {
            setFeedback(
              "Gagal menyinkronkan import tamu baru ke server. Pastikan database sudah diperbarui.",
            );
          });
      }
      if (updatesMap.size > 0) {
        for (const [id, patch] of updatesMap.entries()) {
          if (id.startsWith("inv_")) continue;
          void updateRemoteInvitation(weddingId, id, patch).catch(() => {});
        }
      }
    }
  };

  const openAddDrawer = () => {
    setEditingId(null);
    setFormName("");
    setFormPhone("");
    setFormTag("teman");
    setFormSide("partner_a");
    setFormPax(2);
    setFormNote("");
    setFormError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (guest: WeddingInvitationGuest) => {
    setEditingId(guest.id);
    setFormName(guest.name);
    setFormPhone(guest.phone);
    setFormTag(guest.tag);
    setFormSide(guest.side);
    setFormPax(guest.pax);
    setFormNote(guest.note);
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleSubmitGuest = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = formName.trim();
    if (!cleanName) {
      setFormError("Nama tamu wajib diisi.");
      return;
    }
    const safePax = Math.max(1, Math.min(20, Math.round(formPax || 1)));
    const cleanPhone = formPhone.trim();

    if (editingId) {
      setGuests((prev) =>
        prev.map((g) =>
          g.id === editingId
            ? {
                ...g,
                name: cleanName,
                phone: cleanPhone,
                tag: formTag,
                side: formSide,
                pax: safePax,
                note: formNote.trim(),
              }
            : g,
        ),
      );
      if (isAuthenticated && weddingId && !editingId.startsWith("inv_")) {
        void updateRemoteInvitation(weddingId, editingId, {
          name: cleanName,
          phone: cleanPhone,
          tag: formTag,
          side: formSide,
          pax: safePax,
          note: formNote.trim(),
        }).catch(() => {});
      }
      setFeedback(`Data undangan "${cleanName}" diperbarui.`);
    } else {
      const localId = createLocalId("inv");
      const nextGuest: WeddingInvitationGuest = {
        id: localId,
        name: cleanName,
        phone: cleanPhone,
        tag: formTag,
        side: formSide,
        pax: safePax,
        sent: false,
        sentAt: null,
        note: formNote.trim(),
      };
      setGuests((prev) => [nextGuest, ...prev]);
      if (isAuthenticated && weddingId) {
        void createRemoteInvitations(weddingId, [
          {
            name: cleanName,
            phone: cleanPhone,
            tag: formTag,
            side: formSide,
            pax: safePax,
            note: formNote.trim(),
          },
        ])
          .then((res) => {
            const saved = res.invitation;
            if (saved) {
              setGuests((prev) =>
                prev.map((g) => (g.id === localId ? saved : g)),
              );
            }
          })
          .catch(() => {});
      }
      setFeedback(`"${cleanName}" ditambahkan ke daftar undangan.`);
    }
    setDrawerOpen(false);
  };

  const handleSendWa = (guest: WeddingInvitationGuest) => {
    const waNumber = normalizeIndonesianWaNumber(guest.phone);
    const text = buildPersonalizedMessage(template, {
      guestId: guest.id,
      guestName: guest.name,
      coupleLabel,
      dateLabel,
      cityLabel,
      invitationUrl,
    });
    const url =
      waNumber.length >= 9
        ? `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");

    setGuests((prev) =>
      prev.map((g) =>
        g.id === guest.id
          ? { ...g, sent: true, sentAt: new Date().toISOString() }
          : g,
      ),
    );
    if (isAuthenticated && weddingId && !guest.id.startsWith("inv_")) {
      void updateRemoteInvitation(weddingId, guest.id, { sent: true }).catch(
        () => {},
      );
    }
    setFeedback(
      waNumber.length >= 9
        ? `WhatsApp dibuka untuk ${guest.name} & ditandai terkirim.`
        : `WhatsApp dibuka untuk ${guest.name} (pilih kontak di WA) & ditandai terkirim.`,
    );
  };

  const handleCopyMessage = async (guest: WeddingInvitationGuest) => {
    const text = buildPersonalizedMessage(template, {
      guestId: guest.id,
      guestName: guest.name,
      coupleLabel,
      dateLabel,
      cityLabel,
      invitationUrl,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(guest.id);
      window.setTimeout(() => setCopiedId(null), 2000);
      setFeedback(`Pesan undangan untuk ${guest.name} disalin.`);
    } catch {
      setFeedback("Gagal menyalin pesan ke clipboard.");
    }
  };

  const handleCycleRsvp = (guest: WeddingInvitationGuest) => {
    const current: RsvpStatus = guest.rsvpStatus ?? "pending";
    const nextStatus = RSVP_META[current].next;
    setGuests((prev) =>
      prev.map((g) =>
        g.id === guest.id
          ? {
              ...g,
              rsvpStatus: nextStatus,
              rsvpAt: nextStatus === "pending" ? null : new Date().toISOString(),
            }
          : g,
      ),
    );
    if (isAuthenticated && weddingId && !guest.id.startsWith("inv_")) {
      void updateRemoteInvitation(weddingId, guest.id, {
        rsvpStatus: nextStatus,
      }).catch(() => {});
    }
  };

  const handleToggleSent = (guestId: string) => {
    const target = guests.find((g) => g.id === guestId);
    const nextSent = target ? !target.sent : true;
    setGuests((prev) =>
      prev.map((g) =>
        g.id === guestId
          ? {
              ...g,
              sent: nextSent,
              sentAt: nextSent ? new Date().toISOString() : null,
            }
          : g,
      ),
    );
    if (isAuthenticated && weddingId && !guestId.startsWith("inv_")) {
      void updateRemoteInvitation(weddingId, guestId, { sent: nextSent }).catch(
        () => {},
      );
    }
  };

  const handleDeleteGuest = (guest: WeddingInvitationGuest) => {
    setGuests((prev) => prev.filter((g) => g.id !== guest.id));
    setConfirmDeleteId(null);
    if (isAuthenticated && weddingId && !guest.id.startsWith("inv_")) {
      void deleteRemoteInvitation(weddingId, guest.id).catch(() => {});
    }
    setFeedback(`"${guest.name}" dihapus dari daftar undangan.`);
  };

  return (
    <div className="relative space-y-6 pb-10">
      {/* Header Editorial */}
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-brand-accent-dark">
            Daftar Tamu &amp; Kirim Undangan WhatsApp
          </p>
          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h1 className="font-serif text-4xl font-semibold tracking-tight text-brand-primary sm:text-5xl tabular-nums">
              {stats.totalGuests}{" "}
              <span className="font-sans text-xl font-semibold text-ink-secondary sm:text-2xl">
                Undangan
              </span>
            </h1>
            <span className="text-xs font-medium text-ink-secondary tabular-nums">
              · Total{" "}
              <strong className="text-ink-primary">{stats.totalPax} pax</strong>{" "}
              ·{" "}
              <strong className="text-[#0B6E64]">
                {stats.attendingGuests} hadir ({stats.attendingPax} pax)
              </strong>{" "}
              · {stats.sentCount} terkirim
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary tabular-nums">
            <span>
              Dari <strong className="text-brand-primary">{partnerAName}</strong>:{" "}
              {stats.partnerACount}
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span>
              Dari <strong className="text-brand-primary">{partnerBName}</strong>:{" "}
              {stats.partnerBCount}
            </span>
            {stats.jointCount > 0 && (
              <>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span>Bersama: {stats.jointCount}</span>
              </>
            )}
          </div>
        </div>

        {/* Top-Right Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {readyToSendGuests.length > 0 && !currentBatchGuest && (
            <button
              type="button"
              onClick={startBatchQueue}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#0E8A7D] px-4 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kirim Beruntun ({readyToSendGuests.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setImportOpen((prev) => !prev)}
            aria-expanded={importOpen}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
              importOpen
                ? "border-brand-accent bg-brand-accent-tint text-brand-primary"
                : "border-brand-border-accent bg-surface-card text-brand-primary hover:bg-brand-accent-tint/60",
            )}
          >
            <Upload className="h-3.5 w-3.5 text-brand-accent-dark" aria-hidden="true" />
            <span>Import Massal</span>
          </button>

          <button
            type="button"
            onClick={() => setTemplateOpen((prev) => !prev)}
            aria-expanded={templateOpen}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
              templateOpen
                ? "border-brand-accent bg-brand-accent-tint text-brand-primary"
                : "border-brand-border-accent bg-surface-card text-brand-primary hover:bg-brand-accent-tint/60",
            )}
          >
            <Mail className="h-3.5 w-3.5 text-brand-accent-dark" aria-hidden="true" />
            <span>Template Pesan WA</span>
            {templateOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-spatial-soft transition hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <Plus className="h-4 w-4 text-brand-accent-light" aria-hidden="true" />
            <span>Tambah Tamu</span>
          </button>
        </div>
      </section>

      {/* Connected Budget & Target Pax Capacity Strip */}
      <section
        aria-label="Target pax dan koneksi budget"
        className={cn(
          "space-y-2.5 rounded-2xl border px-4 py-3.5 text-xs",
          plannedPax > 0 && paxDiff > 0
            ? "border-[#BE123C]/25 bg-[#FFF1F2] text-[#9F1239]"
            : "border-brand-primary/10 bg-surface-card/95 text-ink-secondary shadow-sm",
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 tabular-nums">
            {editingTargetPax ? (
              <form
                onSubmit={handleSaveTargetPax}
                className="inline-flex flex-wrap items-center gap-1.5"
              >
                <label
                  htmlFor="target-pax-inline"
                  className="font-semibold text-brand-primary"
                >
                  Target Pax:
                </label>
                <input
                  id="target-pax-inline"
                  type="number"
                  min={1}
                  max={50000}
                  autoFocus
                  value={targetPaxInput}
                  onChange={(e) => setTargetPaxInput(e.target.value)}
                  placeholder="300"
                  className="min-h-[34px] w-24 rounded-full border border-brand-accent bg-white px-3 text-xs font-semibold text-brand-primary tabular-nums focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[34px] rounded-full bg-brand-primary px-3 text-[11px] font-semibold text-white"
                >
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTargetPax(false)}
                  className="min-h-[34px] rounded-full px-2 text-[11px] font-semibold text-ink-muted hover:text-brand-primary"
                >
                  Batal
                </button>
              </form>
            ) : (
              <>
                {plannedPax > 0 && paxDiff > 0 ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#BE123C]">
                    <AlertTriangle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    Total {stats.totalPax} / Target {plannedPax} pax (Melebihi +
                    {paxDiff} pax)
                  </span>
                ) : (
                  <span>
                    Target Pax:{" "}
                    <strong className="font-semibold text-brand-primary">
                      {plannedPax > 0
                        ? `${stats.totalPax} / ${plannedPax} pax`
                        : "Belum diatur"}
                    </strong>
                    {plannedPax > 0 && stats.totalPax <= plannedPax && (
                      <span className="ml-1.5 font-semibold text-[#0B6E64]">
                        (sisa {plannedPax - stats.totalPax} pax)
                      </span>
                    )}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setTargetPaxInput(
                      String(plannedPax > 0 ? plannedPax : Math.max(stats.totalPax, 200)),
                    );
                    setEditingTargetPax(true);
                  }}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-brand-primary/15 bg-white px-2.5 text-[11px] font-semibold text-brand-primary transition hover:border-brand-accent"
                >
                  <PencilLine className="h-3 w-3" aria-hidden="true" />
                  <span>{plannedPax > 0 ? "Ubah Target" : "Atur Target Pax"}</span>
                </button>
              </>
            )}

            {budgetSummary.totalAllocated > 0 && (
              <>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span>
                  Budget:{" "}
                  <strong className="font-semibold text-brand-primary">
                    Rp{" "}
                    {Math.round(
                      budgetSummary.totalAllocated / 1_000_000,
                    ).toLocaleString("id-ID")}{" "}
                    jt
                  </strong>
                  {budgetPerPax > 0 && (
                    <span className="ml-1 text-ink-muted">
                      (~Rp {budgetPerPax.toLocaleString("id-ID")}/pax)
                    </span>
                  )}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stats.totalPax > 0 && stats.totalPax !== plannedPax && (
              <button
                type="button"
                onClick={handleSyncPaxToProfile}
                className="inline-flex min-h-[36px] items-center rounded-full border border-brand-primary/15 bg-white px-3.5 text-[11px] font-semibold text-brand-primary transition hover:border-brand-accent"
              >
                Samakan ke {stats.totalPax} pax
              </button>
            )}
            {(stats.totalPax > 0 || plannedPax > 0) && (
              <Link
                href={`/budget?syncPax=${stats.totalPax > 0 ? stats.totalPax : plannedPax}`}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-brand-primary px-3.5 text-[11px] font-semibold text-white transition hover:bg-brand-primary-soft"
              >
                <span>Hitung di Budget</span>
                <ArrowRight
                  className="h-3 w-3 text-brand-accent-light"
                  aria-hidden="true"
                />
              </Link>
            )}
          </div>
        </div>

        {/* Thin capacity progress bar when target pax is set */}
        {plannedPax > 0 && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-tint">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${Math.min(100, Math.round((stats.totalPax / plannedPax) * 100))}%`,
                backgroundColor:
                  paxDiff > 0 ? "#BE123C" : "#0E8A7D",
              }}
            />
          </div>
        )}
      </section>

      {/* Sequential WhatsApp Queue Bar */}
      <AnimatePresence>
        {currentBatchGuest && batchQueueIds && (
          <motion.section
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            aria-label="Mode kirim undangan beruntun"
            className="rounded-[24px] border border-[#0E8A7D]/30 bg-[#EAF6F5]/85 p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#0E8A7D] px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                    Sisa antrean: {batchQueueIds.length} tamu
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                    {TAG_META[currentBatchGuest.tag].label} ·{" "}
                    {sideLabel(currentBatchGuest.side)}
                  </span>
                </div>
                <p className="font-serif text-xl font-semibold text-brand-primary">
                  {currentBatchGuest.name}{" "}
                  <span className="font-sans text-xs font-medium text-ink-secondary tabular-nums">
                    ({currentBatchGuest.phone})
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleBatchSendNext}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#0E8A7D] px-5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {batchQueueIds.length > 1
                      ? "Kirim WA & Lanjut →"
                      : "Kirim WA (Terakhir)"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleBatchSkip}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-brand-primary/15 bg-white px-4 text-xs font-semibold text-ink-secondary hover:text-brand-primary"
                >
                  Lewati
                </button>
                <button
                  type="button"
                  onClick={() => setBatchQueueIds(null)}
                  className="inline-flex min-h-[44px] items-center rounded-full px-3 text-xs font-semibold text-ink-muted hover:text-brand-primary"
                >
                  Selesai
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Bulk Paste Importer Panel (Excel / Sheets / Table) */}
      <AnimatePresence initial={false}>
        {importOpen && (
          <motion.section
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            aria-label="Import massal daftar tamu"
            className="rounded-[24px] border border-brand-border-accent bg-surface-card p-5 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-brand-accent-dark">
                  Import Massal dari Excel / Google Sheets
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Tempel langsung tabel (kolom: <code className="rounded bg-brand-tint px-1">No · Nama · Pax · Tag/Pihak</code> seperti{" "}
                  <code className="rounded bg-brand-tint px-1">1 dinda 3 Teman Sarah</code>). Tag &amp; pihak terdeteksi otomatis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                aria-label="Tutup panel import massal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-brand-tint hover:text-brand-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={6}
              value={importRaw}
              onChange={(e) => setImportRaw(e.target.value)}
              placeholder={"1\tdinda\t3\tTeman Sarah\n2\tulan\t1\tTeman Sarah\n..."}
              className="w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 p-3.5 font-mono text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-accent focus:bg-white focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-ink-secondary tabular-nums">
                {parsedImportPreview.length > 0 ? (
                  <>
                    Terdeteksi{" "}
                    <strong className="text-brand-primary">
                      {parsedImportPreview.length} tamu
                    </strong>{" "}
                    ·{" "}
                    <strong className="text-[#0B6E64]">
                      {parsedImportPreview.reduce((s, g) => s + g.pax, 0)} pax
                    </strong>
                  </>
                ) : (
                  "Tempel daftar tamu di kotak atas untuk melihat pratinjau."
                )}
              </p>

              <div className="flex items-center gap-2">
                {importRaw && (
                  <button
                    type="button"
                    onClick={() => setImportRaw("")}
                    className="min-h-[40px] rounded-full border border-brand-primary/15 px-3.5 text-xs font-semibold text-ink-secondary hover:text-brand-primary"
                  >
                    Bersihkan
                  </button>
                )}
                <button
                  type="button"
                  disabled={parsedImportPreview.length === 0}
                  onClick={handleBulkImport}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-primary-soft disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Upload className="h-3.5 w-3.5 text-brand-accent-light" />
                  <span>
                    Import{" "}
                    {parsedImportPreview.length > 0
                      ? `${parsedImportPreview.length} Tamu`
                      : "Sekarang"}
                  </span>
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Collapsible WhatsApp Message Template Editor */}
      <AnimatePresence initial={false}>
        {templateOpen && (
          <motion.section
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            aria-label="Pengaturan template pesan WhatsApp"
            className="rounded-[24px] border border-brand-border-accent bg-surface-card p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-brand-accent-dark">
                  Template Pesan Undangan WhatsApp
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Otomatis mengganti{" "}
                  <code className="rounded bg-brand-tint px-1.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                    {"{nama_tamu}"}
                  </code>
                  ,{" "}
                  <code className="rounded bg-brand-tint px-1.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                    {"{pasangan}"}
                  </code>
                  ,{" "}
                  <code className="rounded bg-brand-tint px-1.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                    {"{tanggal}"}
                  </code>
                  , dan{" "}
                  <code className="rounded bg-brand-tint px-1.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                    {"{kota}"}
                  </code>{" "}
                  saat klik <strong>Kirim WA</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemplate(DEFAULT_TEMPLATE)}
                className="min-h-[36px] rounded-full border border-brand-primary/15 px-3 text-[11px] font-semibold text-ink-secondary hover:text-brand-primary"
              >
                Reset Default
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="inv-link-url"
                    className="mb-1 block text-xs font-semibold text-brand-primary"
                  >
                    Link Undangan Digital (Opsional)
                  </label>
                  <input
                    id="inv-link-url"
                    type="url"
                    value={invitationUrl}
                    onChange={(e) => setInvitationUrl(e.target.value)}
                    placeholder="https://undangan-kalian.com"
                    className="min-h-[44px] w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 px-4 text-xs text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inv-template"
                    className="mb-1 block text-xs font-semibold text-brand-primary"
                  >
                    Isi Pesan WhatsApp
                  </label>
                  <textarea
                    id="inv-template"
                    rows={7}
                    value={template}
                    onChange={(e) => setTemplate(e.target.value)}
                    className="w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 p-3.5 text-xs leading-relaxed text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Live Preview */}
              <div className="rounded-2xl border border-brand-primary/10 bg-[#ECE5DD]/55 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Pratinjau Pesan (Contoh: &quot;Budi Santoso&quot;)
                </p>
                <div className="mt-2.5 whitespace-pre-line rounded-2xl bg-white p-3.5 text-xs leading-relaxed text-ink-primary shadow-sm">
                  {buildPersonalizedMessage(template, {
                    guestName: "Budi Santoso",
                    coupleLabel,
                    dateLabel,
                    cityLabel,
                    invitationUrl,
                  })}
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Feedback Toast */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="status"
            className="flex items-center justify-between gap-3 rounded-2xl border border-brand-border-accent bg-brand-accent-tint px-4 py-3 text-xs font-semibold text-brand-primary"
          >
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Tutup notifikasi"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter & Search Bar */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Tag Filter */}
          <div
            role="group"
            aria-label="Filter tag tamu"
            className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-brand-primary/10 bg-surface-card/95 p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              onClick={() => setTagFilter("all")}
              className={cn(
                "min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition",
                tagFilter === "all"
                  ? "bg-brand-primary text-white shadow-sm"
                  : "text-ink-secondary hover:text-brand-primary",
              )}
            >
              Semua Tag
            </button>
            {TAG_LIST.map((t) => {
              const active = tagFilter === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTagFilter(t)}
                  className={cn(
                    "min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition",
                    active
                      ? "bg-brand-primary text-white shadow-sm"
                      : "text-ink-secondary hover:text-brand-primary",
                  )}
                >
                  {TAG_META[t].label}
                </button>
              );
            })}
          </div>

          {/* Search */}
          <div className="relative w-full lg:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama tamu atau no. WA..."
              aria-label="Cari tamu undangan"
              className="min-h-[44px] w-full rounded-full border border-brand-primary/10 bg-surface-card/95 pl-10 pr-10 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:border-brand-accent focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:text-brand-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Couple Side + Sent Status Secondary Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { value: "all", label: "Semua Pihak" },
              { value: "partner_a", label: `Dari ${partnerAName}` },
              { value: "partner_b", label: `Dari ${partnerBName}` },
              { value: "joint", label: "Bersama" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSideFilter(opt.value)}
              className={cn(
                "min-h-[36px] rounded-full border px-3.5 text-xs font-semibold transition",
                sideFilter === opt.value
                  ? "border-brand-primary bg-brand-primary text-white"
                  : "border-brand-primary/12 bg-surface-card text-ink-secondary hover:border-brand-accent hover:text-brand-primary",
              )}
            >
              {opt.label}
            </button>
          ))}

          <span aria-hidden="true" className="mx-1 h-4 w-px bg-brand-primary/15" />

          {(
            [
              { value: "all", label: "Semua Status" },
              { value: "unsent", label: "Belum Dikirim" },
              { value: "sent", label: "Sudah Dikirim" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSentFilter(opt.value)}
              className={cn(
                "min-h-[36px] rounded-full border px-3.5 text-xs font-semibold transition",
                sentFilter === opt.value
                  ? "border-brand-accent bg-brand-accent-tint text-brand-primary"
                  : "border-brand-primary/12 bg-surface-card text-ink-secondary hover:text-brand-primary",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Guest List Grid */}
      <section aria-label="Daftar tamu undangan">
        {filteredGuests.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-brand-primary/15 bg-surface-card/80 px-6 py-12 text-center">
            <p className="font-serif text-xl font-semibold text-brand-primary">
              {guests.length === 0
                ? "Belum ada daftar tamu undangan"
                : "Tidak ada tamu yang cocok dengan filter"}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              {guests.length === 0
                ? `Mulai catat tamu dari ${partnerAName} & ${partnerBName}, beri tag (Teman/Keluarga/Tetangga/VIP), lalu kirim undangan via WhatsApp sekali klik.`
                : "Coba ubah filter tag, pihak, atau kata kunci pencarian."}
            </p>
            <button
              type="button"
              onClick={openAddDrawer}
              className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4 text-brand-accent-light" />
              <span>Tambah Tamu Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-[22px] border border-brand-primary/12 bg-surface-card shadow-[0_12px_28px_-22px_rgba(16,27,48,0.18)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-primary/12 bg-canvas/90 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    <th className="w-10 px-3 py-3 text-center">#</th>
                    <th className="px-3 py-3">Nama Tamu</th>
                    <th className="w-24 px-3 py-3">Tag</th>
                    <th className="w-32 px-3 py-3">Dari</th>
                    <th className="w-14 px-3 py-3 text-center">Pax</th>
                    <th className="w-32 px-3 py-3">No. WA</th>
                    <th className="w-28 px-3 py-3">Kirim</th>
                    <th className="w-32 px-3 py-3">Kehadiran</th>
                    <th className="w-40 px-3 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-primary/[0.07]">
                  {filteredGuests.map((guest, idx) => {
                    const tagMeta = TAG_META[guest.tag];
                    const rsvpMeta = RSVP_META[guest.rsvpStatus ?? "pending"];
                    const hasWa =
                      normalizeIndonesianWaNumber(guest.phone).length >= 9;

                    return (
                      <tr
                        key={guest.id}
                        className="transition-colors hover:bg-brand-tint/45"
                      >
                        <td className="px-3 py-2.5 text-center font-medium text-ink-muted tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-brand-primary">
                            {guest.name}
                          </div>
                          {guest.note && (
                            <div className="mt-0.5 text-[11px] text-ink-muted">
                              {guest.note}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
                              tagMeta.badgeClass,
                            )}
                          >
                            {tagMeta.label}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary whitespace-nowrap">
                          {sideLabel(guest.side)}
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold text-brand-primary tabular-nums">
                          {guest.pax}
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary tabular-nums whitespace-nowrap">
                          {guest.phone || (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleToggleSent(guest.id)}
                            title="Klik untuk ubah status kirim"
                            className={cn(
                              "inline-flex min-h-[30px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition",
                              guest.sent
                                ? "bg-[#EAF6F5] text-[#0B6E64]"
                                : "bg-brand-tint text-ink-muted hover:text-brand-primary",
                            )}
                          >
                            {guest.sent ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Terkirim</span>
                              </>
                            ) : (
                              <span>Belum</span>
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleCycleRsvp(guest)}
                            title="Klik untuk ubah konfirmasi kehadiran (otomatis terupdate dari undangan digital)"
                            className={cn(
                              "inline-flex min-h-[30px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition",
                              rsvpMeta.badgeClass,
                            )}
                          >
                            {guest.rsvpStatus === "hadir" && (
                              <Check className="h-3 w-3" />
                            )}
                            <span>{rsvpMeta.label}</span>
                          </button>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSendWa(guest)}
                              title={
                                hasWa
                                  ? `Kirim WA langsung ke ${guest.phone}`
                                  : "Buka WA dengan pesan terisi (pilih kontak di WA)"
                              }
                              className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-full bg-[#0E8A7D] px-3 text-[11px] font-semibold text-white transition hover:opacity-95"
                            >
                              <MessageCircle
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>WA</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleCopyMessage(guest)}
                              aria-label={`Salin pesan undangan ${guest.name}`}
                              title="Salin pesan undangan"
                              className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-brand-primary/12 bg-white text-ink-secondary transition hover:border-brand-accent hover:text-brand-primary"
                            >
                              {copiedId === guest.id ? (
                                <Check className="h-3.5 w-3.5 text-[#0B6E64]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditDrawer(guest)}
                              aria-label={`Edit tamu ${guest.name}`}
                              className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-brand-primary/12 text-ink-secondary transition hover:border-brand-accent hover:text-brand-primary"
                            >
                              <PencilLine className="h-3.5 w-3.5" />
                            </button>

                            {confirmDeleteId === guest.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteGuest(guest)}
                                className="inline-flex min-h-[34px] shrink-0 items-center rounded-full bg-[#BE123C] px-2.5 text-[11px] font-semibold text-white"
                              >
                                Hapus?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(guest.id)}
                                aria-label={`Hapus tamu ${guest.name}`}
                                className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border border-brand-primary/12 text-ink-muted transition hover:border-rose-200 hover:bg-rose-50 hover:text-[#BE123C]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Slide-Over Drawer: Add / Edit Guest */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-[70] flex justify-end bg-[#101B30]/45 backdrop-blur-sm"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="guest-drawer-title"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto border-l border-brand-border-accent bg-surface-card p-6 shadow-2xl"
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-brand-accent-dark">
                      {editingId ? "Edit Tamu" : "Tamu Baru"}
                    </p>
                    <h2
                      id="guest-drawer-title"
                      className="font-serif text-2xl font-semibold text-brand-primary"
                    >
                      {editingId ? formName || "Edit Undangan" : "Tambah ke Daftar Undangan"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Tutup form tamu"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-brand-tint hover:text-brand-primary"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form
                  id="invitation-guest-form"
                  onSubmit={handleSubmitGuest}
                  className="space-y-4"
                >
                  <div>
                    <label
                      htmlFor="inv-guest-name"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Nama Tamu
                    </label>
                    <input
                      id="inv-guest-name"
                      type="text"
                      required
                      maxLength={120}
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Mis. Budi Santoso & Pasangan"
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 px-4 text-sm text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="inv-guest-phone"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Nomor WhatsApp
                    </label>
                    <input
                      id="inv-guest-phone"
                      type="tel"
                      maxLength={24}
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="0812-3456-7890 (otomatis ke +62)"
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 px-4 text-sm text-ink-primary tabular-nums focus:border-brand-accent focus:bg-white focus:outline-none"
                    />
                  </div>

                  {/* Tag Hubungan */}
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-brand-primary">
                      Tag Tamu
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {TAG_LIST.map((t) => {
                        const active = formTag === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setFormTag(t)}
                            className={cn(
                              "min-h-[42px] rounded-2xl border px-3 text-xs font-semibold transition",
                              active
                                ? TAG_META[t].activeClass
                                : "border-brand-primary/15 bg-white text-ink-secondary hover:border-brand-accent",
                            )}
                          >
                            {TAG_META[t].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dari Pihak Pasangan A / Pasangan B / Bersama */}
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-brand-primary">
                      Undangan Dari
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { value: "partner_a", label: partnerAName },
                          { value: "partner_b", label: partnerBName },
                          { value: "joint", label: "Bersama" },
                        ] as const
                      ).map((opt) => {
                        const active = formSide === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setFormSide(opt.value)}
                            className={cn(
                              "min-h-[42px] truncate rounded-2xl border px-2.5 text-xs font-semibold transition",
                              active
                                ? "border-brand-primary bg-brand-primary text-white"
                                : "border-brand-primary/15 bg-white text-ink-secondary hover:border-brand-accent",
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="inv-guest-pax"
                        className="mb-1.5 block text-xs font-semibold text-brand-primary"
                      >
                        Jumlah Orang (Pax)
                      </label>
                      <input
                        id="inv-guest-pax"
                        type="number"
                        min={1}
                        max={20}
                        value={formPax}
                        onChange={(e) =>
                          setFormPax(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 px-4 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inv-guest-note"
                        className="mb-1.5 block text-xs font-semibold text-brand-primary"
                      >
                        Catatan (Opsional)
                      </label>
                      <input
                        id="inv-guest-note"
                        type="text"
                        maxLength={120}
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        placeholder="Teman kuliah / kantor"
                        className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-canvas/70 px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="rounded-2xl border border-[#BE123C]/25 bg-[#FFF1F2] px-4 py-3 text-xs font-semibold text-[#BE123C]"
                    >
                      {formError}
                    </p>
                  )}
                </form>
              </div>

              <div className="mt-6 flex items-center gap-2.5 border-t border-brand-primary/10 pt-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-full border border-brand-primary/15 px-4 text-xs font-semibold text-ink-secondary hover:text-brand-primary"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  form="invitation-guest-form"
                  className="inline-flex min-h-[46px] flex-[1.6] items-center justify-center gap-1.5 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-primary-soft"
                >
                  <Send className="h-3.5 w-3.5 text-brand-accent-light" />
                  <span>{editingId ? "Simpan Perubahan" : "Simpan Tamu"}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
