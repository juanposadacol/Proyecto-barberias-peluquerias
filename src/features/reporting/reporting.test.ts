import { describe, expect, it } from 'vitest';
import { dateInTimeZone, percentageWidth, reportPeriod } from './reporting';

describe('reporting helpers', () => {
  const now = new Date('2026-08-14T02:30:00Z');

  it('obtiene la fecha civil de la barbería y no la fecha UTC del navegador', () => {
    expect(dateInTimeZone(now, 'America/Bogota')).toBe('2026-08-13');
    expect(dateInTimeZone(now, 'Europe/Madrid')).toBe('2026-08-14');
  });

  it('calcula períodos consistentes para semana y mes anterior', () => {
    expect(reportPeriod('week', 'America/Bogota', now)).toEqual({
      from: '2026-08-10',
      to: '2026-08-13',
    });
    expect(reportPeriod('previous_month', 'America/Bogota', now)).toEqual({
      from: '2026-07-01',
      to: '2026-07-31',
    });
  });

  it('limita el ancho visual y conserva una barra mínima legible', () => {
    expect(percentageWidth(0, 100)).toBe('0%');
    expect(percentageWidth(1, 100)).toBe('4%');
    expect(percentageWidth(200, 100)).toBe('100%');
  });
});
