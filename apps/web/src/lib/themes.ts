import {
  THEME_PRESETS as VALIDATION_THEME_PRESETS,
  type ThemePreset,
} from "@repo/validation";

export type { ThemePreset };

export interface ThemePresetMeta {
  id: ThemePreset;
  name: string;
  shortName: string;
  subtitle: string;
  primaryHex: string;
  accentHex: string;
  canvasHex: string;
  swatchGradient: string;
}

export const THEME_STORAGE_KEY = "nikahin:theme";

export const VALID_THEME_PRESETS: readonly ThemePreset[] =
  VALIDATION_THEME_PRESETS;

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: "navy-gold",
    name: "Navy & Champagne Gold",
    shortName: "Navy Gold",
    subtitle: "Royal Midnight Classic",
    primaryHex: "#122344",
    accentHex: "#C89F52",
    canvasHex: "#F6F8FB",
    swatchGradient:
      "linear-gradient(135deg, #122344 0%, #122344 52%, #C89F52 52%, #EAD093 100%)",
  },
  {
    id: "sage-ivory",
    name: "Botanical Sage & Ivory",
    shortName: "Sage Ivory",
    subtitle: "Intimate Garden Serenity",
    primaryHex: "#244236",
    accentHex: "#B8934C",
    canvasHex: "#F7F8F5",
    swatchGradient:
      "linear-gradient(135deg, #244236 0%, #244236 52%, #B8934C 52%, #E2C98F 100%)",
  },
  {
    id: "burgundy-gold",
    name: "Royal Burgundy & Gold",
    shortName: "Burgundy Gold",
    subtitle: "Heritage Ballroom Elegance",
    primaryHex: "#5A1D2B",
    accentHex: "#C99D4E",
    canvasHex: "#FAF7F7",
    swatchGradient:
      "linear-gradient(135deg, #5A1D2B 0%, #5A1D2B 52%, #C99D4E 52%, #ECD298 100%)",
  },
  {
    id: "blush-champagne",
    name: "Plum Rose & Champagne",
    shortName: "Blush Rose",
    subtitle: "Romantic Sunset Glow",
    primaryHex: "#4B2638",
    accentHex: "#C4838A",
    canvasHex: "#FAF6F8",
    swatchGradient:
      "linear-gradient(135deg, #4B2638 0%, #4B2638 52%, #C4838A 52%, #E7BAC0 100%)",
  },
] as const;

export function isValidThemePreset(value: unknown): value is ThemePreset {
  return (
    typeof value === "string" &&
    (VALID_THEME_PRESETS as readonly string[]).includes(value)
  );
}

export function getThemeMeta(id: ThemePreset): ThemePresetMeta {
  const found = THEME_PRESETS.find((preset) => preset.id === id);
  return found ?? THEME_PRESETS[0]!;
}
