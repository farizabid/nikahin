"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  Film,
  GitCompareArrows,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Package,
  PencilLine,
  Phone,
  Play,
  Plus,
  Search,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  VENDOR_STATUSES,
  type VendorStatus,
  type VendorSummary,
  type VendorSurveyMedia,
} from "@repo/validation";
import { useGuestWorkspace } from "@/lib/guest-store";
import {
  MAX_SURVEY_MEDIA_PER_VENDOR,
  SURVEY_MEDIA_ACCEPT,
  deleteLocalMediaFile,
  formatMediaSize,
  getLocalMediaUrl,
  saveLocalMediaFile,
  tryPresignedR2DownloadUrl,
  tryPresignedR2Upload,
  validateSurveyMediaFile,
} from "@/lib/media-store";
import {
  cn,
  createLocalId,
  formatCompactIDR,
  formatIDR,
  parseMoneyInput,
} from "@/lib/utils";

const STATUS_LABELS: Record<VendorStatus, string> = {
  to_survey: "To Survey",
  scheduled: "Terjadwal",
  surveyed: "Sudah Survey",
  shortlist: "Shortlist",
  deal: "Deal",
  rejected: "Ditolak",
};

const MAX_COMPARE_VENDORS = 3;
const MAX_PROS_CONS_ITEMS = 20;

function toDateTimeLocalValue(value?: string | null): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 16);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return "";
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, "0");
  const dd = String(parsed.getDate()).padStart(2, "0");
  const hh = String(parsed.getHours()).padStart(2, "0");
  const min = String(parsed.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function formatSurveyDateTime(value?: string | null): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

function countSurveyMedia(media?: VendorSurveyMedia[]): {
  photos: number;
  videos: number;
  pdfs: number;
  total: number;
} {
  if (!media || media.length === 0) {
    return { photos: 0, videos: 0, pdfs: 0, total: 0 };
  }
  let photos = 0;
  let videos = 0;
  let pdfs = 0;
  for (const item of media) {
    if (item.kind === "image") photos += 1;
    else if (item.kind === "video") videos += 1;
    else if (item.kind === "pdf") pdfs += 1;
  }
  return { photos, videos, pdfs, total: media.length };
}

function formatSurveyMediaSummary(
  media?: VendorSurveyMedia[],
  separator = ", ",
): string {
  const { photos, videos, pdfs } = countSurveyMedia(media);
  const parts: string[] = [];
  if (photos > 0) parts.push(`${photos} Foto`);
  if (videos > 0) parts.push(`${videos} Video`);
  if (pdfs > 0) parts.push(`${pdfs} PDF`);
  return parts.length > 0 ? parts.join(separator) : "Belum ada media";
}

function parseVendorCategories(raw: string): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(trimmed);
  }
  return list;
}

function summarizeCategoriesBudget(
  selectedCats: string[],
  priceAmount: number,
  budgetCategories: ReadonlyArray<{ name: string; allocatedAmount: number }>,
): {
  totalAllocated: number;
  diff: number;
  hasCategories: boolean;
} {
  if (selectedCats.length === 0) {
    return { totalAllocated: 0, diff: 0, hasCategories: false };
  }
  const selectedSet = new Set(selectedCats.map((c) => c.trim().toLowerCase()));
  let totalAllocated = 0;
  for (const cat of budgetCategories) {
    if (selectedSet.has(cat.name.trim().toLowerCase())) {
      totalAllocated += cat.allocatedAmount;
    }
  }
  return {
    totalAllocated,
    diff: totalAllocated - priceAmount,
    hasCategories: true,
  };
}

