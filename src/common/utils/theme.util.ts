import { z } from 'zod';
import {
  ALLOWED_BORDER_RADII,
  ALLOWED_LAYOUT_PRESETS,
  ALLOWED_THEME_FONTS,
  DEFAULT_STORE_THEME,
} from '../constants/marketplace.constants';

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

export const storeThemeSchema = z.object({
  primaryColor: z.string().regex(hexColorRegex, 'Color primario debe ser hexadecimal (#RRGGBB)'),
  accentColor: z.string().regex(hexColorRegex, 'Color de acento debe ser hexadecimal (#RRGGBB)'),
  backgroundColor: z.string().regex(hexColorRegex, 'Color de fondo debe ser hexadecimal (#RRGGBB)'),
  fontFamily: z.enum(ALLOWED_THEME_FONTS),
  layoutPreset: z.enum(ALLOWED_LAYOUT_PRESETS),
  borderRadius: z.enum(ALLOWED_BORDER_RADII),
});

export type StoreThemeConfig = z.infer<typeof storeThemeSchema>;

export function parseStoreTheme(input: unknown): StoreThemeConfig {
  const parsed = storeThemeSchema.safeParse(input);
  if (!parsed.success) {
    return { ...DEFAULT_STORE_THEME };
  }
  return parsed.data;
}

/**
 * Devuelve '#FFFFFF' o '#0F172A' según luminancia relativa WCAG
 * para garantizar que el texto sobre un color primario siempre sea legible.
 */
export function getAccessibleTextColor(hexColor: string): '#FFFFFF' | '#0F172A' {
  if (!hexColorRegex.test(hexColor)) return '#FFFFFF';
  const r = parseInt(hexColor.slice(1, 3), 16) / 255;
  const g = parseInt(hexColor.slice(3, 5), 16) / 255;
  const b = parseInt(hexColor.slice(5, 7), 16) / 255;

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.45 ? '#0F172A' : '#FFFFFF';
}
