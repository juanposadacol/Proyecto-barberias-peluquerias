import { createClient } from "npm:@supabase/supabase-js@2.110.7";

import {
  bookingRequestSchema,
  corsHeaders,
  getRequestHostname,
} from "../_shared/booking.ts";

const MAX_BODY_BYTES = 16_384;
const RATE_LIMIT_REQUESTS = 8;
const RATE_LIMIT_WINDOW_SECONDS = 600;

const knownErrors: Record<string, { status: number; message: string }> = {
  BARBERIA_NOT_AVAILABLE: { status: 404, message: "Barbería no disponible" },
  SERVICE_NOT_AVAILABLE: { status: 422, message: "Servicio no disponible" },
  SLOT_UNAVAILABLE: {
    status: 409,
    message: "El horario ya no está disponible",
  },
  INVALID_CUSTOMER: {
    status: 422,
    message: "Los datos del cliente no son válidos",
  },
  IDEMPOTENCY_KEY_REQUIRED: {
    status: 422,
    message: "Falta la llave de idempotencia",
  },
};

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
  requestId: string,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-request-id": requestId,
    },
  });
}

Deno.serve(async (request) => {
  const requestId = crypto.randomUUID();
  const origin = request.headers.get("origin");

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (request.method !== "POST") {
    return jsonResponse(
      { error: "METHOD_NOT_ALLOWED" },
      405,
      origin,
      requestId,
    );
  }

  const hostname = getRequestHostname(request);
  if (!hostname) {
    return jsonResponse(
      { error: "INVALID_ORIGIN", message: "No se pudo determinar la barbería" },
      400,
      origin,
      requestId,
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: "PAYLOAD_TOO_LARGE" }, 413, origin, requestId);
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: "INVALID_BODY" }, 400, origin, requestId);
  }

  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: "PAYLOAD_TOO_LARGE" }, 413, origin, requestId);
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "INVALID_JSON" }, 400, origin, requestId);
  }

  const parsed = bookingRequestSchema.safeParse(json);
  if (!parsed.success) {
    return jsonResponse(
      {
        error: "VALIDATION_ERROR",
        issues: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      422,
      origin,
      requestId,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      JSON.stringify({ requestId, event: "missing_server_configuration" }),
    );
    return jsonResponse(
      { error: "SERVER_CONFIGURATION_ERROR" },
      500,
      origin,
      requestId,
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]
    ?.trim();
  const subject = `${forwardedFor || "unknown"}:${parsed.data.customer_phone}`;
  const { data: allowed, error: rateLimitError } = await supabase.rpc(
    "check_request_rate_limit",
    {
      p_bucket: `public-booking:${hostname}`,
      p_subject: subject,
      p_max_requests: RATE_LIMIT_REQUESTS,
      p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
    },
  );

  if (rateLimitError) {
    console.error(JSON.stringify({ requestId, event: "rate_limit_error" }));
    return jsonResponse(
      { error: "BOOKING_UNAVAILABLE" },
      503,
      origin,
      requestId,
    );
  }
  if (!allowed) {
    return jsonResponse(
      { error: "RATE_LIMITED", message: "Intenta nuevamente en unos minutos" },
      429,
      origin,
      requestId,
    );
  }

  const { data, error } = await supabase.rpc("book_public_appointment", {
    p_hostname: hostname,
    p_service_id: parsed.data.service_id,
    p_barber_id: parsed.data.barber_id ?? null,
    p_starts_at: parsed.data.starts_at,
    p_customer_name: parsed.data.customer_name,
    p_customer_phone: parsed.data.customer_phone,
    p_customer_notes: parsed.data.customer_notes,
    p_idempotency_key: parsed.data.idempotency_key,
  });

  if (error) {
    const mapped = knownErrors[error.message];
    if (mapped) {
      return jsonResponse(
        { error: error.message, message: mapped.message },
        mapped.status,
        origin,
        requestId,
      );
    }

    console.error(
      JSON.stringify({ requestId, event: "booking_error", code: error.code }),
    );
    return jsonResponse(
      { error: "BOOKING_UNAVAILABLE" },
      503,
      origin,
      requestId,
    );
  }

  return jsonResponse({ booking: data }, 201, origin, requestId);
});
