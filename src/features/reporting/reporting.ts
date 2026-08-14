export type ReportPreset = 'today' | 'yesterday' | 'week' | 'month' | 'previous_month';

function partsInTimeZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function dateInTimeZone(date: Date, timeZone: string): string {
  const parts = partsInTimeZone(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function utcDate(value: string) {
  return new Date(`${value}T12:00:00Z`);
}

function dateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(value: string, days: number) {
  const date = utcDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return dateInput(date);
}

export function reportPeriod(
  preset: ReportPreset,
  timeZone: string,
  now = new Date(),
): { from: string; to: string } {
  const today = dateInTimeZone(now, timeZone);
  if (preset === 'today') return { from: today, to: today };
  if (preset === 'yesterday') {
    const yesterday = addDays(today, -1);
    return { from: yesterday, to: yesterday };
  }

  const date = utcDate(today);
  if (preset === 'week') {
    const mondayOffset = (date.getUTCDay() + 6) % 7;
    return { from: addDays(today, -mondayOffset), to: today };
  }

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  if (preset === 'previous_month') {
    return {
      from: dateInput(new Date(Date.UTC(year, month - 1, 1, 12))),
      to: dateInput(new Date(Date.UTC(year, month, 0, 12))),
    };
  }
  return { from: dateInput(new Date(Date.UTC(year, month, 1, 12))), to: today };
}

export function percentageWidth(value: number, maximum: number): string {
  if (maximum <= 0 || value <= 0) return '0%';
  return `${Math.max(4, Math.min(100, Math.round((value / maximum) * 100)))}%`;
}

export const appointmentStatusLabel: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  attended: 'Atendida',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};
