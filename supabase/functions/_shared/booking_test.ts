import { bookingRequestSchema, getRequestHostname } from "./booking.ts";

Deno.test("accepts a valid booking and trims customer data", () => {
  const result = bookingRequestSchema.parse({
    service_id: "30000000-0000-4000-8000-000000000001",
    barber_id: null,
    starts_at: "2026-08-17T10:00:00-05:00",
    customer_name: "  Ana Pérez  ",
    customer_phone: "+57 300 123 4567",
    customer_notes: "  Primera visita  ",
    idempotency_key: "50000000-0000-4000-8000-000000000001",
  });

  if (result.customer_name !== "Ana Pérez") {
    throw new Error("customer_name should be trimmed");
  }
});

Deno.test("rejects unknown properties and malformed phone numbers", () => {
  const result = bookingRequestSchema.safeParse({
    service_id: "30000000-0000-4000-8000-000000000001",
    starts_at: "2026-08-17T10:00:00-05:00",
    customer_name: "Ana Pérez",
    customer_phone: "123",
    idempotency_key: "50000000-0000-4000-8000-000000000001",
    barberia_id: "20000000-0000-4000-8000-000000000002",
  });

  if (result.success) throw new Error("invalid request must be rejected");
});

Deno.test("derives the tenant from the browser origin", () => {
  const request = new Request("https://edge.test/book", {
    headers: { origin: "https://el-patron.barberias.co" },
  });

  if (getRequestHostname(request) !== "el-patron.barberias.co") {
    throw new Error("hostname should come from Origin");
  }
});

Deno.test("allows an explicit development hostname only from localhost", () => {
  const localRequest = new Request("http://edge.test/book", {
    headers: {
      origin: "http://localhost:5173",
      "x-barberia-hostname": "demo.barberias.test",
    },
  });
  const remoteRequest = new Request("https://edge.test/book", {
    headers: {
      origin: "https://attacker.test",
      "x-barberia-hostname": "demo.barberias.test",
    },
  });

  if (getRequestHostname(localRequest) !== "demo.barberias.test") {
    throw new Error("localhost override should be accepted");
  }
  if (getRequestHostname(remoteRequest) !== "attacker.test") {
    throw new Error("remote override must be ignored");
  }
});
