/**
 * Etiquetas en español para los valores de enum que llegan de PostgreSQL.
 *
 * El panel lo usa un dueño de barbería, no un desarrollador: mostrar `no_show`
 * o `voided` en crudo no es aceptable. Cualquier valor desconocido cae en el
 * propio código en vez de renderizar vacío, para que un enum nuevo se note.
 */

const APPOINTMENT_STATUS: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  attended: 'Atendida',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};

const SALE_STATUS: Record<string, string> = {
  completed: 'Completada',
  voided: 'Anulada',
};

const DOMAIN_STATUS: Record<string, string> = {
  pending: 'Pendiente',
  verified: 'Verificado',
  active: 'Activo',
  failed: 'Falló',
};

const MEMBERSHIP_ROLE: Record<string, string> = {
  admin_barberia: 'Administrador',
  barber: 'Barbero',
};

const MEDIA_KIND: Record<string, string> = {
  logo: 'Logo',
  hero: 'Portada',
  gallery: 'Galería',
  barber: 'Barbero',
};

function translate(dictionary: Record<string, string>, value: string | null | undefined): string {
  if (!value) return '—';
  return dictionary[value] ?? value;
}

export function appointmentStatusText(value: string | null | undefined): string {
  return translate(APPOINTMENT_STATUS, value);
}

export function saleStatusText(value: string | null | undefined): string {
  return translate(SALE_STATUS, value);
}

export function domainStatusText(value: string | null | undefined): string {
  return translate(DOMAIN_STATUS, value);
}

export function membershipRoleText(value: string | null | undefined): string {
  return translate(MEMBERSHIP_ROLE, value);
}

export function mediaKindText(value: string | null | undefined): string {
  return translate(MEDIA_KIND, value);
}

/** Mantiene la forma de diccionario que ya consumían los reportes. */
export const appointmentStatusLabel = APPOINTMENT_STATUS;
