export interface CategoryMineralPalette {
  key: string;
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  auraRgb: string;
  guestElastic: number;
}

export interface BudgetRecipeDefinition {
  id: "intimate" | "ballroom" | "akad";
  label: string;
  subtitle: string;
  defaultGuests: number;
  totalEstimate: number;
  amountsByKey: Record<string, number>;
}

export interface TreemapInputItem {
  id: string;
  allocatedAmount: number;
}

export interface TreemapRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const MINERAL_PALETTES: Record<string, CategoryMineralPalette> = {
  katering: {
    key: "katering",
    bg: "linear-gradient(145deg, #10203E 0%, #1D3561 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#162A50",
    auraRgb: "18 35 68",
    guestElastic: 1.0,
  },
  venue: {
    key: "venue",
    bg: "linear-gradient(145deg, #1D3563 0%, #2B4B85 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#244278",
    auraRgb: "36 66 120",
    guestElastic: 0.35,
  },
  dekorasi: {
    key: "dekorasi",
    bg: "linear-gradient(145deg, #7B5512 0%, #A17320 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.84)",
    accent: "#8E6418",
    auraRgb: "142 100 24",
    guestElastic: 0.2,
  },
  mua: {
    key: "mua",
    bg: "linear-gradient(145deg, #11524D 0%, #1B726C 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#16645F",
    auraRgb: "22 100 95",
    guestElastic: 0,
  },
  dokumentasi: {
    key: "dokumentasi",
    bg: "linear-gradient(145deg, #35466E 0%, #4A5F90 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#405480",
    auraRgb: "64 84 128",
    guestElastic: 0,
  },
  seserahan: {
    key: "seserahan",
    bg: "linear-gradient(145deg, #75362C 0%, #9A4C3E 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.84)",
    accent: "#884135",
    auraRgb: "136 65 53",
    guestElastic: 0,
  },
  souvenir: {
    key: "souvenir",
    bg: "linear-gradient(145deg, #355038 0%, #4D6F51 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#416044",
    auraRgb: "65 96 68",
    guestElastic: 0.9,
  },
  kua: {
    key: "kua",
    bg: "linear-gradient(145deg, #47423E 0%, #615A55 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#544E4A",
    auraRgb: "84 78 74",
    guestElastic: 0,
  },
  lainnya: {
    key: "lainnya",
    bg: "linear-gradient(145deg, #5A534E 0%, #756D67 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#68605A",
    auraRgb: "104 96 90",
    guestElastic: 0.15,
  },
};

const CUSTOM_FALLBACK_PALETTES: readonly CategoryMineralPalette[] = [
  {
    key: "custom_ocean",
    bg: "linear-gradient(145deg, #214556 0%, #32647B 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#2A566B",
    auraRgb: "42 86 107",
    guestElastic: 0.15,
  },
  {
    key: "custom_plum",
    bg: "linear-gradient(145deg, #4F263F 0%, #6E3759 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#5F2F4C",
    auraRgb: "95 47 76",
    guestElastic: 0.1,
  },
  {
    key: "custom_olive",
    bg: "linear-gradient(145deg, #474D28 0%, #636B39 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#555C31",
    auraRgb: "85 92 49",
    guestElastic: 0.15,
  },
  {
    key: "custom_bronze",
    bg: "linear-gradient(145deg, #63442A 0%, #865D3B 100%)",
    ink: "#FFFFFF",
    muted: "rgba(255, 255, 255, 0.82)",
    accent: "#755133",
    auraRgb: "117 81 51",
    guestElastic: 0.1,
  },
];

