import { describe, expect, it } from 'vitest';
import {
  appointmentStatusText,
  domainStatusText,
  mediaKindText,
  membershipRoleText,
  saleStatusText,
} from './labels';

describe('etiquetas del panel', () => {
  it('traduce los estados de cita que ve el dueño de la barbería', () => {
    expect(appointmentStatusText('pending')).toBe('Pendiente');
    expect(appointmentStatusText('attended')).toBe('Atendida');
    expect(appointmentStatusText('no_show')).toBe('No asistió');
    expect(appointmentStatusText('cancelled')).toBe('Cancelada');
  });

  it('traduce estados de venta, dominio, permiso y tipo de imagen', () => {
    expect(saleStatusText('completed')).toBe('Completada');
    expect(saleStatusText('voided')).toBe('Anulada');
    expect(domainStatusText('active')).toBe('Activo');
    expect(membershipRoleText('admin_barberia')).toBe('Administrador');
    expect(mediaKindText('gallery')).toBe('Galería');
  });

  it('no deja huecos en blanco cuando falta el dato', () => {
    expect(appointmentStatusText(null)).toBe('—');
    expect(saleStatusText(undefined)).toBe('—');
    expect(domainStatusText('')).toBe('—');
  });

  it('muestra el valor original si aparece un estado desconocido', () => {
    // Preferimos un valor visible a una celda vacía: así un enum nuevo se nota.
    expect(appointmentStatusText('rescheduled')).toBe('rescheduled');
  });
});
