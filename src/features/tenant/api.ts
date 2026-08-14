import { supabase } from '../../lib/supabase';
import type { AvailableSlot, PublicTenant } from '../../types/domain';

export async function resolveTenant(hostname: string): Promise<PublicTenant | null> {
  const { data, error } = await supabase.rpc('resolve_public_barberia', {
    p_hostname: hostname,
  });

  if (error) throw error;
  return (data as PublicTenant | null) ?? null;
}

export async function getAvailableSlots(input: {
  hostname: string;
  serviceId: string;
  date: string;
  barberId?: string | null;
}): Promise<AvailableSlot[]> {
  const { data, error } = await supabase.rpc('get_available_slots', {
    p_hostname: input.hostname,
    p_service_id: input.serviceId,
    p_date: input.date,
    p_barber_id: input.barberId || null,
  });

  if (error) throw error;
  return (data as AvailableSlot[]) ?? [];
}

export async function createPublicBooking(input: {
  hostname: string;
  service_id: string;
  barber_id: string | null;
  starts_at: string;
  customer_name: string;
  customer_phone: string;
  customer_notes: string | null;
  idempotency_key: string;
}) {
  const { hostname, ...body } = input;
  const { data, error } = await supabase.functions.invoke('book-appointment', {
    body,
    headers: { 'x-barberia-hostname': hostname },
  });

  if (error) throw error;
  return data.booking as {
    appointment_number: string;
    starts_at: string;
    barber_name: string;
    service_name: string;
    status: string;
  };
}