export function resolveCategorySemanticKey(name: string): string {
  const n = name.trim().toLowerCase();
  if (n.includes("katering") || n.includes("catering") || n.includes("konsumsi") || n.includes("makan")) {
    return "katering";
  }
  if (n.includes("venue") || n.includes("gedung") || n.includes("ballroom") || n.includes("lokasi") || n.includes("tempat")) {
    return "venue";
  }
  if (n.includes("dekor") || n.includes("decor") || n.includes("pelaminan") || n.includes("bunga")) {
    return "dekorasi";
  }
  if (n.includes("mua") || n.includes("busana") || n.includes("rias") || n.includes("attire") || n.includes("kebaya") || n.includes("gaun")) {
    return "mua";
  }
  if (n.includes("dokum") || n.includes("foto") || n.includes("video") || n.includes("photo")) {
    return "dokumentasi";
  }
  if (n.includes("seserahan") || n.includes("mahar") || n.includes("cincin") || n.includes("hantaran")) {
    return "seserahan";
  }
  if (n.includes("souvenir") || n.includes("suvenir") || n.includes("undangan") || n.includes("invitation")) {
    return "souvenir";
  }
  if (n.includes("kua") || n.includes("admin") || n.includes("penghulu") || n.includes("surat")) {
    return "kua";
  }
  if (n.includes("lain") || n.includes("other") || n.includes("cadangan") || n.includes("darurat")) {
    return "lainnya";
  }
  return "custom";
}

function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function getCategoryMineralPalette(
  name: string,
  fallbackSeed?: string,
): CategoryMineralPalette {
  const key = resolveCategorySemanticKey(name);
  const direct = MINERAL_PALETTES[key];
  if (direct) return direct;

  const seed = (fallbackSeed || name || "custom").toLowerCase();
  const idx = deterministicHash(seed) % CUSTOM_FALLBACK_PALETTES.length;
  return CUSTOM_FALLBACK_PALETTES[idx] ?? CUSTOM_FALLBACK_PALETTES[0]!;
}

export const BUDGET_RECIPES: readonly BudgetRecipeDefinition[] = [
  {
    id: "intimate",
    label: "Intimate",
    subtitle: "150 pax · hangat & personal",
    defaultGuests: 150,
    totalEstimate: 100_000_000,
    amountsByKey: {
      katering: 32_000_000,
      venue: 27_000_000,
      dekorasi: 12_000_000,
      mua: 9_000_000,
      dokumentasi: 10_000_000,
      seserahan: 3_500_000,
      souvenir: 2_500_000,
      kua: 2_000_000,
      lainnya: 2_000_000,
    },
  },
  {
    id: "ballroom",
    label: "Ballroom",
    subtitle: "350 pax · resepsi klasik",
    defaultGuests: 350,
    totalEstimate: 150_000_000,
    amountsByKey: {
      katering: 52_000_000,
      venue: 44_000_000,
      dekorasi: 18_000_000,
      mua: 14_000_000,
      dokumentasi: 9_000_000,
      seserahan: 5_000_000,
      souvenir: 3_500_000,
      kua: 2_500_000,
      lainnya: 2_000_000,
    },
  },
  {
    id: "akad",
    label: "Akad",
    subtitle: "100 pax · syukuran sakral",
    defaultGuests: 100,
    totalEstimate: 50_000_000,
    amountsByKey: {
      katering: 16_000_000,
      venue: 11_000_000,
      dekorasi: 5_500_000,
      mua: 9_000_000,
      dokumentasi: 4_000_000,
      seserahan: 2_000_000,
      souvenir: 1_000_000,
      kua: 1_000_000,
      lainnya: 500_000,
    },
  },
] as const;

export function buildRecipeAllocations(
  categories: ReadonlyArray<{ id: string; name: string; allocatedAmount: number }>,
  recipeId: BudgetRecipeDefinition["id"],
): { allocations: Record<string, number>; guests: number } {
  const recipe =
    BUDGET_RECIPES.find((r) => r.id === recipeId) ?? BUDGET_RECIPES[1]!;
  const allocations: Record<string, number> = {};
  const customFallback =
    recipeId === "akad" ? 1_000_000 : recipeId === "intimate" ? 2_500_000 : 4_000_000;

  for (const cat of categories) {
    const key = resolveCategorySemanticKey(cat.name);
    allocations[cat.id] = recipe.amountsByKey[key] ?? customFallback;
  }

  return {
    allocations,
    guests: recipe.defaultGuests,
  };
}

