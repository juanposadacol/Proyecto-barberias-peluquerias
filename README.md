# Proyecto Barberías y Peluquerías

SaaS multi-tenant para barberías de barrio en Colombia. Incluye sitio público configurable, tres templates, reservas en tiempo real y panel para servicios, barberos, horarios, agenda, clientes, punto de venta y reportes operacionales.

El proyecto es independiente de Plataforma Chorizos. La base de datos, la autenticación y los despliegues de Chorizos no se comparten ni se modifican.

## Arquitectura

- React 19, Vite, TypeScript, TanStack Query y PWA para el sitio y panel.
- Supabase independiente con PostgreSQL, Auth, RLS y Edge Functions.
- Aislamiento por `barberia_id`, relaciones compuestas y políticas por membresía.
- Reserva pública transaccional con idempotencia, exclusión de traslapes y rate limiting.
- POS transaccional con productos, métodos de pago, snapshots históricos y flujo cita atendida → cobro.
- Dashboard y reportes PostgreSQL paginados para clientes, ventas, asistencia, retención, servicios, productos, barberos y formas de pago.
- Templates `urban`, `classic` y `modern`: tres diseños independientes sobre un único modelo de vista, el mismo backend y la misma agenda pública.
- Personalización por barbería desde el panel: marca, colores con contraste garantizado, textos de portada, fotografías, contacto, SEO, dominios y publicación.

## Desarrollo local

Requisitos: Node.js 22 o superior, Docker Desktop y Deno 2.9.5.

```powershell
npm ci
npm run supabase:start
npm run dev:local
```

Abre `http://localhost:5173`. El comando obtiene de Supabase CLI las credenciales públicas locales en memoria y resuelve el tenant `demo.localhost`; no crea archivos con llaves.

El seed local incluye usuarios de demostración con contraseña `LocalDemo!2026`:

- `admin@demo.localhost`: panel completo de El Patrón Barber Club (`demo.localhost`).
- `barbero@demo.localhost`: acceso limitado a su agenda.
- `plataforma@demo.localhost`: administrador de plataforma; puede dar de alta barberías nuevas.
- `admin@studio.localhost`: administra Cumbre Studio (`studio.localhost`), la segunda barbería demo que sirve para comprobar el aislamiento entre tenants y comparar diseños.

Estas identidades son fixtures locales; `supabase db push` no aplica `supabase/seed.sql` al proyecto remoto.

## Validación

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run db:lint
npm run db:test
npm run functions:check
npm run functions:test
npm run smoke:local
```

Las pruebas pgTAP crean Barbería A y Barbería B dentro de transacciones que terminan en rollback. Cubren RLS, membresías, roles, relaciones cruzadas, clientes, slots, reservas, idempotencia, transiciones de agenda, ventas, items, pagos, métricas, períodos y zonas horarias.

El análisis de reutilización del POS existente está documentado en
[`docs/pos-reuse-audit.md`](./docs/pos-reuse-audit.md). El POS de Barberías conserva sus patrones
seguros sin modificar ni compartir infraestructura con Plataforma Chorizos.

Las definiciones autoritativas de métricas, clientes nuevos/recurrentes y atribución por barbero están en [`docs/reporting-definitions.md`](./docs/reporting-definitions.md).

La arquitectura de los tres templates públicos, la personalización por barbería y el flujo de puesta en marcha están documentados en [`docs/templates-y-onboarding.md`](./docs/templates-y-onboarding.md).

El despliegue, el alta de una barbería nueva, la lista de comprobación y las garantías de aislamiento están en [`docs/produccion-y-operacion.md`](./docs/produccion-y-operacion.md).

```powershell
npm run e2e:local   # ciclo de vida completo de una barbería nueva
```

Si el entorno no puede ejecutar Docker, `npm run db:test:pg` aplica las migraciones y las pruebas pgTAP contra un PostgreSQL local usando `scripts/local-pg-harness.sql`. Es un respaldo de desarrollo: la validación oficial sigue siendo `npm run db:test`.

## Supabase remoto

Antes de desplegar, enlaza exclusivamente el proyecto Supabase de Barberías y confirma su project ref:

```powershell
npx supabase link --project-ref <PROJECT_REF_BARBERIAS>
npx supabase db push --dry-run
npx supabase db push
npx supabase functions deploy book-appointment
```

Nunca uses el project ref, las credenciales ni la base de datos de Plataforma Chorizos. Consulta [AGENTS.md](./AGENTS.md) para seguridad, integración y rollback.
