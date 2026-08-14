import type { ColorPreset } from '../../types/domain';

/**
 * Personalización de color acotada.
 *
 * Una barbería elige una paleta o dos colores, pero nunca puede dejar el sitio
 * ilegible: todo color que llegue de la base de datos pasa por un ajuste de
 * contraste antes de convertirse en token CSS del template.
 */

export interface ThemeInput {
  primaryColor: string;
  accentColor: string;
  preset: ColorPreset;
}

export interface ThemeTokens {
  '--tenant-primary': string;
  '--tenant-accent': string;
  '--tenant-on-primary': string;
  '--tenant-on-accent': string;
  '--tenant-accent-strong': string;
  '--tenant-accent-soft': string;
}

export const COLOR_PRESETS: Array<{
  code: Exclude<ColorPreset, 'custom'>;
  name: string;
  primary: string;
  accent: string;
}> = [
  { code: 'onyx', name: 'Ónix', primary: '#111827', accent: '#F59E0B' },
  { code: 'ember', name: 'Ember', primary: '#1C1917', accent: '#DC2626' },
  { code: 'sand', name: 'Arena', primary: '#3F3025', accent: '#B4763A' },
  { code: 'forest', name: 'Bosque', primary: '#14261D', accent: '#3F9C6B' },
  { code: 'indigo', name: 'Índigo', primary: '#1E1B4B', accent: '#6366F1' },
];

const HEX = /^#([0-9a-f]{6})$/i;
const FALLBACK_PRIMARY = '#111827';
const FALLBACK_ACCENT = '#F59E0B';

/** Contraste mínimo AA para texto grande y elementos de interfaz. */
export const MIN_CONTRAST = 4.5;

export function normalizeHex(value: string | null | undefined, fallback: string): string {
  const candidate = value?.trim() ?? '';
  return HEX.test(candidate) ? candidate.toLowerCase() : fallback;
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHex(hex, FALLBACK_PRIMARY).slice(1);
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ];
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb
    .map((channel) =>
      Math.round(clamp(channel, 0, 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function relativeLuminance(hex: string): number {
  const linear = (channel: number): number => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Texto legible sobre un fondo arbitrario, sin depender de la elección del usuario. */
export function readableTextOn(background: string): string {
  return contrastRatio('#ffffff', background) >= contrastRatio('#111111', background)
    ? '#ffffff'
    : '#111111';
}

function mix(hex: string, target: [number, number, number], amount: number): string {
  const rgb = hexToRgb(hex);
  return rgbToHex([
    rgb[0] + (target[0] - rgb[0]) * amount,
    rgb[1] + (target[1] - rgb[1]) * amount,
    rgb[2] + (target[2] - rgb[2]) * amount,
  ]);
}

/**
 * Acerca el color al blanco o al negro hasta alcanzar el contraste mínimo contra
 * `background`. Devuelve el color original cuando ya es legible.
 */
export function ensureContrast(color: string, background: string, minRatio = MIN_CONTRAST): string {
  const safeColor = normalizeHex(color, FALLBACK_ACCENT);
  if (contrastRatio(safeColor, background) >= minRatio) return safeColor;

  const target: [number, number, number] =
    relativeLuminance(background) > 0.35 ? [0, 0, 0] : [255, 255, 255];

  let best = safeColor;
  for (let step = 1; step <= 20; step += 1) {
    best = mix(safeColor, target, step / 20);
    if (contrastRatio(best, background) >= minRatio) return best;
  }
  return best;
}

export function resolveThemeColors(input: ThemeInput): { primary: string; accent: string } {
  const preset = COLOR_PRESETS.find((item) => item.code === input.preset);
  if (preset) return { primary: preset.primary, accent: preset.accent };
  return {
    primary: normalizeHex(input.primaryColor, FALLBACK_PRIMARY),
    accent: normalizeHex(input.accentColor, FALLBACK_ACCENT),
  };
}

/**
 * Tokens que consumen los tres templates. Cada template decide cómo usarlos,
 * pero ninguno recibe un par de colores sin verificar.
 */
export function buildThemeTokens(input: ThemeInput): ThemeTokens {
  const { primary, accent } = resolveThemeColors(input);
  const onPrimary = readableTextOn(primary);
  const onAccent = readableTextOn(accent);

  return {
    '--tenant-primary': primary,
    '--tenant-accent': accent,
    '--tenant-on-primary': onPrimary,
    '--tenant-on-accent': onAccent,
    // Variante legible del acento sobre el color principal (títulos, íconos, bordes).
    '--tenant-accent-strong': ensureContrast(accent, primary, 4.5),
    // Variante legible del acento sobre fondos claros de sección.
    '--tenant-accent-soft': ensureContrast(accent, '#ffffff', 4.5),
  };
}

export function themeStyle(input: ThemeInput): Record<string, string> {
  return buildThemeTokens(input) as unknown as Record<string, string>;
}