export function scaleAllocationsByGuests(
  categories: ReadonlyArray<{ id: string; name: string; allocatedAmount: number }>,
  baseAllocations: Record<string, number>,
  baseGuests: number,
  targetGuests: number,
): Record<string, number> {
  const safeBaseGuests = Math.max(50, baseGuests);
  const ratio = targetGuests / safeBaseGuests;
  const next: Record<string, number> = {};

  for (const cat of categories) {
    const baseAmt = baseAllocations[cat.id] ?? cat.allocatedAmount;
    if (baseAmt <= 0) {
      next[cat.id] = 0;
      continue;
    }
    const palette = getCategoryMineralPalette(cat.name, cat.id);
    if (palette.guestElastic <= 0) {
      next[cat.id] = baseAmt;
      continue;
    }
    const factor = Math.max(0.25, 1 + (ratio - 1) * palette.guestElastic);
    next[cat.id] = Math.max(
      500_000,
      Math.round((baseAmt * factor) / 500_000) * 500_000,
    );
  }

  return next;
}

interface WeightedNode {
  id: string;
  weight: number;
}

function partitionBinary(
  nodes: readonly WeightedNode[],
  x: number,
  y: number,
  w: number,
  h: number,
): TreemapRect[] {
  if (nodes.length === 0) return [];
  if (nodes.length === 1) {
    return [{ id: nodes[0]!.id, x, y, w, h }];
  }

  const total = nodes.reduce((sum, node) => sum + node.weight, 0);
  if (total <= 0) {
    const equalW = w / nodes.length;
    return nodes.map((node, idx) => ({
      id: node.id,
      x: x + idx * equalW,
      y,
      w: equalW,
      h,
    }));
  }

  let acc = 0;
  let splitIdx = 1;
  for (let i = 0; i < nodes.length - 1; i++) {
    acc += nodes[i]!.weight;
    if (acc >= total * 0.44) {
      splitIdx = i + 1;
      break;
    }
  }

  const left = nodes.slice(0, splitIdx);
  const right = nodes.slice(splitIdx);
  const leftSum = left.reduce((sum, node) => sum + node.weight, 0);
  const ratio = Math.max(0.14, Math.min(0.86, leftSum / total));

  if (w >= h) {
    const leftW = w * ratio;
    return [
      ...partitionBinary(left, x, y, leftW, h),
      ...partitionBinary(right, x + leftW, y, w - leftW, h),
    ];
  }

  const leftH = h * ratio;
  return [
    ...partitionBinary(left, x, y, w, leftH),
    ...partitionBinary(right, x, y + leftH, w, h - leftH),
  ];
}

export function squarifyTreemap<T extends TreemapInputItem>(
  items: readonly T[],
  width = 100,
  height = 100,
): TreemapRect[] {
  if (items.length === 0) return [];

  const totalAllocated = items.reduce(
    (sum, item) => sum + Math.max(0, item.allocatedAmount),
    0,
  );

  // When every category is Rp 0, assign equal weight 1 so the mosaic stays lush & balanced
  const minVisualWeight =
    totalAllocated > 0 ? Math.max(totalAllocated * 0.028, 500_000) : 1;

  const indexed = items.map((item, idx) => ({
    id: item.id,
    allocatedAmount: Math.max(0, item.allocatedAmount),
    idx,
    weight:
      totalAllocated > 0
        ? Math.max(Math.max(0, item.allocatedAmount), minVisualWeight)
        : 1,
  }));

  indexed.sort((a, b) => {
    if (b.allocatedAmount !== a.allocatedAmount) {
      return b.allocatedAmount - a.allocatedAmount;
    }
    return a.idx - b.idx;
  });

  return partitionBinary(indexed, 0, 0, width, height);
}