function CategoryMultiSelect({
  id,
  options,
  selected,
  onChange,
  placeholder = "Pilih satu atau beberapa kategori...",
}: {
  id: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  const allFilteredSelected =
    filteredOptions.length > 0 &&
    filteredOptions.every((opt) =>
      selected.some((s) => s.toLowerCase() === opt.toLowerCase()),
    );

  const toggleOption = (cat: string) => {
    const exists = selected.some((s) => s.toLowerCase() === cat.toLowerCase());
    if (exists) {
      onChange(selected.filter((s) => s.toLowerCase() !== cat.toLowerCase()));
    } else {
      onChange([...selected, cat]);
    }
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const toRemove = new Set(filteredOptions.map((o) => o.toLowerCase()));
      onChange(selected.filter((s) => !toRemove.has(s.toLowerCase())));
    } else {
      const existing = new Set(selected.map((s) => s.toLowerCase()));
      const additions = filteredOptions.filter(
        (o) => !existing.has(o.toLowerCase()),
      );
      onChange([...selected, ...additions]);
    }
  };

  const removeOption = (cat: string) => {
    onChange(selected.filter((s) => s.toLowerCase() !== cat.toLowerCase()));
  };

  return (
    <div ref={containerRef} className="relative">
      <div
        id={id}
        role="combobox"
        tabIndex={0}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        className={cn(
          "flex min-h-[46px] w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-2xl border bg-white px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
          open ? "border-brand-accent shadow-sm" : "border-brand-primary/15",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {selected.length === 0 ? (
            <span className="px-1 text-sm text-ink-muted">{placeholder}</span>
          ) : (
            selected.map((cat) => (
              <span
                key={cat}
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-brand-border-accent bg-brand-accent-tint/80 py-1 pl-2.5 pr-1.5 text-xs font-semibold text-brand-primary"
              >
                <span className="truncate">{cat}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeOption(cat);
                  }}
                  aria-label={`Hapus kategori ${cat}`}
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-brand-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150",
            open && "rotate-180 text-brand-primary",
          )}
          aria-hidden="true"
        />
      </div>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-2xl border border-brand-border-accent bg-surface-card shadow-[0_20px_48px_-20px_rgba(16,27,48,0.28)]"
        >
          {/* Search input inside dropdown */}
          <div className="border-b border-brand-primary/10 p-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                placeholder="Cari kategori..."
                aria-label="Cari kategori vendor"
                className="min-h-[38px] w-full rounded-xl border border-brand-primary/12 bg-canvas/70 pl-8 pr-8 text-xs font-medium text-ink-primary placeholder:text-ink-muted focus:border-brand-accent focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuery("");
                  }}
                  aria-label="Hapus pencarian kategori"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-brand-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Select All row */}
          {filteredOptions.length > 0 && (
            <div className="border-b border-brand-primary/10 p-1.5">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-tint"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                    allFilteredSelected
                      ? "border-brand-primary bg-brand-primary text-brand-accent-light"
                      : "border-brand-primary/25 bg-white",
                  )}
                >
                  {allFilteredSelected && <Check className="h-3 w-3" />}
                </span>
                <span>Pilih semua</span>
              </button>
            </div>
          )}

          {/* Options list */}
          <div className="max-h-52 overflow-y-auto p-1.5">
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-3 text-center text-xs text-ink-muted">
                Kategori tidak ditemukan.
              </p>
            ) : (
              filteredOptions.map((cat) => {
                const isSelected = selected.some(
                  (s) => s.toLowerCase() === cat.toLowerCase(),
                );
                return (
                  <button
                    key={cat}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggleOption(cat)}
                    className={cn(
                      "flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold transition-colors",
                      isSelected
                        ? "bg-brand-accent-tint/80 text-brand-primary"
                        : "text-ink-primary hover:bg-brand-tint/70",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                        isSelected
                          ? "border-brand-primary bg-brand-primary text-brand-accent-light"
                          : "border-brand-primary/25 bg-white",
                      )}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{cat}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function VendorPage() {
  const {
    snapshot,
    mode,
    weddingId,
    addVendor,
    updateVendorDetails,
    updateVendorStatus,
    updateVendorMedia,
    deleteVendor,
  } = useGuestWorkspace();

  const [statusFilter, setStatusFilter] = useState<VendorStatus | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  // ST-08: Compare 2-3 vendors side-by-side
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Add vendor form state
  const [name, setName] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    "Venue",
  ]);
  const [city, setCity] = useState("Jakarta");
  const [contact, setContact] = useState("");
  const [surveyScheduledAt, setSurveyScheduledAt] = useState("");
  const [priceRaw, setPriceRaw] = useState("45.000.000");
  const [rating, setRating] = useState<number>(4.8);
  const [status, setStatus] = useState<VendorStatus>("to_survey");
  const [notes, setNotes] = useState("");
  const [draftPros, setDraftPros] = useState<string[]>([]);
  const [draftCons, setDraftCons] = useState<string[]>([]);
  const [draftProInput, setDraftProInput] = useState("");
  const [draftConInput, setDraftConInput] = useState("");
  const [draftMedia, setDraftMedia] = useState<VendorSurveyMedia[]>([]);
  const [isUploadingDraft, setIsUploadingDraft] = useState(false);

  // ST-07: Detail & Edit Survey Results Modal state
  const [detailVendorId, setDetailVendorId] = useState<string | null>(null);
  const [detailMode, setDetailMode] = useState<"view" | "edit">("view");
  const [detailSlideIdx, setDetailSlideIdx] = useState<number>(0);
  const [isUploadingDetailMedia, setIsUploadingDetailMedia] = useState(false);
  const [detailMediaFeedback, setDetailMediaFeedback] = useState<string | null>(
    null,
  );
  const [editName, setEditName] = useState("");
  const [editCategories, setEditCategories] = useState<string[]>([]);
  const [editCity, setEditCity] = useState("");
  const [editContact, setEditContact] = useState("");
  const [editStatus, setEditStatus] = useState<VendorStatus>("to_survey");
  const [editSurveyScheduledAt, setEditSurveyScheduledAt] = useState("");
  const [editPackageName, setEditPackageName] = useState("");
  const [editPriceRaw, setEditPriceRaw] = useState("");
  const [editRating, setEditRating] = useState<number>(4);
  const [editPros, setEditPros] = useState<string[]>([]);
  const [editCons, setEditCons] = useState<string[]>([]);
  const [newProInput, setNewProInput] = useState("");
  const [newConInput, setNewConInput] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [detailError, setDetailError] = useState<string | null>(null);
  const [confirmDeleteVendor, setConfirmDeleteVendor] = useState(false);

  // Survey gallery modal state
  const [galleryVendorId, setGalleryVendorId] = useState<string | null>(null);
  const [activeMediaId, setActiveMediaId] = useState<string | null>(null);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);
  const [galleryFeedback, setGalleryFeedback] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);

  // Resolved ObjectURL / remote URL cache keyed by media.id
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const mediaUrlsRef = useRef<Record<string, string>>({});
  mediaUrlsRef.current = mediaUrls;
  const inflightMediaRef = useRef<Set<string>>(new Set());

  const draftFileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);
  const detailFileInputRef = useRef<HTMLInputElement | null>(null);

  const allMediaItems = useMemo(() => {
    const items: VendorSurveyMedia[] = [...draftMedia];
    for (const vendor of snapshot.vendors) {
      if (vendor.surveyMedia && vendor.surveyMedia.length > 0) {
        items.push(...vendor.surveyMedia);
      }
    }
    return items;
  }, [draftMedia, snapshot.vendors]);

  // Hydrate ObjectURLs from IndexedDB (or presigned R2 URLs when authenticated)
  useEffect(() => {
    let cancelled = false;

    const unresolved = allMediaItems.filter(
      (item) =>
        !mediaUrlsRef.current[item.id] &&
        !inflightMediaRef.current.has(item.id),
    );
    if (unresolved.length === 0) return;

    for (const item of unresolved) {
      inflightMediaRef.current.add(item.id);
      void (async () => {
        try {
          let resolvedUrl: string | null = item.url ?? null;

          if (!resolvedUrl && item.localMediaId) {
            resolvedUrl = await getLocalMediaUrl(item.localMediaId);
          }

          if (
            !resolvedUrl &&
            item.storageKey &&
            mode === "authenticated" &&
            weddingId
          ) {
            resolvedUrl = await tryPresignedR2DownloadUrl(
              weddingId,
              item.storageKey,
            );
          }

          if (cancelled) {
            if (resolvedUrl && resolvedUrl.startsWith("blob:")) {
              URL.revokeObjectURL(resolvedUrl);
            }
            return;
          }

          if (resolvedUrl) {
            setMediaUrls((prev) =>
              prev[item.id] ? prev : { ...prev, [item.id]: resolvedUrl },
            );
          }
        } finally {
          inflightMediaRef.current.delete(item.id);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [allMediaItems, mode, weddingId]);

  // Revoke blob ObjectURLs on page unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      for (const url of Object.values(mediaUrlsRef.current)) {
        if (url.startsWith("blob:")) {
          URL.revokeObjectURL(url);
        }
      }
    };
  }, []);

  const availableCategories = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    const pushUnique = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      result.push(trimmed);
    };

    for (const cat of snapshot.budgetCategories) {
      pushUnique(cat.name);
    }
    pushUnique("Dokumentasi");
    pushUnique("WO & MC");
    for (const v of snapshot.vendors) {
      for (const cat of parseVendorCategories(v.category)) {
        pushUnique(cat);
      }
    }
    return result;
  }, [snapshot.budgetCategories, snapshot.vendors]);

  const filteredVendors = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return snapshot.vendors.filter((v) => {
      if (statusFilter !== "all" && v.status !== statusFilter) return false;
      if (categoryFilter !== "all") {
        const vendorCats = parseVendorCategories(v.category);
        const matchesCat = vendorCats.some(
          (c) => c.toLowerCase() === categoryFilter.toLowerCase(),
        );
        if (!matchesCat) return false;
      }
      if (query) {
        const hay = `${v.name} ${v.category} ${v.city} ${v.packageName ?? ""} ${v.contact ?? ""} ${v.notes}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [snapshot.vendors, statusFilter, categoryFilter, searchQuery]);

  const detailVendor = useMemo(
    () =>
      detailVendorId
        ? (snapshot.vendors.find((v) => v.id === detailVendorId) ?? null)
        : null,
    [detailVendorId, snapshot.vendors],
  );

  const detailMediaList = useMemo(
    () => detailVendor?.surveyMedia ?? [],
    [detailVendor],
  );

  const safeDetailSlideIdx =
    detailMediaList.length > 0
      ? Math.min(detailSlideIdx, detailMediaList.length - 1)
      : 0;
  const activeDetailSlide = detailMediaList[safeDetailSlideIdx] ?? null;

  const selectedVendors = useMemo(
    () =>
      selectedCompareIds
        .map((id) => snapshot.vendors.find((v) => v.id === id))
        .filter((v): v is VendorSummary => Boolean(v)),
    [selectedCompareIds, snapshot.vendors],
  );

  const galleryVendor = useMemo(
    () =>
      galleryVendorId
        ? (snapshot.vendors.find((v) => v.id === galleryVendorId) ?? null)
        : null,
    [galleryVendorId, snapshot.vendors],
  );

  const galleryMediaList = galleryVendor?.surveyMedia ?? [];

  const activeGalleryMedia = useMemo(() => {
    if (galleryMediaList.length === 0) return null;
    return (
      galleryMediaList.find((m) => m.id === activeMediaId) ??
      galleryMediaList[0] ??
      null
    );
  }, [activeMediaId, galleryMediaList]);

  useEffect(() => {
    if (!showCompareModal && !galleryVendorId && !detailVendorId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowCompareModal(false);
        setGalleryVendorId(null);
        setDetailVendorId(null);
        setConfirmDeleteVendor(false);
        return;
      }
      if (
        detailVendorId &&
        detailMode === "view" &&
        detailMediaList.length > 1
      ) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setDetailSlideIdx((prev) =>
            prev <= 0 ? detailMediaList.length - 1 : prev - 1,
          );
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          setDetailSlideIdx((prev) =>
            prev >= detailMediaList.length - 1 ? 0 : prev + 1,
          );
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    showCompareModal,
    galleryVendorId,
    detailVendorId,
    detailMode,
    detailMediaList.length,
  ]);

  const openVendorDetail = (
    vendor: VendorSummary,
    initialMode: "view" | "edit" = "view",
  ) => {
    setDetailVendorId(vendor.id);
    setDetailMode(initialMode);
    setDetailSlideIdx(0);
    setDetailMediaFeedback(null);
    setEditName(vendor.name);
    setEditCategories(parseVendorCategories(vendor.category));
    setEditCity(vendor.city ?? "");
    setEditContact(vendor.contact ?? "");
    setEditStatus(vendor.status);
    setEditSurveyScheduledAt(toDateTimeLocalValue(vendor.surveyScheduledAt));
    setEditPackageName(vendor.packageName ?? "");
    setEditPriceRaw(
      vendor.quotedPrice > 0 ? vendor.quotedPrice.toLocaleString("id-ID") : "0",
    );
    setEditRating(vendor.rating);
    setEditPros(vendor.pros ? [...vendor.pros] : []);
    setEditCons(vendor.cons ? [...vendor.cons] : []);
    setNewProInput("");
    setNewConInput("");
    setEditNotes(vendor.notes ?? "");
    setDetailError(null);
    setConfirmDeleteVendor(false);
  };

  const handleAddProItem = () => {
    const clean = newProInput.trim().slice(0, 200);
    if (!clean) return;
    if (editPros.length >= MAX_PROS_CONS_ITEMS) {
      setDetailError(`Maksimal ${MAX_PROS_CONS_ITEMS} poin plus.`);
      return;
    }
    setEditPros((prev) => [...prev, clean]);
    setNewProInput("");
    setDetailError(null);
  };

  const handleAddConItem = () => {
    const clean = newConInput.trim().slice(0, 200);
    if (!clean) return;
    if (editCons.length >= MAX_PROS_CONS_ITEMS) {
      setDetailError(`Maksimal ${MAX_PROS_CONS_ITEMS} poin minus.`);
      return;
    }
    setEditCons((prev) => [...prev, clean]);
    setNewConInput("");
    setDetailError(null);
  };

  const handleSaveVendorDetail = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!detailVendor) return;
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setDetailError("Nama vendor wajib diisi.");
      return;
    }
    if (editCategories.length === 0) {
      setDetailError("Pilih minimal 1 kategori vendor.");
      return;
    }
    const res = updateVendorDetails(detailVendor.id, {
      name: trimmedName,
      category: editCategories.join(", "),
      city: editCity.trim(),
      contact: editContact.trim(),
      status: editStatus,
      surveyScheduledAt: editSurveyScheduledAt.trim()
        ? editSurveyScheduledAt.trim()
        : null,
      packageName: editPackageName.trim(),
      quotedPrice:
        editPriceRaw.trim() === "" ? 0 : parseMoneyInput(editPriceRaw),
      rating: editRating,
      pros: editPros,
      cons: editCons,
      notes: editNotes.trim(),
    });
    if (!res.ok) {
      setDetailError(res.error ?? "Gagal memperbarui detail vendor.");
      return;
    }
    setDetailMode("view");
    setConfirmDeleteVendor(false);
    setDetailMediaFeedback(`Detail ${trimmedName} berhasil diperbarui.`);
    setFeedback(`Detail & hasil survey ${trimmedName} berhasil diperbarui.`);
  };

  const handleDeleteDetailVendor = () => {
    if (!detailVendor) return;
    const deletedName = detailVendor.name;
    const deletedId = detailVendor.id;
    const res = deleteVendor(deletedId);
    if (!res.ok) {
      setDetailError(res.error ?? "Gagal menghapus vendor.");
      return;
    }
    setSelectedCompareIds((prev) => prev.filter((id) => id !== deletedId));
    setDetailVendorId(null);
    setConfirmDeleteVendor(false);
    setFeedback(`Vendor ${deletedName} telah dihapus dari daftar.`);
  };

  const processSelectedFiles = useCallback(
    async (
      files: FileList | File[],
      existingCount: number,
    ): Promise<{ added: VendorSurveyMedia[]; errors: string[] }> => {
      const fileArray = Array.from(files);
      const remainingSlots = MAX_SURVEY_MEDIA_PER_VENDOR - existingCount;
      const errors: string[] = [];
      const added: VendorSurveyMedia[] = [];

      if (remainingSlots <= 0) {
        errors.push(
          `Maksimal ${MAX_SURVEY_MEDIA_PER_VENDOR} file dokumentasi per vendor.`,
        );
        return { added, errors };
      }

      if (fileArray.length > remainingSlots) {
        errors.push(
          `Hanya ${remainingSlots} file pertama yang diproses (maksimal ${MAX_SURVEY_MEDIA_PER_VENDOR} file per vendor).`,
        );
      }

      const toProcess = fileArray.slice(0, remainingSlots);

      for (const file of toProcess) {
        const validation = validateSurveyMediaFile(file);
        if (!validation.ok) {
          errors.push(`${file.name}: ${validation.error}`);
          continue;
        }

        const mediaId = createLocalId("med");
        const savedLocal = await saveLocalMediaFile(mediaId, file);

        let r2Result: { storageKey: string } | null = null;
        if (mode === "authenticated" && weddingId) {
          r2Result = await tryPresignedR2Upload(
            weddingId,
            file,
            validation.mimeType,
          );
        }

        if (!savedLocal && !r2Result) {
          errors.push(
            `${file.name}: Gagal menyimpan file ke penyimpanan perangkat.`,
          );
          continue;
        }

        // Instant preview ObjectURL so user sees media immediately
        if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
          const objectUrl = URL.createObjectURL(file);
          setMediaUrls((prev) => ({ ...prev, [mediaId]: objectUrl }));
        }

        added.push({
          id: mediaId,
          name: file.name.trim().slice(0, 200) || "media-survey",
          kind: validation.kind,
          mimeType: validation.mimeType,
          sizeBytes: file.size,
          ...(savedLocal ? { localMediaId: mediaId } : {}),
          ...(r2Result ? { storageKey: r2Result.storageKey } : {}),
          createdAt: new Date().toISOString(),
        });
      }

      return { added, errors };
    },
    [mode, weddingId],
  );

  const handleDraftFilesChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingDraft(true);
    try {
      const { added, errors } = await processSelectedFiles(
        files,
        draftMedia.length,
      );
      if (added.length > 0) {
        setDraftMedia((prev) =>
          [...prev, ...added].slice(0, MAX_SURVEY_MEDIA_PER_VENDOR),
        );
      }
      if (errors.length > 0) {
        setFeedback(errors[0] ?? "Beberapa file tidak dapat diunggah.");
      }
    } finally {
      setIsUploadingDraft(false);
      e.target.value = "";
    }
  };

  const handleRemoveDraftMedia = (media: VendorSurveyMedia) => {
    setDraftMedia((prev) => prev.filter((item) => item.id !== media.id));
    if (media.localMediaId) {
      void deleteLocalMediaFile(media.localMediaId);
    }
    const existingUrl = mediaUrlsRef.current[media.id];
    if (existingUrl && existingUrl.startsWith("blob:")) {
      URL.revokeObjectURL(existingUrl);
    }
    setMediaUrls((prev) => {
      if (!(media.id in prev)) return prev;
      const next = { ...prev };
      delete next[media.id];
      return next;
    });
  };

  const handleCancelAddForm = () => {
    for (const item of draftMedia) {
      if (item.localMediaId) {
        void deleteLocalMediaFile(item.localMediaId);
      }
      const existingUrl = mediaUrlsRef.current[item.id];
      if (existingUrl && existingUrl.startsWith("blob:")) {
        URL.revokeObjectURL(existingUrl);
      }
    }
    setDraftMedia([]);
    setShowAddForm(false);
  };

  const handleGalleryFilesChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !galleryVendor) return;

    setIsUploadingGallery(true);
    setGalleryFeedback(null);
    try {
      const currentList = galleryVendor.surveyMedia ?? [];
      const { added, errors } = await processSelectedFiles(
        files,
        currentList.length,
      );
      if (added.length > 0) {
        const nextList = [...currentList, ...added].slice(
          0,
          MAX_SURVEY_MEDIA_PER_VENDOR,
        );
        updateVendorMedia(galleryVendor.id, nextList);
        setActiveMediaId(added[0]?.id ?? null);
        setGalleryFeedback(
          `${added.length} dokumentasi survey berhasil ditambahkan.`,
        );
      }
      if (errors.length > 0) {
        setGalleryFeedback(errors[0] ?? "Beberapa file tidak dapat diunggah.");
      }
    } finally {
      setIsUploadingGallery(false);
      e.target.value = "";
    }
  };

  const handleDeleteGalleryMedia = (media: VendorSurveyMedia) => {
    if (!galleryVendor) return;
    const currentList = galleryVendor.surveyMedia ?? [];
    const nextList = currentList.filter((item) => item.id !== media.id);
    updateVendorMedia(galleryVendor.id, nextList);

    if (media.localMediaId) {
      void deleteLocalMediaFile(media.localMediaId);
    }
    const existingUrl = mediaUrlsRef.current[media.id];
    if (existingUrl && existingUrl.startsWith("blob:")) {
      URL.revokeObjectURL(existingUrl);
    }
    setMediaUrls((prev) => {
      if (!(media.id in prev)) return prev;
      const next = { ...prev };
      delete next[media.id];
      return next;
    });

    if (activeMediaId === media.id) {
      setActiveMediaId(nextList[0]?.id ?? null);
    }
    setGalleryFeedback("Media survey dihapus.");
  };

  const handleDetailFilesChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !detailVendor) return;

    setIsUploadingDetailMedia(true);
    setDetailMediaFeedback(null);
    try {
      const currentList = detailVendor.surveyMedia ?? [];
      const { added, errors } = await processSelectedFiles(
        files,
        currentList.length,
      );
      if (added.length > 0) {
        const nextList = [...currentList, ...added].slice(
          0,
          MAX_SURVEY_MEDIA_PER_VENDOR,
        );
        updateVendorMedia(detailVendor.id, nextList);
        setDetailSlideIdx(
          Math.min(currentList.length, Math.max(0, nextList.length - 1)),
        );
        setDetailMediaFeedback(
          `${added.length} dokumentasi survey berhasil ditambahkan.`,
        );
      }
      if (errors.length > 0) {
        setDetailMediaFeedback(
          errors[0] ?? "Beberapa file tidak dapat diunggah.",
        );
      }
    } finally {
      setIsUploadingDetailMedia(false);
      e.target.value = "";
    }
  };

  const handleDeleteDetailMedia = (media: VendorSurveyMedia) => {
    if (!detailVendor) return;
    const currentList = detailVendor.surveyMedia ?? [];
    const nextList = currentList.filter((item) => item.id !== media.id);
    updateVendorMedia(detailVendor.id, nextList);

    if (media.localMediaId) {
      void deleteLocalMediaFile(media.localMediaId);
    }
    const existingUrl = mediaUrlsRef.current[media.id];
    if (existingUrl && existingUrl.startsWith("blob:")) {
      URL.revokeObjectURL(existingUrl);
    }
    setMediaUrls((prev) => {
      if (!(media.id in prev)) return prev;
      const next = { ...prev };
      delete next[media.id];
      return next;
    });

    setDetailSlideIdx((prev) =>
      nextList.length === 0 ? 0 : Math.min(prev, nextList.length - 1),
    );
    setDetailMediaFeedback("Media survey dihapus.");
  };

  const openVendorGallery = (vendor: VendorSummary) => {
    setGalleryVendorId(vendor.id);
    setActiveMediaId(vendor.surveyMedia?.[0]?.id ?? null);
    setGalleryFeedback(null);
  };

  const toggleCompareVendor = (vendorId: string) => {
    setSelectedCompareIds((prev) => {
      if (prev.includes(vendorId)) {
        return prev.filter((id) => id !== vendorId);
      }
      if (prev.length >= MAX_COMPARE_VENDORS) {
        setFeedback(
          `Maksimal ${MAX_COMPARE_VENDORS} vendor dapat dibandingkan sekaligus.`,
        );
        return prev;
      }
      return [...prev, vendorId];
    });
  };

  const handleAddVendor = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selectedCategories.length === 0) {
      setFeedback("Pilih minimal 1 kategori vendor terlebih dahulu.");
      return;
    }
    const res = addVendor({
      name: name.trim(),
      category: selectedCategories.join(", "),
      city: city.trim(),
      contact: contact.trim(),
      surveyScheduledAt: surveyScheduledAt.trim()
        ? surveyScheduledAt.trim()
        : null,
      quotedPrice: parseMoneyInput(priceRaw),
      rating,
      status,
      pros: draftPros,
      cons: draftCons,
      notes: notes.trim(),
      ...(draftMedia.length > 0 ? { surveyMedia: draftMedia } : {}),
    });
    if (!res.ok) {
      setFeedback(res.error ?? "Gagal menambah vendor.");
      return;
    }
    setName("");
    setContact("");
    setSurveyScheduledAt("");
    setNotes("");
    setDraftPros([]);
    setDraftCons([]);
    setDraftProInput("");
    setDraftConInput("");
    setRating(4.8);
    setDraftMedia([]);
    setShowAddForm(false);
    setFeedback(
      draftMedia.length > 0
        ? `Vendor baru + ${draftMedia.length} dokumentasi survey berhasil disimpan.`
        : "Vendor baru berhasil masuk daftar survey.",
    );
  };

  const lowestQuotedPrice = useMemo(() => {
    const priced = selectedVendors
      .map((v) => v.quotedPrice)
      .filter((p) => p > 0);
    if (priced.length < 2) return null;
    const min = Math.min(...priced);
    const max = Math.max(...priced);
    return min < max ? min : null;
  }, [selectedVendors]);

  const highestRating = useMemo(() => {
    if (selectedVendors.length < 2) return null;
    const ratings = selectedVendors.map((v) => v.rating);
    const max = Math.max(...ratings);
    const min = Math.min(...ratings);
    return max > min ? max : null;
  }, [selectedVendors]);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-accent-dark">
            Pilar 3 · Vendor Potensial &amp; Survey
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-brand-primary sm:text-5xl">
            Kurasi Kandidat Terbaik
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {selectedVendors.length > 0 && (
            <button
              type="button"
              disabled={selectedVendors.length < 2}
              onClick={() => setShowCompareModal(true)}
              className={cn(
                "inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
                selectedVendors.length >= 2
                  ? "border border-brand-accent bg-brand-accent-tint text-brand-primary shadow-sm hover:-translate-y-0.5 hover:bg-brand-accent/25"
                  : "cursor-not-allowed border border-brand-primary/12 bg-white/80 text-ink-muted",
              )}
            >
              <GitCompareArrows className="h-4 w-4 text-brand-accent-dark" />
              <span>Bandingkan ({selectedVendors.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-semibold text-white shadow-spatial-soft transition-transform hover:-translate-y-0.5 hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <Plus className="h-4 w-4 text-brand-accent-light" />
            <span>Tambah Vendor</span>
          </button>
        </div>
      </div>

      {/* ST-08 Comparison Selection Bar */}
      {selectedVendors.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-border-accent bg-white/95 px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
            <span className="font-semibold text-brand-primary">
              Dipilih untuk komparasi ({selectedVendors.length}/
              {MAX_COMPARE_VENDORS}):
            </span>
            {selectedVendors.map((v) => (
              <span
                key={v.id}
                className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-1 font-medium text-brand-primary"
              >
                {v.name}
                <button
                  type="button"
                  onClick={() => toggleCompareVendor(v.id)}
                  aria-label={`Hapus ${v.name} dari perbandingan`}
                  className="ml-0.5 rounded-full p-0.5 text-ink-muted hover:text-brand-primary"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {selectedVendors.length === 1 && (
              <span className="text-brand-accent-dark">
                Pilih minimal 1 vendor lagi untuk mulai membandingkan.
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCompareIds([])}
              className="min-h-[44px] rounded-full px-3 text-xs font-semibold text-ink-secondary hover:bg-brand-tint hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              Reset
            </button>
            <button
              type="button"
              disabled={selectedVendors.length < 2}
              onClick={() => setShowCompareModal(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              <GitCompareArrows className="h-3.5 w-3.5 text-brand-accent-light" />
              <span>Bandingkan ({selectedVendors.length})</span>
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand-border-accent bg-brand-accent-tint/90 px-4 py-3 text-sm font-medium text-brand-primary">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="min-h-[44px] shrink-0 px-2 text-xs font-semibold text-brand-accent-dark underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Add Vendor Form */}
      {showAddForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleAddVendor}
          className="spatial-surface rounded-[28px] border border-brand-accent/35 p-5 sm:p-6"
        >
          <h2 className="font-serif text-2xl font-semibold text-brand-primary">
            Tambah Kandidat Vendor
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="ven-name"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Nama Vendor
              </label>
              <input
                id="ven-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Taman Melati Ballroom"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ven-category"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Kategori (bisa pilih lebih dari 1)
              </label>
              <CategoryMultiSelect
                id="ven-category"
                options={availableCategories}
                selected={selectedCategories}
                onChange={setSelectedCategories}
              />
            </div>

            <div>
              <label
                htmlFor="ven-city"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Kota / Area
              </label>
              <input
                id="ven-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Jakarta / Bandung"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ven-contact"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Kontak (WA / IG / Telp)
              </label>
              <input
                id="ven-contact"
                type="text"
                maxLength={160}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="0812-xxxx / @vendor.id"
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ven-price"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Estimasi Paket (Rp)
              </label>
              <input
                id="ven-price"
                type="text"
                inputMode="numeric"
                value={priceRaw}
                onChange={(e) => {
                  const num = parseMoneyInput(e.target.value);
                  setPriceRaw(num > 0 ? num.toLocaleString("id-ID") : "");
                }}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
              />
              {(() => {
                const enteredPrice = parseMoneyInput(priceRaw);
                const info = summarizeCategoriesBudget(
                  selectedCategories,
                  enteredPrice,
                  snapshot.budgetCategories,
                );
                if (!info.hasCategories) return null;
                if (info.totalAllocated <= 0) {
                  return (
                    <p className="mt-1.5 text-[11px] font-medium text-ink-muted tabular-nums">
                      Budget kategori terpilih belum diatur (Rp 0)
                    </p>
                  );
                }
                const isOver = enteredPrice > info.totalAllocated;
                return (
                  <p
                    className={cn(
                      "mt-1.5 text-[11px] font-medium tabular-nums",
                      isOver ? "text-[#BE123C]" : "text-[#0B6E64]",
                    )}
                  >
                    Budget: {formatCompactIDR(info.totalAllocated)} ·{" "}
                    {isOver
                      ? `Melebihi +${formatCompactIDR(Math.abs(info.diff))}`
                      : `Masuk budget (sisa ${formatCompactIDR(info.diff)})`}
                  </p>
                );
              })()}
            </div>

            <div>
              <label
                htmlFor="ven-status"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Status
              </label>
              <select
                id="ven-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as VendorStatus)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 py-2.5 text-sm font-medium leading-normal text-ink-primary focus:border-brand-accent focus:outline-none"
              >
                {VENDOR_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div
              className={cn(
                "rounded-2xl transition-colors",
                status === "scheduled" &&
                  "border border-brand-accent bg-brand-accent-tint/45 p-2.5",
              )}
            >
              <label
                htmlFor="ven-survey-schedule"
                className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold text-brand-primary"
              >
                <span>Jadwal Survey</span>
                {status === "scheduled" && (
                  <span className="rounded-full bg-brand-primary px-2 py-0.5 text-[10px] font-semibold text-white">
                    Tahap Terjadwal
                  </span>
                )}
              </label>
              <input
                id="ven-survey-schedule"
                type="datetime-local"
                value={surveyScheduledAt}
                onChange={(e) => setSurveyScheduledAt(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>

            {/* Rating 1-5 Picker */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-brand-primary">
                Rating Survey ({rating.toFixed(1)} / 5.0)
              </span>
              <div
                role="radiogroup"
                aria-label="Rating vendor 1 sampai 5"
                className="flex min-h-[46px] items-center justify-between gap-1 rounded-2xl border border-brand-primary/15 bg-white px-2.5"
              >
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const active = Math.round(rating) >= starValue;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      role="radio"
                      aria-checked={Math.round(rating) === starValue}
                      aria-label={`Beri rating ${starValue} dari 5`}
                      onClick={() => setRating(starValue)}
                      className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-brand-accent-tint/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <Star
                        className={cn(
                          "h-5 w-5 transition-colors",
                          active
                            ? "fill-brand-accent text-brand-accent"
                            : "text-brand-primary/25",
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {(status === "surveyed" ||
              status === "deal" ||
              status === "rejected") && (
              <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 gap-4 rounded-2xl border border-brand-border-accent bg-brand-accent-tint/35 p-4 md:grid-cols-2">
                {/* Draft Poin Plus */}
                <div>
                  <label
                    htmlFor="ven-draft-pro"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-700"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Poin Plus ({draftPros.length})</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="ven-draft-pro"
                      type="text"
                      maxLength={200}
                      value={draftProInput}
                      onChange={(e) => setDraftProInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const clean = draftProInput.trim().slice(0, 200);
                          if (clean && draftPros.length < MAX_PROS_CONS_ITEMS) {
                            setDraftPros((prev) => [...prev, clean]);
                            setDraftProInput("");
                          }
                        }
                      }}
                      placeholder="Mis. Parkir luas, bonus test food..."
                      className="min-h-[44px] flex-1 rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = draftProInput.trim().slice(0, 200);
                        if (clean && draftPros.length < MAX_PROS_CONS_ITEMS) {
                          setDraftPros((prev) => [...prev, clean]);
                          setDraftProInput("");
                        }
                      }}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-2xl bg-emerald-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                    >
                      + Plus
                    </button>
                  </div>
                  {draftPros.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {draftPros.map((item, idx) => (
                        <span
                          key={`draft-pro-${idx}-${item}`}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-emerald-50 py-1 pl-3 pr-2 text-xs font-medium text-emerald-800"
                        >
                          <span className="truncate">{item}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPros((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            aria-label={`Hapus poin plus ${item}`}
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-200/70"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Draft Poin Minus */}
                <div>
                  <label
                    htmlFor="ven-draft-con"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-700"
                  >
                    <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Poin Minus ({draftCons.length})</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="ven-draft-con"
                      type="text"
                      maxLength={200}
                      value={draftConInput}
                      onChange={(e) => setDraftConInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const clean = draftConInput.trim().slice(0, 200);
                          if (clean && draftCons.length < MAX_PROS_CONS_ITEMS) {
                            setDraftCons((prev) => [...prev, clean]);
                            setDraftConInput("");
                          }
                        }
                      }}
                      placeholder="Mis. Jam tutup ketat, charge lembur..."
                      className="min-h-[44px] flex-1 rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = draftConInput.trim().slice(0, 200);
                        if (clean && draftCons.length < MAX_PROS_CONS_ITEMS) {
                          setDraftCons((prev) => [...prev, clean]);
                          setDraftConInput("");
                        }
                      }}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-2xl bg-rose-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
                    >
                      + Minus
                    </button>
                  </div>
                  {draftCons.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {draftCons.map((item, idx) => (
                        <span
                          key={`draft-con-${idx}-${item}`}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-rose-50 py-1 pl-3 pr-2 text-xs font-medium text-rose-800"
                        >
                          <span className="truncate">{item}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftCons((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            aria-label={`Hapus poin minus ${item}`}
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-rose-700 hover:bg-rose-200/70"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="ven-notes"
                className="mb-1.5 block text-xs font-semibold text-brand-primary"
              >
                Catatan Survey
              </label>
              <input
                id="ven-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Kelebihan / hal penting (parkir, pencahayaan, paket bonus)..."
                className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
              />
            </div>
          </div>

          {/* Survey Media Upload Area (Photos, Videos, PDF) */}
          <div className="mt-5 rounded-2xl border border-dashed border-brand-accent/55 bg-brand-tint/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-brand-primary">
                  Foto &amp; Video Survey (Maks {MAX_SURVEY_MEDIA_PER_VENDOR}{" "}
                  file)
                </p>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Foto JPG/PNG/WebP &amp; PDF maks 5 MB · Video MP4/WebM/MOV
                  maks 25 MB. Tersimpan aman di perangkat.
                </p>
              </div>

              <input
                ref={draftFileInputRef}
                id="ven-survey-media"
                type="file"
                multiple
                accept={SURVEY_MEDIA_ACCEPT}
                onChange={handleDraftFilesChange}
                className="sr-only"
              />
              <button
                type="button"
                disabled={
                  isUploadingDraft ||
                  draftMedia.length >= MAX_SURVEY_MEDIA_PER_VENDOR
                }
                onClick={() => draftFileInputRef.current?.click()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-brand-accent bg-white px-4 text-xs font-semibold text-brand-primary shadow-sm transition-colors hover:bg-brand-accent-tint/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isUploadingDraft ? (
                  <Loader2 className="h-4 w-4 animate-spin text-brand-accent-dark" />
                ) : (
                  <Upload className="h-4 w-4 text-brand-accent-dark" />
                )}
                <span>
                  {isUploadingDraft
                    ? "Memproses..."
                    : `Unggah Foto / Video (${draftMedia.length}/${MAX_SURVEY_MEDIA_PER_VENDOR})`}
                </span>
              </button>
            </div>

            {draftMedia.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {draftMedia.map((media) => {
                  const previewUrl = mediaUrls[media.id] ?? media.url;
                  return (
                    <div
                      key={media.id}
                      className="group relative overflow-hidden rounded-2xl border border-brand-primary/12 bg-white shadow-sm"
                    >
                      <div className="relative aspect-[4/3] w-full bg-brand-tint/60">
                        {media.kind === "image" && previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={media.name}
                            className="h-full w-full object-cover"
                          />
                        ) : media.kind === "video" && previewUrl ? (
                          <>
                            <video
                              src={previewUrl}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#101B30]/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                              <Play className="h-2.5 w-2.5 fill-current" />
                              Video
                            </span>
                          </>
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center">
                            <FileText className="h-6 w-6 text-brand-accent-dark" />
                            <span className="rounded-full bg-brand-accent-tint px-2 py-0.5 text-[10px] font-semibold text-brand-primary">
                              PDF
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveDraftMedia(media)}
                          aria-label={`Hapus ${media.name}`}
                          className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#101B30]/80 text-white transition-colors hover:bg-semantic-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="px-2.5 py-2">
                        <p className="truncate text-[11px] font-semibold text-brand-primary">
                          {media.name}
                        </p>
                        <p className="text-[10px] text-ink-muted">
                          {formatMediaSize(media.sizeBytes)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={handleCancelAddForm}
              className="min-h-[44px] rounded-full px-5 text-sm font-medium text-ink-secondary hover:bg-brand-tint"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isUploadingDraft}
              className="min-h-[44px] rounded-full bg-brand-primary px-6 text-sm font-semibold text-white hover:bg-brand-primary-soft disabled:opacity-60"
            >
              Simpan Vendor
            </button>
          </div>
        </motion.form>
      )}

      {/* ST-07: Search + Category Filter Bar + 6-Stage Pipeline Filter Pills */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-7 lg:col-span-8">
            <label htmlFor="vendor-search" className="sr-only">
              Cari nama vendor
            </label>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="vendor-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama vendor, paket, atau kota..."
              className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white/95 pl-11 pr-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-accent focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian vendor"
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-brand-tint hover:text-brand-primary"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="sm:col-span-5 lg:col-span-4">
            <label htmlFor="vendor-category-filter" className="sr-only">
              Filter kategori vendor
            </label>
            <select
              id="vendor-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white/95 px-4 py-2.5 text-sm font-medium leading-normal text-brand-primary focus:border-brand-accent focus:outline-none"
            >
              <option value="all">Semua Kategori ({snapshot.vendors.length})</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={cn(
              "min-h-[44px] rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:text-sm",
              statusFilter === "all"
                ? "bg-brand-primary text-white shadow-sm"
                : "bg-white/90 text-ink-secondary hover:text-brand-primary",
            )}
          >
            Semua ({snapshot.vendors.length})
          </button>
          {VENDOR_STATUSES.map((st) => {
            const count = snapshot.vendors.filter((v) => v.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "min-h-[44px] rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:text-sm",
                  statusFilter === st
                    ? "bg-brand-primary text-white shadow-sm"
                    : "bg-white/90 text-ink-secondary hover:text-brand-primary",
                )}
              >
                {STATUS_LABELS[st]} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Vendor Gallery */}
      {filteredVendors.length === 0 ? (
        <div className="spatial-surface rounded-[28px] p-10 text-center">
          <p className="font-serif text-2xl font-semibold text-brand-primary">
            Belum ada vendor di tahap ini
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            Tambahkan kandidat baru atau pindahkan tahap vendor yang sudah ada.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredVendors.map((vendor) => {
            const isSelected = selectedCompareIds.includes(vendor.id);
            const isMaxedOut =
              !isSelected && selectedCompareIds.length >= MAX_COMPARE_VENDORS;

            const mediaList = vendor.surveyMedia ?? [];
            const mediaCounts = countSurveyMedia(mediaList);
            const firstPhotoItem = mediaList.find((m) => m.kind === "image");
            const firstVideoItem = mediaList.find((m) => m.kind === "video");
            const resolvedCoverPhoto =
              vendor.photoUrl ||
              (firstPhotoItem
                ? (mediaUrls[firstPhotoItem.id] ?? firstPhotoItem.url)
                : undefined);
            const resolvedCoverVideo =
              !resolvedCoverPhoto && firstVideoItem
                ? (mediaUrls[firstVideoItem.id] ?? firstVideoItem.url)
                : undefined;

            return (
              <article
                key={vendor.id}
                onClick={() => openVendorDetail(vendor, "view")}
                className={cn(
                  "spatial-surface group flex cursor-pointer flex-col overflow-hidden rounded-[28px] transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-accent/45 hover:shadow-md",
                  isSelected &&
                    "ring-2 ring-brand-accent ring-offset-2 ring-offset-canvas",
                )}
              >
                {resolvedCoverPhoto ? (
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-brand-primary/10">
                    <img
                      src={resolvedCoverPhoto}
                      alt={vendor.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#101B30]/80 px-3 py-1 text-[11px] font-semibold text-white">
                        {vendor.category}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#101B30]/80 px-2.5 py-1 text-[11px] font-semibold text-[#F7E5B8]">
                        <Star className="h-3 w-3 fill-[#EAD093] text-[#EAD093]" />
                        {vendor.rating.toFixed(1)}
                      </span>
                    </div>
                    {mediaCounts.total > 0 && (
                      <div className="absolute bottom-3 left-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#101B30]/85 px-3 py-1 text-[11px] font-semibold text-white">
                          <Camera className="h-3 w-3 text-[#EAD093]" />
                          {formatSurveyMediaSummary(mediaList, " · ")}
                        </span>
                      </div>
                    )}
                  </div>
                ) : resolvedCoverVideo ? (
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-black">
                    <video
                      src={resolvedCoverVideo}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover opacity-90"
                    />
                    <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#101B30]/85 px-3 py-1 text-[11px] font-semibold text-white">
                        {vendor.category}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#101B30]/85 px-2.5 py-1 text-[11px] font-semibold text-[#F7E5B8]">
                        <Star className="h-3 w-3 fill-[#EAD093] text-[#EAD093]" />
                        {vendor.rating.toFixed(1)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openVendorDetail(vendor, "view");
                      }}
                      aria-label={`Putar video survey ${vendor.name}`}
                      className="absolute inset-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#101B30]/85 text-[#F7E5B8] shadow-lg transition-transform hover:scale-105">
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      </span>
                    </button>
                    <div className="pointer-events-none absolute bottom-3 left-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#101B30]/85 px-3 py-1 text-[11px] font-semibold text-white">
                        <Film className="h-3 w-3 text-[#EAD093]" />
                        {formatSurveyMediaSummary(mediaList, " · ")}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between bg-gradient-to-br from-brand-primary to-brand-primary-soft px-5 py-5 text-white">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12 text-brand-accent-light">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-brand-accent-light">
                          {vendor.category}
                        </span>
                        {mediaCounts.total > 0 && (
                          <span className="mt-0.5 block text-[11px] font-medium text-white/85">
                            {formatSurveyMediaSummary(mediaList, " · ")}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-brand-accent-light">
                      <Star className="h-3 w-3 fill-current" />
                      {vendor.rating.toFixed(1)}
                    </span>
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-serif text-2xl font-semibold leading-tight text-brand-primary">
                        {vendor.name}
                      </h2>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-brand-accent-dark" />
                        {vendor.city || "Lokasi menyusul"}
                      </span>
                      <span className="font-bold text-brand-primary tabular-nums">
                        {formatIDR(vendor.quotedPrice)}
                      </span>
                    </div>

                    {(vendor.packageName ||
                      vendor.contact ||
                      vendor.surveyScheduledAt) && (
                      <div className="mt-2.5 space-y-1 text-[11px] text-ink-secondary">
                        {vendor.packageName && (
                          <p className="flex items-center gap-1.5 font-medium text-brand-primary">
                            <Package className="h-3.5 w-3.5 shrink-0 text-brand-accent-dark" />
                            <span className="truncate">{vendor.packageName}</span>
                          </p>
                        )}
                        {vendor.contact && (
                          <p className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-brand-accent-dark" />
                            <span className="truncate">{vendor.contact}</span>
                          </p>
                        )}
                        {vendor.surveyScheduledAt && (
                          <p className="flex items-center gap-1.5 font-medium text-brand-accent-dark">
                            <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Survey: {formatSurveyDateTime(vendor.surveyScheduledAt)}
                            </span>
                          </p>
                        )}
                      </div>
                    )}

                    {((vendor.pros && vendor.pros.length > 0) ||
                      (vendor.cons && vendor.cons.length > 0)) && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                        {vendor.pros && vendor.pros.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700">
                            <ThumbsUp className="h-3 w-3" />
                            {vendor.pros.length} Plus
                          </span>
                        )}
                        {vendor.cons && vendor.cons.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-700">
                            <ThumbsDown className="h-3 w-3" />
                            {vendor.cons.length} Minus
                          </span>
                        )}
                      </div>
                    )}

                    {(() => {
                      const budgetInfo = summarizeCategoriesBudget(
                        parseVendorCategories(vendor.category),
                        vendor.quotedPrice,
                        snapshot.budgetCategories,
                      );
                      if (!budgetInfo.hasCategories || budgetInfo.totalAllocated <= 0) {
                        return null;
                      }
                      const isOver = vendor.quotedPrice > budgetInfo.totalAllocated;
                      return (
                        <p
                          className={cn(
                            "mt-3 rounded-xl px-3 py-1.5 text-[11px] font-semibold tabular-nums",
                            isOver
                              ? "bg-rose-50 text-[#BE123C]"
                              : "bg-emerald-50/80 text-[#0B6E64]",
                          )}
                        >
                          Budget: {formatCompactIDR(budgetInfo.totalAllocated)} ·{" "}
                          {isOver
                            ? `Melebihi +${formatCompactIDR(Math.abs(budgetInfo.diff))}`
                            : `Masuk budget (sisa ${formatCompactIDR(budgetInfo.diff)})`}
                        </p>
                      );
                    })()}

                    {vendor.notes && (
                      <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
                        {vendor.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 space-y-2.5 border-t border-brand-primary/[0.08] pt-3.5">
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-end gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={`status-${vendor.id}`}
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted"
                        >
                          Status
                        </label>
                        <select
                          id={`status-${vendor.id}`}
                          value={vendor.status}
                          onChange={(e) =>
                            updateVendorStatus(
                              vendor.id,
                              e.target.value as VendorStatus,
                            )
                          }
                          className="min-h-[44px] w-full rounded-xl border border-brand-primary/15 bg-brand-tint/60 px-3 py-2.5 text-xs font-semibold leading-normal text-brand-primary focus:border-brand-accent focus:bg-white focus:outline-none"
                        >
                          {VENDOR_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => openVendorDetail(vendor, "edit")}
                        aria-label={`Edit ${vendor.name}`}
                        title="Edit vendor"
                        className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-brand-primary/15 bg-white text-brand-primary transition-colors hover:border-brand-accent hover:bg-brand-tint/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                      >
                        <PencilLine className="h-4 w-4" />
                      </button>
                    </div>

                    {/* ST-08 Checkbox Toggle for Comparison */}
                    <label
                      htmlFor={`compare-${vendor.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className={cn(
                        "flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors",
                        isSelected
                          ? "border-brand-accent bg-brand-accent-tint/80 text-brand-primary"
                          : isMaxedOut
                            ? "cursor-not-allowed border-brand-primary/10 bg-brand-tint/30 text-ink-muted opacity-65"
                            : "border-brand-primary/12 bg-white text-ink-secondary hover:border-brand-accent/60 hover:text-brand-primary",
                      )}
                    >
                      <span className="inline-flex items-center gap-2">
                        <input
                          id={`compare-${vendor.id}`}
                          type="checkbox"
                          checked={isSelected}
                          disabled={isMaxedOut}
                          onChange={() => toggleCompareVendor(vendor.id)}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                            isSelected
                              ? "border-brand-primary bg-brand-primary text-brand-accent-light"
                              : "border-brand-primary/30 bg-white",
                          )}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span>
                          {isSelected
                            ? "Dipilih untuk dibandingkan"
                            : "Pilih untuk bandingkan"}
                        </span>
                      </span>
                      <GitCompareArrows className="h-3.5 w-3.5 text-brand-accent-dark" />
                    </label>

                    <div className="flex items-center justify-between pt-0.5 text-[11px] font-medium text-ink-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Camera className="h-3.5 w-3.5 text-brand-accent-dark" />
                        {mediaCounts.total > 0
                          ? formatSurveyMediaSummary(mediaList, " · ")
                          : "Belum ada media"}
                      </span>
                      <span className="font-semibold text-brand-primary transition-transform group-hover:translate-x-0.5">
                        Lihat Detail →
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ST-07: Detail & Edit Hasil Survey Modal */}
      <AnimatePresence>
        {detailVendor && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setDetailVendorId(null);
              setConfirmDeleteVendor(false);
            }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#101B30]/55 p-3 backdrop-blur-sm sm:p-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="vendor-detail-title"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-[28px] border border-brand-border-accent bg-white shadow-2xl"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-brand-primary/10 bg-white/95 px-5 py-4 backdrop-blur-md sm:px-7">
                <div className="flex min-w-0 items-center gap-3">
                  {detailMode === "edit" && (
                    <button
                      type="button"
                      onClick={() => {
                        setDetailMode("view");
                        setDetailError(null);
                      }}
                      aria-label="Kembali ke tampilan detail"
                      className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-brand-primary/15 px-3.5 text-xs font-semibold text-brand-primary transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span className="hidden sm:inline">Kembali</span>
                    </button>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-accent-dark">
                      {detailMode === "edit"
                        ? "Edit Detail & Hasil Survey"
                        : detailVendor.category}
                    </p>
                    <h2
                      id="vendor-detail-title"
                      className="truncate font-serif text-xl font-semibold text-brand-primary sm:text-2xl"
                    >
                      {detailVendor.name}
                    </h2>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {detailMode === "view" && (
                    <button
                      type="button"
                      onClick={() => {
                        setDetailMode("edit");
                        setDetailError(null);
                      }}
                      className="inline-flex h-11 items-center gap-1.5 rounded-full border border-brand-primary/15 bg-white px-4 text-xs font-semibold text-brand-primary transition-colors hover:border-brand-accent hover:bg-brand-tint/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <PencilLine className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDetailVendorId(null);
                      setConfirmDeleteVendor(false);
                    }}
                    aria-label="Tutup modal detail vendor"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {detailMode === "view" ? (
                <div className="space-y-6 p-5 sm:p-7">
                  <input
                    ref={detailFileInputRef}
                    type="file"
                    multiple
                    accept={SURVEY_MEDIA_ACCEPT}
                    onChange={handleDetailFilesChange}
                    className="sr-only"
                  />

                  {detailMediaFeedback && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-primary/10 bg-brand-tint/70 px-4 py-2 text-xs font-medium text-brand-primary">
                      <span>{detailMediaFeedback}</span>
                      <button
                        type="button"
                        onClick={() => setDetailMediaFeedback(null)}
                        className="text-brand-accent-dark underline"
                      >
                        Tutup
                      </button>
                    </div>
                  )}

                  {/* Minimalist Media Slider */}
                  {detailMediaList.length > 0 || detailVendor.photoUrl ? (
                    <div className="space-y-3">
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#0F172A]">
                        {activeDetailSlide ? (
                          activeDetailSlide.kind === "video" ? (
                            mediaUrls[activeDetailSlide.id] ||
                            activeDetailSlide.url ? (
                              <video
                                key={activeDetailSlide.id}
                                src={
                                  mediaUrls[activeDetailSlide.id] ??
                                  activeDetailSlide.url
                                }
                                controls
                                playsInline
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs text-white/70">
                                Memuat video...
                              </div>
                            )
                          ) : activeDetailSlide.kind === "pdf" ? (
                            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
                              <FileText className="h-10 w-10 text-white/80" />
                              <p className="max-w-md truncate text-sm font-medium">
                                {activeDetailSlide.name}
                              </p>
                              {(mediaUrls[activeDetailSlide.id] ??
                                activeDetailSlide.url) && (
                                <a
                                  href={
                                    mediaUrls[activeDetailSlide.id] ??
                                    activeDetailSlide.url
                                  }
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-brand-primary transition-opacity hover:opacity-90"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Buka PDF
                                </a>
                              )}
                            </div>
                          ) : mediaUrls[activeDetailSlide.id] ||
                            activeDetailSlide.url ? (
                            <img
                              key={activeDetailSlide.id}
                              src={
                                mediaUrls[activeDetailSlide.id] ??
                                activeDetailSlide.url
                              }
                              alt={activeDetailSlide.name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-white/70">
                              Memuat foto...
                            </div>
                          )
                        ) : (
                          <img
                            src={detailVendor.photoUrl}
                            alt={detailVendor.name}
                            className="h-full w-full object-cover"
                          />
                        )}

                        {/* Slide Navigation Arrows */}
                        {detailMediaList.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setDetailSlideIdx((prev) =>
                                  prev <= 0
                                    ? detailMediaList.length - 1
                                    : prev - 1,
                                )
                              }
                              aria-label="Media sebelumnya"
                              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            >
                              <ChevronLeft className="h-5 w-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDetailSlideIdx((prev) =>
                                  prev >= detailMediaList.length - 1
                                    ? 0
                                    : prev + 1,
                                )
                              }
                              aria-label="Media berikutnya"
                              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            >
                              <ChevronRight className="h-5 w-5" />
                            </button>
                            <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold text-white tabular-nums backdrop-blur-sm">
                              {safeDetailSlideIdx + 1} /{" "}
                              {detailMediaList.length}
                            </span>
                          </>
                        )}

                        {/* Subtle Top-Right Media Actions */}
                        <div className="absolute right-3 top-3 flex items-center gap-1.5">
                          {detailMediaList.length <
                            MAX_SURVEY_MEDIA_PER_VENDOR && (
                            <button
                              type="button"
                              disabled={isUploadingDetailMedia}
                              onClick={() =>
                                detailFileInputRef.current?.click()
                              }
                              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black/60 px-3.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/80 disabled:opacity-60"
                            >
                              {isUploadingDetailMedia ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" />
                              )}
                              <span>Media</span>
                            </button>
                          )}
                          {activeDetailSlide && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteDetailMedia(activeDetailSlide)
                              }
                              aria-label="Hapus media ini"
                              className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Clickable Thumbnail Strip */}
                      {detailMediaList.length > 1 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {detailMediaList.map((item, idx) => {
                            const thumbUrl = mediaUrls[item.id] ?? item.url;
                            const isActive = idx === safeDetailSlideIdx;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setDetailSlideIdx(idx)}
                                aria-label={`Lihat media ${idx + 1}: ${item.name}`}
                                className={cn(
                                  "relative h-14 w-20 shrink-0 overflow-hidden rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent",
                                  isActive
                                    ? "border-brand-primary ring-2 ring-brand-primary/25"
                                    : "border-brand-primary/15 opacity-65 hover:opacity-100",
                                )}
                              >
                                {item.kind === "image" && thumbUrl ? (
                                  <img
                                    src={thumbUrl}
                                    alt={item.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : item.kind === "video" ? (
                                  <div className="flex h-full w-full items-center justify-center bg-[#0F172A] text-white">
                                    <Play className="h-4 w-4 fill-current" />
                                  </div>
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center bg-brand-tint text-brand-primary">
                                    <FileText className="h-4 w-4" />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-primary/12 bg-brand-tint/40 px-4 py-3">
                      <span className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
                        <Camera className="h-4 w-4 text-brand-accent-dark" />
                        Belum ada foto atau video survey
                      </span>
                      <button
                        type="button"
                        disabled={isUploadingDetailMedia}
                        onClick={() => detailFileInputRef.current?.click()}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-brand-primary/15 bg-white px-4 text-xs font-semibold text-brand-primary transition-colors hover:border-brand-accent hover:bg-brand-tint/60 disabled:opacity-60"
                      >
                        {isUploadingDetailMedia ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>Unggah Media</span>
                      </button>
                    </div>
                  )}

                  {/* Key Facts & Price / Budget Summary */}
                  <div className="flex flex-col justify-between gap-4 border-b border-brand-primary/10 pb-5 sm:flex-row sm:items-end">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-full bg-brand-tint px-3 py-1 text-xs font-semibold text-brand-primary">
                          {STATUS_LABELS[detailVendor.status]}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary tabular-nums">
                          <Star className="h-3.5 w-3.5 fill-brand-accent text-brand-accent" />
                          {detailVendor.rating.toFixed(1)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-brand-accent-dark" />
                          {detailVendor.city || "Lokasi menyusul"}
                        </span>
                        {detailVendor.packageName && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-brand-primary">
                            <Package className="h-3.5 w-3.5 text-brand-accent-dark" />
                            {detailVendor.packageName}
                          </span>
                        )}
                        {detailVendor.contact && (
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-brand-accent-dark" />
                            {detailVendor.contact}
                          </span>
                        )}
                        {detailVendor.surveyScheduledAt && (
                          <span className="inline-flex items-center gap-1.5 text-brand-accent-dark">
                            <CalendarClock className="h-3.5 w-3.5" />
                            {formatSurveyDateTime(
                              detailVendor.surveyScheduledAt,
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="sm:text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                        Estimasi Harga
                      </p>
                      <p className="font-serif text-2xl font-bold text-brand-primary tabular-nums sm:text-3xl">
                        {formatIDR(detailVendor.quotedPrice)}
                      </p>
                      {(() => {
                        const budgetInfo = summarizeCategoriesBudget(
                          parseVendorCategories(detailVendor.category),
                          detailVendor.quotedPrice,
                          snapshot.budgetCategories,
                        );
                        if (
                          !budgetInfo.hasCategories ||
                          budgetInfo.totalAllocated <= 0
                        ) {
                          return null;
                        }
                        const isOver =
                          detailVendor.quotedPrice > budgetInfo.totalAllocated;
                        return (
                          <p
                            className={cn(
                              "mt-1 text-xs font-semibold tabular-nums",
                              isOver ? "text-[#BE123C]" : "text-[#0B6E64]",
                            )}
                          >
                            Budget {formatCompactIDR(budgetInfo.totalAllocated)}{" "}
                            ·{" "}
                            {isOver
                              ? `Melebihi +${formatCompactIDR(Math.abs(budgetInfo.diff))}`
                              : `Masuk budget (sisa ${formatCompactIDR(budgetInfo.diff)})`}
                          </p>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Full Pros & Cons — Clean 2-Column Split */}
                  <div className="grid grid-cols-1 gap-6 border-b border-brand-primary/10 pb-5 sm:grid-cols-2">
                    <div>
                      <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Poin Plus ({detailVendor.pros?.length ?? 0})
                      </h3>
                      {detailVendor.pros && detailVendor.pros.length > 0 ? (
                        <ul className="space-y-2 text-sm leading-relaxed text-ink-primary">
                          {detailVendor.pros.map((item, idx) => (
                            <li
                              key={`${item}-${idx}`}
                              className="flex items-start gap-2"
                            >
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-ink-muted">
                          Belum ada poin plus.
                        </p>
                      )}
                    </div>

                    <div className="sm:border-l sm:border-brand-primary/10 sm:pl-6">
                      <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-rose-700">
                        <ThumbsDown className="h-3.5 w-3.5" />
                        Poin Minus ({detailVendor.cons?.length ?? 0})
                      </h3>
                      {detailVendor.cons && detailVendor.cons.length > 0 ? (
                        <ul className="space-y-2 text-sm leading-relaxed text-ink-primary">
                          {detailVendor.cons.map((item, idx) => (
                            <li
                              key={`${item}-${idx}`}
                              className="flex items-start gap-2"
                            >
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-ink-muted">
                          Belum ada poin minus.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Survey Notes */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                        Catatan Survey
                      </h3>
                      {!detailVendor.notes && (
                        <button
                          type="button"
                          onClick={() => setDetailMode("edit")}
                          className="text-xs font-semibold text-brand-accent-dark hover:underline"
                        >
                          + Tambah catatan
                        </button>
                      )}
                    </div>
                    {detailVendor.notes ? (
                      <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                        {detailVendor.notes}
                      </p>
                    ) : (
                      <p className="text-xs text-ink-muted">
                        Belum ada catatan tambahan.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveVendorDetail}
                  className="space-y-5 p-5 sm:p-7"
                >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="detail-ven-name"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Nama Vendor
                    </label>
                    <input
                      id="detail-ven-name"
                      type="text"
                      required
                      maxLength={120}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-medium text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-ven-category"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Kategori (bisa pilih lebih dari 1)
                    </label>
                    <CategoryMultiSelect
                      id="detail-ven-category"
                      options={availableCategories}
                      selected={editCategories}
                      onChange={setEditCategories}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-ven-city"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Kota / Area
                    </label>
                    <input
                      id="detail-ven-city"
                      type="text"
                      maxLength={80}
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-ven-contact"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Kontak (WA / IG / No. Telp)
                    </label>
                    <input
                      id="detail-ven-contact"
                      type="text"
                      maxLength={160}
                      value={editContact}
                      onChange={(e) => setEditContact(e.target.value)}
                      placeholder="0812-xxxx / @vendor.id"
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-ven-status"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Status
                    </label>
                    <select
                      id="detail-ven-status"
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as VendorStatus)
                      }
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 py-2.5 text-sm font-medium leading-normal text-ink-primary focus:border-brand-accent focus:outline-none"
                    >
                      {VENDOR_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="detail-ven-schedule"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Jadwal Survey
                    </label>
                    <input
                      id="detail-ven-schedule"
                      type="datetime-local"
                      value={editSurveyScheduledAt}
                      onChange={(e) => setEditSurveyScheduledAt(e.target.value)}
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-3.5 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-ven-package"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Nama Paket
                    </label>
                    <input
                      id="detail-ven-package"
                      type="text"
                      maxLength={160}
                      value={editPackageName}
                      onChange={(e) => setEditPackageName(e.target.value)}
                      placeholder="Mis. Paket Intimate 300 Pax"
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm text-ink-primary focus:border-brand-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-ven-price"
                      className="mb-1.5 block text-xs font-semibold text-brand-primary"
                    >
                      Harga Penawaran (Rp)
                    </label>
                    <input
                      id="detail-ven-price"
                      type="text"
                      inputMode="numeric"
                      value={editPriceRaw}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d]/g, "");
                        if (raw === "") {
                          setEditPriceRaw("");
                          return;
                        }
                        const num = Number.parseInt(raw, 10);
                        setEditPriceRaw(
                          Number.isFinite(num)
                            ? num.toLocaleString("id-ID")
                            : "0",
                        );
                      }}
                      className="min-h-[46px] w-full rounded-2xl border border-brand-primary/15 bg-white px-4 text-sm font-semibold text-brand-primary tabular-nums focus:border-brand-accent focus:outline-none"
                    />
                    {(() => {
                      const enteredPrice =
                        editPriceRaw.trim() === ""
                          ? 0
                          : parseMoneyInput(editPriceRaw);
                      const info = summarizeCategoriesBudget(
                        editCategories,
                        enteredPrice,
                        snapshot.budgetCategories,
                      );
                      if (!info.hasCategories) return null;
                      if (info.totalAllocated <= 0) {
                        return (
                          <p className="mt-1.5 text-[11px] font-medium text-ink-muted tabular-nums">
                            Budget kategori terpilih belum diatur (Rp 0)
                          </p>
                        );
                      }
                      const isOver = enteredPrice > info.totalAllocated;
                      return (
                        <p
                          className={cn(
                            "mt-1.5 text-[11px] font-medium tabular-nums",
                            isOver ? "text-[#BE123C]" : "text-[#0B6E64]",
                          )}
                        >
                          Budget: {formatCompactIDR(info.totalAllocated)} ·{" "}
                          {isOver
                            ? `Melebihi +${formatCompactIDR(Math.abs(info.diff))}`
                            : `Masuk budget (sisa ${formatCompactIDR(info.diff)})`}
                        </p>
                      );
                    })()}
                  </div>
                </div>

                {/* Interactive 1-5 Star Rating */}
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-brand-primary">
                    Rating Hasil Survey ({editRating.toFixed(1)} / 5.0)
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Ubah rating vendor 1 sampai 5"
                    className="inline-flex min-h-[46px] items-center gap-1 rounded-2xl border border-brand-primary/15 bg-brand-tint/35 px-2.5"
                  >
                    {[1, 2, 3, 4, 5].map((starVal) => {
                      const active = Math.round(editRating) >= starVal;
                      return (
                        <button
                          key={starVal}
                          type="button"
                          role="radio"
                          aria-checked={Math.round(editRating) === starVal}
                          aria-label={`Pilih rating ${starVal} bintang`}
                          onClick={() => setEditRating(starVal)}
                          className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-brand-accent-tint/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                        >
                          <Star
                            className={cn(
                              "h-5 w-5 transition-colors",
                              active
                                ? "fill-brand-accent text-brand-accent"
                                : "text-brand-primary/25",
                            )}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Poin Plus & Poin Minus */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Pros */}
                  <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                      <ThumbsUp className="h-3.5 w-3.5" />
                      Poin Plus ({editPros.length})
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        aria-label="Tambah poin plus"
                        maxLength={200}
                        value={newProInput}
                        onChange={(e) => setNewProInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddProItem();
                          }
                        }}
                        placeholder="Mis. Parkir luas, AC dingin..."
                        className="min-h-[44px] flex-1 rounded-xl border border-emerald-200 bg-white px-3 text-xs text-ink-primary focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddProItem}
                        aria-label="Tambah poin plus ke daftar"
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    {editPros.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
                        {editPros.map((pro, idx) => (
                          <li
                            key={`${pro}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-xs text-emerald-900 shadow-sm"
                          >
                            <span className="break-words">{pro}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditPros((prev) =>
                                  prev.filter((_, i) => i !== idx),
                                )
                              }
                              aria-label={`Hapus poin plus ${pro}`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-rose-50 hover:text-rose-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Cons */}
                  <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                      <ThumbsDown className="h-3.5 w-3.5" />
                      Poin Minus ({editCons.length})
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        aria-label="Tambah poin minus"
                        maxLength={200}
                        value={newConInput}
                        onChange={(e) => setNewConInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddConItem();
                          }
                        }}
                        placeholder="Mis. Charge vendor luar tinggi..."
                        className="min-h-[44px] flex-1 rounded-xl border border-rose-200 bg-white px-3 text-xs text-ink-primary focus:border-rose-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddConItem}
                        aria-label="Tambah poin minus ke daftar"
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    {editCons.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
                        {editCons.map((con, idx) => (
                          <li
                            key={`${con}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-xs text-rose-900 shadow-sm"
                          >
                            <span className="break-words">{con}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditCons((prev) =>
                                  prev.filter((_, i) => i !== idx),
                                )
                              }
                              aria-label={`Hapus poin minus ${con}`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-rose-50 hover:text-rose-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="detail-ven-notes"
                    className="mb-1.5 block text-xs font-semibold text-brand-primary"
                  >
                    Catatan Hasil Survey
                  </label>
                  <textarea
                    id="detail-ven-notes"
                    rows={3}
                    maxLength={1000}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Catat detail negosiasi, bonus tambahan, atau impresi pasangan..."
                    className="w-full rounded-2xl border border-brand-primary/15 bg-white p-3.5 text-sm leading-relaxed text-ink-primary focus:border-brand-accent focus:outline-none"
                  />
                </div>

                {detailError && (
                  <p
                    role="alert"
                    className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {detailError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-primary/10 pt-4">
                  {/* 2-click inline Delete Vendor confirmation (no window.confirm) */}
                  {confirmDeleteVendor ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDeleteDetailVendor}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-rose-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Yakin Hapus Vendor?</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteVendor(false)}
                        className="min-h-[44px] rounded-full bg-brand-tint px-3.5 text-xs font-semibold text-ink-secondary hover:text-brand-primary"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteVendor(true)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/70 px-4 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus Vendor</span>
                    </button>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDetailVendorId(null);
                        setConfirmDeleteVendor(false);
                      }}
                      className="min-h-[44px] rounded-full px-5 text-xs font-semibold text-ink-secondary hover:bg-brand-tint"
                    >
                      Tutup
                    </button>
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-brand-primary px-6 text-xs font-semibold text-white shadow-sm hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                    >
                      <Check className="h-4 w-4 text-brand-accent-light" />
                      <span>Simpan Detail Survey</span>
                    </button>
                  </div>
                </div>
              </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Survey Media Gallery & Upload Modal */}
      <AnimatePresence>
        {galleryVendor && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setGalleryVendorId(null)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#101B30]/60 p-3 backdrop-blur-sm sm:p-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="vendor-gallery-title"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-[28px] border border-brand-border-accent bg-white shadow-2xl"
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-brand-primary/10 bg-white/95 px-5 py-4 sm:px-7">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-accent-dark">
                    Dokumentasi Survey · {galleryMediaList.length}/
                    {MAX_SURVEY_MEDIA_PER_VENDOR} File
                  </p>
                  <h2
                    id="vendor-gallery-title"
                    className="truncate font-serif text-2xl font-semibold text-brand-primary sm:text-3xl"
                  >
                    {galleryVendor.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setGalleryVendorId(null)}
                  aria-label="Tutup galeri survey"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-5 p-5 sm:p-7">
                {galleryFeedback && (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-brand-border-accent bg-brand-accent-tint/85 px-4 py-2.5 text-xs font-semibold text-brand-primary">
                    <span>{galleryFeedback}</span>
                    <button
                      type="button"
                      onClick={() => setGalleryFeedback(null)}
                      className="min-h-[44px] px-2 text-brand-accent-dark underline"
                    >
                      Tutup
                    </button>
                  </div>
                )}

                {/* Active Media Viewer (Photo Lightbox / Inline Video Player / PDF) */}
                {activeGalleryMedia ? (
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-2xl border border-brand-primary/10 bg-[#0D1526]">
                      {activeGalleryMedia.kind === "video" ? (
                        mediaUrls[activeGalleryMedia.id] ||
                        activeGalleryMedia.url ? (
                          <video
                            key={activeGalleryMedia.id}
                            src={
                              mediaUrls[activeGalleryMedia.id] ??
                              activeGalleryMedia.url
                            }
                            controls
                            playsInline
                            className="max-h-[50dvh] w-full rounded-2xl bg-black"
                          />
                        ) : (
                          <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 p-6 text-center text-white/80">
                            <Film className="h-8 w-8 text-brand-accent-light" />
                            <p className="text-sm font-medium">
                              Video tidak ditemukan di penyimpanan browser ini.
                            </p>
                          </div>
                        )
                      ) : activeGalleryMedia.kind === "image" ? (
                        mediaUrls[activeGalleryMedia.id] ||
                        activeGalleryMedia.url ? (
                          <img
                            src={
                              mediaUrls[activeGalleryMedia.id] ??
                              activeGalleryMedia.url
                            }
                            alt={activeGalleryMedia.name}
                            className="mx-auto max-h-[54dvh] w-full object-contain bg-[#0D1526]"
                          />
                        ) : (
                          <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 p-6 text-center text-white/80">
                            <ImageIcon className="h-8 w-8 text-brand-accent-light" />
                            <p className="text-sm font-medium">
                              Foto belum tersedia di perangkat ini.
                            </p>
                          </div>
                        )
                      ) : (
                        <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 bg-brand-tint/40 p-6 text-center">
                          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-primary text-brand-accent-light">
                            <FileText className="h-7 w-7" />
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-brand-primary">
                              {activeGalleryMedia.name}
                            </p>
                            <p className="mt-0.5 text-xs text-ink-secondary">
                              Dokumen PDF ·{" "}
                              {formatMediaSize(activeGalleryMedia.sizeBytes)}
                            </p>
                          </div>
                          {(mediaUrls[activeGalleryMedia.id] ||
                            activeGalleryMedia.url) && (
                            <a
                              href={
                                mediaUrls[activeGalleryMedia.id] ??
                                activeGalleryMedia.url
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white hover:bg-brand-primary-soft"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Buka Brosur PDF</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Active item caption + delete action */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-primary/10 bg-brand-tint/35 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-brand-primary">
                          {activeGalleryMedia.name}
                        </p>
                        <p className="text-xs text-ink-secondary">
                          {activeGalleryMedia.kind === "video"
                            ? "Video Survey"
                            : activeGalleryMedia.kind === "pdf"
                              ? "Brosur PDF"
                              : "Foto Survey"}{" "}
                          · {formatMediaSize(activeGalleryMedia.sizeBytes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteGalleryMedia(activeGalleryMedia)
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-semantic-danger/30 bg-white px-4 text-xs font-semibold text-semantic-danger transition-colors hover:bg-semantic-danger hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Hapus Media</span>
                      </button>
                    </div>

                    {/* Thumbnail Strip */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                      {galleryMediaList.map((item) => {
                        const isCurrent = item.id === activeGalleryMedia.id;
                        const itemUrl = mediaUrls[item.id] ?? item.url;
                        return (
                          <div
                            key={item.id}
                            className={cn(
                              "relative overflow-hidden rounded-2xl border transition-all",
                              isCurrent
                                ? "border-brand-accent ring-2 ring-brand-accent"
                                : "border-brand-primary/12 hover:border-brand-accent/60",
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => setActiveMediaId(item.id)}
                              className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                            >
                              <div className="relative aspect-[4/3] w-full bg-brand-tint/60">
                                {item.kind === "image" && itemUrl ? (
                                  <img
                                    src={itemUrl}
                                    alt={item.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : item.kind === "video" && itemUrl ? (
                                  <>
                                    <video
                                      src={itemUrl}
                                      muted
                                      playsInline
                                      preload="metadata"
                                      className="h-full w-full object-cover"
                                    />
                                    <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-[#101B30]/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                                      <Play className="h-2.5 w-2.5 fill-current" />
                                      Video
                                    </span>
                                  </>
                                ) : (
                                  <div className="flex h-full flex-col items-center justify-center gap-1 p-2">
                                    <FileText className="h-5 w-5 text-brand-accent-dark" />
                                    <span className="text-[10px] font-semibold text-brand-primary">
                                      PDF
                                    </span>
                                  </div>
                                )}
                              </div>
                              <p className="truncate bg-white px-2 py-1.5 text-[11px] font-medium text-brand-primary">
                                {item.name}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteGalleryMedia(item)}
                              aria-label={`Hapus ${item.name}`}
                              className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#101B30]/75 text-white hover:bg-semantic-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-brand-accent/55 bg-brand-tint/30 px-6 py-10 text-center">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-accent-tint text-brand-accent-dark">
                      <Camera className="h-6 w-6" />
                    </span>
                    <p className="mt-3 font-serif text-xl font-semibold text-brand-primary">
                      Belum ada foto atau video survey
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Unggah foto ruang akad, video walkthrough venue, atau PDF
                      brosur paket agar mudah dibandingkan bersama pasangan.
                    </p>
                  </div>
                )}

                {/* Upload More Button Inside Modal */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-primary/10 pt-4">
                  <p className="text-xs text-ink-secondary">
                    Foto/PDF maks 5 MB · Video MP4/WebM/MOV maks 25 MB (hingga{" "}
                    {MAX_SURVEY_MEDIA_PER_VENDOR} file).
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      ref={galleryFileInputRef}
                      type="file"
                      multiple
                      accept={SURVEY_MEDIA_ACCEPT}
                      onChange={handleGalleryFilesChange}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={
                        isUploadingGallery ||
                        galleryMediaList.length >= MAX_SURVEY_MEDIA_PER_VENDOR
                      }
                      onClick={() => galleryFileInputRef.current?.click()}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-brand-primary px-5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isUploadingGallery ? (
                        <Loader2 className="h-4 w-4 animate-spin text-brand-accent-light" />
                      ) : (
                        <Upload className="h-4 w-4 text-brand-accent-light" />
                      )}
                      <span>
                        {isUploadingGallery
                          ? "Mengunggah..."
                          : galleryMediaList.length >=
                              MAX_SURVEY_MEDIA_PER_VENDOR
                            ? `Batas ${MAX_SURVEY_MEDIA_PER_VENDOR} File Tercapai`
                            : "Tambah Foto / Video Survey"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ST-08 Side-by-Side Comparison Modal (Desktop Table + Mobile Cards) */}
      <AnimatePresence>
        {showCompareModal && selectedVendors.length >= 2 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCompareModal(false)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#101B30]/50 p-3 backdrop-blur-sm sm:p-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="vendor-compare-title"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-[28px] border border-brand-border-accent bg-white shadow-2xl"
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-brand-primary/10 bg-white/95 px-5 py-4 backdrop-blur-md sm:px-7">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-accent-dark">
                    Komparasi Kandidat · ST-08
                  </p>
                  <h2
                    id="vendor-compare-title"
                    className="font-serif text-2xl font-semibold text-brand-primary sm:text-3xl"
                  >
                    Bandingkan {selectedVendors.length} Vendor
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCompareModal(false)}
                  aria-label="Tutup komparasi vendor"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-primary transition-colors hover:bg-brand-accent-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-5 sm:p-7">
                {/* Desktop Side-by-Side Matrix */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-brand-primary/10">
                        <th className="w-40 pb-4 pr-4 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                          Kriteria
                        </th>
                        {selectedVendors.map((v) => (
                          <th key={v.id} className="px-3 pb-4 align-top">
                            <div className="rounded-2xl border border-brand-primary/10 bg-brand-tint/45 p-3.5">
                              <span className="inline-block rounded-full bg-brand-accent-tint px-2.5 py-0.5 text-[10px] font-semibold text-brand-accent-dark">
                                {v.category}
                              </span>
                              <p className="mt-1.5 font-serif text-xl font-semibold text-brand-primary">
                                {v.name}
                              </p>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-primary/[0.08] text-sm">
                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Nama Paket
                        </th>
                        {selectedVendors.map((v) => (
                          <td
                            key={v.id}
                            className="px-3 py-4 align-top text-xs font-semibold text-brand-primary"
                          >
                            {v.packageName || "—"}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Harga Penawaran
                        </th>
                        {selectedVendors.map((v) => (
                          <td key={v.id} className="px-3 py-4 align-top">
                            <p className="text-base font-bold text-brand-primary tabular-nums">
                              {formatIDR(v.quotedPrice)}
                            </p>
                            {lowestQuotedPrice !== null &&
                              v.quotedPrice === lowestQuotedPrice && (
                                <span className="mt-1 inline-block rounded-full bg-semantic-ok/12 px-2 py-0.5 text-[10px] font-semibold text-semantic-ok">
                                  Paling Hemat
                                </span>
                              )}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Rating
                        </th>
                        {selectedVendors.map((v) => (
                          <td key={v.id} className="px-3 py-4 align-top">
                            <div className="inline-flex items-center gap-1.5 font-semibold text-brand-primary">
                              <Star className="h-4 w-4 fill-brand-accent text-brand-accent" />
                              <span className="tabular-nums">
                                {v.rating.toFixed(1)} / 5.0
                              </span>
                            </div>
                            {highestRating !== null &&
                              v.rating === highestRating && (
                                <span className="ml-2 inline-block rounded-full bg-brand-accent-tint px-2 py-0.5 text-[10px] font-semibold text-brand-accent-dark">
                                  Tertinggi
                                </span>
                              )}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Status
                        </th>
                        {selectedVendors.map((v) => (
                          <td key={v.id} className="px-3 py-4 align-top">
                            <span className="inline-flex rounded-full bg-brand-primary px-3 py-1 text-xs font-semibold text-white">
                              {STATUS_LABELS[v.status]}
                            </span>
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Kota
                        </th>
                        {selectedVendors.map((v) => (
                          <td
                            key={v.id}
                            className="px-3 py-4 align-top text-ink-primary"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-brand-accent-dark" />
                              {v.city || "Lokasi menyusul"}
                            </span>
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Kontak
                        </th>
                        {selectedVendors.map((v) => (
                          <td
                            key={v.id}
                            className="px-3 py-4 align-top text-xs font-medium text-ink-primary"
                          >
                            {v.contact || "—"}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Poin Plus
                        </th>
                        {selectedVendors.map((v) => (
                          <td key={v.id} className="px-3 py-4 align-top text-xs">
                            {v.pros && v.pros.length > 0 ? (
                              <ul className="space-y-1 text-emerald-800">
                                {v.pros.map((pro, idx) => (
                                  <li
                                    key={`${v.id}-pro-${idx}`}
                                    className="flex items-start gap-1.5"
                                  >
                                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                                    <span>{pro}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Poin Minus
                        </th>
                        {selectedVendors.map((v) => (
                          <td key={v.id} className="px-3 py-4 align-top text-xs">
                            {v.cons && v.cons.length > 0 ? (
                              <ul className="space-y-1 text-rose-700">
                                {v.cons.map((con, idx) => (
                                  <li
                                    key={`${v.id}-con-${idx}`}
                                    className="flex items-start gap-1.5"
                                  >
                                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                                    <span>{con}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Dokumentasi Survey
                        </th>
                        {selectedVendors.map((v) => (
                          <td
                            key={v.id}
                            className="px-3 py-4 align-top text-xs font-semibold text-brand-primary"
                          >
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-tint/70 px-3 py-1">
                              <Camera className="h-3.5 w-3.5 text-brand-accent-dark" />
                              {formatSurveyMediaSummary(v.surveyMedia, ", ")}
                            </span>
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <th className="py-4 pr-4 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          Catatan
                        </th>
                        {selectedVendors.map((v) => (
                          <td
                            key={v.id}
                            className="px-3 py-4 align-top text-xs leading-relaxed text-ink-secondary"
                          >
                            {v.notes || "Belum ada catatan survey."}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Comparison Cards (390px-safe, 0 horizontal overflow) */}
                <div className="space-y-4 md:hidden">
                  {selectedVendors.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-brand-border-accent bg-brand-tint/35 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded-full bg-brand-accent-tint px-2.5 py-0.5 text-[10px] font-semibold text-brand-accent-dark">
                            {v.category}
                          </span>
                          <h3 className="mt-1 font-serif text-xl font-semibold text-brand-primary">
                            {v.name}
                          </h3>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-brand-primary shadow-sm">
                          <Star className="h-3.5 w-3.5 fill-brand-accent text-brand-accent" />
                          {v.rating.toFixed(1)}
                        </span>
                      </div>

                      <dl className="mt-3 space-y-2 border-t border-brand-primary/10 pt-3 text-xs">
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Nama Paket</dt>
                          <dd className="font-semibold text-brand-primary">
                            {v.packageName || "—"}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Harga Penawaran</dt>
                          <dd className="flex items-center gap-1.5 font-bold text-brand-primary tabular-nums">
                            {lowestQuotedPrice !== null &&
                              v.quotedPrice === lowestQuotedPrice && (
                                <span className="rounded-full bg-semantic-ok/12 px-2 py-0.5 text-[10px] font-semibold text-semantic-ok">
                                  Hemat
                                </span>
                              )}
                            {formatIDR(v.quotedPrice)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Status</dt>
                          <dd className="font-semibold text-brand-primary">
                            {STATUS_LABELS[v.status]}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Kota</dt>
                          <dd className="font-medium text-ink-primary">
                            {v.city || "Lokasi menyusul"}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Kontak</dt>
                          <dd className="font-medium text-ink-primary">
                            {v.contact || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">Poin Plus</dt>
                          <dd className="mt-1">
                            {v.pros && v.pros.length > 0 ? (
                              <ul className="space-y-0.5 text-emerald-800">
                                {v.pros.map((pro, idx) => (
                                  <li key={`${v.id}-mpro-${idx}`}>+ {pro}</li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">Poin Minus</dt>
                          <dd className="mt-1">
                            {v.cons && v.cons.length > 0 ? (
                              <ul className="space-y-0.5 text-rose-700">
                                {v.cons.map((con, idx) => (
                                  <li key={`${v.id}-mcon-${idx}`}>- {con}</li>
                                ))}
                              </ul>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <dt className="text-ink-muted">Dokumentasi Survey</dt>
                          <dd className="font-semibold text-brand-primary">
                            {formatSurveyMediaSummary(v.surveyMedia, ", ")}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted">Catatan</dt>
                          <dd className="mt-1 leading-relaxed text-ink-secondary">
                            {v.notes || "Belum ada catatan survey."}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
