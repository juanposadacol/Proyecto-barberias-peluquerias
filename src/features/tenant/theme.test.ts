import { describe, expect, it } from 'vitest';
import {
  buildThemeTokens,
  contrastRatio,
  ensureContrast,
  normalizeHex,
  readableTextOn,
  resolveThemeColors,
} from './theme';

describe('tema personalizable con contraste garantizado', () => {
  it('descarta valores de color inválidos', () => {
    expect(normalizeHex('#ABCDEF', '#111827')).toBe('#abcdef');
    expect(normalizeHex('rojo', '#111827')).toBe('#111827');
    expect(normalizeHex(null, '#111827')).toBe('#111827');
    expect(normalizeHex('#12345', '#111827')).toBe('#111827');
  });

  it('elige texto legible sobre cualquier fondo', () => {
    expect(readableTextOn('#111827')).toBe('#ffffff');
    expect(readableTextOn('#fdf6e3')).toBe('#111111');
  });

  it('corrige un acento ilegible en lugar de romper el diseño', () => {
    // Amarillo sobre blanco: contraste ~1.07:1.
    expect(contrastRatio('#ffee00', '#ffffff')).toBeLessThan(2);

    const corrected = ensureContrast('#ffee00', '#ffffff');
    expect(contrastRatio(corrected, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('respeta un acento que ya cumple el contraste mínimo', () => {
    expect(ensureContrast('#111827', '#ffffff')).toBe('#111827');
  });

  it('una paleta predefinida ignora los colores personalizados', () => {
    expect(
      resolveThemeColors({ primaryColor: '#ff0000', accentColor: '#00ff00', preset: 'forest' }),
    ).toEqual({ primary: '#14261D', accent: '#3F9C6B' });
  });

  it('genera tokens legibles incluso con la peor combinación posible', () => {
    const tokens = buildThemeTokens({
      primaryColor: '#ffffff',
      accentColor: '#fffff0',
      preset: 'custom',
    });

    expect(
      contrastRatio(tokens['--tenant-accent-strong'], tokens['--tenant-primary']),
    ).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens['--tenant-accent-soft'], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(tokens['--tenant-on-primary'], tokens['--tenant-primary']),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(tokens['--tenant-on-accent'], tokens['--tenant-accent']),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
