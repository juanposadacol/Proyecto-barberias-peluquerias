import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, Clock3, Scissors, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { addDaysInput, formatTime } from '../../lib/format';
import type { PublicTenant } from '../../types/domain';
import { createPublicBooking, getAvailableSlots } from '../tenant/api';

const bookingSchema = z.object({
  serviceId: z.string().min(1, 'Selecciona un servicio'),
  barberId: z.string(),
  date: z.string().min(1, 'Selecciona una fecha'),
  customerName: z.string().trim().min(2, 'Escribe tu nombre').max(140),
  customerPhone: z
    .string()
    .trim()
    .refine((value) => value.replace(/\D/g, '').length >= 10, 'Escribe un celular válido'),
  customerNotes: z.string().trim().max(500),
});

type BookingForm = z.infer<typeof bookingSchema>;

export function BookingPanel({
  tenant,
  hostname,
  preselectedBarberId = null,
  preselectedServiceId = null,
}: {
  tenant: PublicTenant;
  hostname: string;
  /**
   * Permite que un template ofrezca "reservar con este barbero" sin duplicar la
   * agenda. El template debe remontar el panel (`key`) al cambiar la selección.
   */
  preselectedBarberId?: string | null;
  preselectedServiceId?: string | null;
}) {
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [receipt, setReceipt] = useState<{
    appointment_number: string;
    starts_at: string;
    barber_name: string;
    service_name: string;
  } | null>(null);
  const form = useForm<BookingForm>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      serviceId: preselectedServiceId ?? '',
      barberId: preselectedBarberId ?? '',
      date: addDaysInput(1),
      customerName: '',
      customerPhone: '',
      customerNotes: '',
    },
  });
  const [serviceId, barberId, date] = useWatch({
    control: form.control,
    name: ['serviceId', 'barberId', 'date'],
  });
  const compatibleBarbers = useMemo(
    () => tenant.barbers.filter((barber) => !serviceId || barber.service_ids.includes(serviceId)),
    [serviceId, tenant.barbers],
  );
  const slots = useQuery({
    queryKey: ['slots', hostname, serviceId, date, barberId],
    queryFn: () => getAvailableSlots({ hostname, serviceId, date, barberId: barberId || null }),
    enabled: Boolean(serviceId && date),
    refetchInterval: 60_000,
  });
  const booking = useMutation({
    mutationFn: async (values: BookingForm) => {
      if (!selectedSlot) throw new Error('Selecciona una hora disponible');
      return createPublicBooking({
        hostname,
        service_id: values.serviceId,
        barber_id: values.barberId || null,
        starts_at: selectedSlot,
        customer_name: values.customerName,
        customer_phone: values.customerPhone,
        customer_notes: values.customerNotes || null,
        idempotency_key: crypto.randomUUID(),
      });
    },
    onSuccess: (data) => {
      setReceipt(data);
      toast.success('Tu cita quedó reservada');
      void slots.refetch();
    },
    onError: (error) => toast.error(error.message || 'No fue posible crear la cita'),
  });

  if (receipt) {
    return (
      <div className="booking-receipt" role="status">
        <CheckCircle2 size={42} aria-hidden="true" />
        <p className="eyebrow">Reserva confirmada</p>
        <h3>{receipt.appointment_number}</h3>
        <p>
          {receipt.service_name} con {receipt.barber_name}
        </p>
        <strong>{formatTime(receipt.starts_at, tenant.timezone)}</strong>
        <button
          className="button button--secondary"
          type="button"
          onClick={() => {
            setReceipt(null);
            setSelectedSlot('');
            form.reset();
          }}
        >
          Reservar otra cita
        </button>
      </div>
    );
  }

  return (
    <form className="booking-form" onSubmit={form.handleSubmit((values) => booking.mutate(values))}>
      <div className="field-grid">
        <label>
          <span>
            <Scissors size={16} /> Servicio
          </span>
          <select
            {...form.register('serviceId', {
              onChange: () => {
                form.setValue('barberId', '');
                setSelectedSlot('');
              },
            })}
          >
            <option value="">Selecciona</option>
            {tenant.services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </select>
          <small>{form.formState.errors.serviceId?.message}</small>
        </label>
        <label>
          <span>
            <UserRound size={16} /> Barbero
          </span>
          <select
            {...form.register('barberId', { onChange: () => setSelectedSlot('') })}
            disabled={!serviceId}
          >
            <option value="">Cualquier barbero</option>
            {compatibleBarbers.map((barber) => (
              <option key={barber.id} value={barber.id}>
                {barber.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>
            <CalendarDays size={16} /> Fecha
          </span>
          <input
            type="date"
            min={addDaysInput(0)}
            max={addDaysInput(tenant.booking.booking_horizon_days)}
            {...form.register('date', { onChange: () => setSelectedSlot('') })}
          />
        </label>
      </div>

      <fieldset className="slot-picker">
        <legend>
          <Clock3 size={16} /> Hora disponible
        </legend>
        {!serviceId && <p>Selecciona un servicio para consultar la agenda.</p>}
        {slots.isLoading && <p>Consultando disponibilidad…</p>}
        {slots.isError && <p className="form-error">No fue posible consultar la agenda.</p>}
        {slots.data?.length === 0 && <p>No quedan horarios para esta fecha.</p>}
        <div className="slot-grid">
          {slots.data?.map((slot) => (
            <button
              className={selectedSlot === slot.starts_at ? 'slot slot--selected' : 'slot'}
              key={`${slot.barber_id}-${slot.starts_at}`}
              type="button"
              onClick={() => {
                setSelectedSlot(slot.starts_at);
                if (!barberId) form.setValue('barberId', slot.barber_id);
              }}
            >
              <strong>{formatTime(slot.starts_at, tenant.timezone)}</strong>
              <span>{slot.barber_name}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="field-grid">
        <label>
          Nombre
          <input autoComplete="name" placeholder="Tu nombre" {...form.register('customerName')} />
          <small>{form.formState.errors.customerName?.message}</small>
        </label>
        <label>
          Celular
          <input
            autoComplete="tel"
            inputMode="tel"
            placeholder="300 123 4567"
            {...form.register('customerPhone')}
          />
          <small>{form.formState.errors.customerPhone?.message}</small>
        </label>
      </div>
      <label>
        Nota opcional
        <textarea
          rows={3}
          placeholder="Preferencias o indicaciones"
          {...form.register('customerNotes')}
        />
      </label>
      {!selectedSlot && serviceId && (
        <p className="form-error">Selecciona una hora para continuar.</p>
      )}
      <button className="button button--primary" disabled={booking.isPending} type="submit">
        {booking.isPending ? 'Reservando…' : 'Confirmar reserva'}
      </button>
    </form>
  );
}
