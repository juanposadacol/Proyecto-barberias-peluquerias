import { z } from "npm:zod@4.4.3";

const optionalNotes = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((value) => value || null);

export const bookingRequestSchema = z
  .object({
    service_id: z.uuid(),
    barber_id: z.uuid().optional().nullable(),
    starts_at: z.iso.datetime({ offset: true }),
    customer_name: z.string().trim().min(2).max(140),
    customer_phone: z
      .string()
      .trim()
      .min(10)
      .max(32)
      .refine((value) => value.replace(/\D/g, "").length >= 10, {
        message: "El teléfono no es válido",
      }),
    customer_notes: optionalNotes,
    idempotency_key: z.uuid(),
  })
  .strict();

export type BookingRequest = z.infer<typeof bookingRequestSchema>;

export function getRequestHostname(request: Request): string | null {
  const origin = request.headers.get("origin");

  if (!origin) return null;

  try {
    const originUrl = new URL(origin);

    if (originUrl.protocol !== "https:" && originUrl.protocol !== "http:") {
      return null;
    }

    if (
      originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1"
    ) {
      const developmentHostname = request.headers
        .get("x-barberia-hostname")
        ?.trim()
        .toLowerCase();

      return developmentHostname || originUrl.hostname;
    }

    return originUrl.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function corsHeaders(origin: string | null): HeadersInit {
  return {
    "access-control-allow-origin": origin ?? "null",
    "access-control-allow-headers":
      "authorization, apikey, content-type, x-client-info, x-barberia-hostname",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-max-age": "86400",
    vary: "Origin",
  };
}
