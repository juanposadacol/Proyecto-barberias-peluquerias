# Proyecto Barberías — instrucciones del repositorio

## Arquitectura

- Aplicación única React + Vite + TypeScript, con sitio público, reserva y panel administrativo.
- Backend independiente en Supabase: PostgreSQL, Auth, Row Level Security, Edge Functions y Storage.
- SaaS multi-tenant: toda fila de negocio debe llevar `barberia_id`; el frontend nunca es la autoridad de aislamiento.
- Templates públicos `urban`, `classic` y `modern` consumen el mismo contrato de datos.
- Los templates son sólo presentación: reciben `{ model, tenant, hostname }` y no consultan Supabase. El modelo de vista (`src/features/tenant/siteModel.ts`), el color (`theme.ts`) y el SEO (`seo.ts`) son puros y compartidos; no duplicar esa lógica dentro de un diseño.
- Cambiar el template de una barbería no puede alterar ningún dato operativo. Usa `set_barberia_template`, nunca un `update` directo de `template_id`.
- La configuración de una barbería vive en `barberia_settings` y `barberia_media`. No agregar configuraciones por barbería en el código fuente.
- Plataforma Chorizos es solo una fuente de patrones reutilizables. No modificar su repositorio, base de datos ni contratos.

## Git e integración

- Rama productiva: `main`.
- Trabajar en ramas `agent/<descripcion>`, con commits acotados y PR hacia `main`.
- No hacer force push a `main` ni fusionar con checks requeridos fallando.

## Instalación y validación

```powershell
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
npm run supabase:start
npm run db:lint
npm run db:test
npm run functions:check
npm run functions:test
npm run smoke:local
```

- Node.js mínimo: 22. Deno: 2.9.5.
- Las pruebas SQL requieren Docker Desktop en ejecución.
- Ejecutar las validaciones frontend y SQL antes de cada PR.
- `npm run dev:local` obtiene la URL y llave pública del Supabase CLI sin crear archivos de credenciales.
- `npm run db:test:pg` es un respaldo para entornos sin Docker: aplica migraciones y pgTAP contra un PostgreSQL local con `scripts/local-pg-harness.sql`. No sustituye a `npm run db:test`.
- El seed local crea `demo.localhost`; nunca desplegar el seed a un entorno remoto.

## Supabase y seguridad

- El proyecto Supabase de Barberías debe ser independiente del proyecto de Chorizos.
- Nunca exponer `SUPABASE_SERVICE_ROLE_KEY` ni otros secretos con prefijo `VITE_`.
- Toda tabla tenant-scoped debe tener RLS, índices iniciados por `barberia_id` y relaciones compuestas que impidan referencias cruzadas.
- Las reservas públicas solo escriben mediante una Edge Function y una función SQL transaccional.
- Cada cambio de autorización debe probar Barbería A contra Barbería B con usuarios y roles distintos.
- Toda función usada dentro de un `check` debe ser inmutable y tener `execute` concedido a los roles que escriben en la tabla; de lo contrario el `update` falla en tiempo de ejecución.
- `supabase/tests/006_cross_tenant_matrix_test.sql` recorre dinámicamente todas las tablas con `barberia_id`: una tabla nueva queda cubierta sin tocar la prueba, y falla si su RLS no aísla.
- `VITE_DEV_HOSTNAME` sólo puede honrarse en desarrollo: en producción serviría el mismo tenant en todos los dominios.
- No borrar ni resetear bases remotas. `supabase db reset` solo se permite contra el entorno local explícito.

## Despliegue

- Frontend: proveedor por confirmar mediante evidencia del repositorio/servicio. No asumir Netlify hasta configurarlo.
- Backend: migraciones con `supabase db push` y Edge Functions con `supabase functions deploy`, únicamente contra el proyecto enlazado de Barberías.
- Verificar el project ref antes de cualquier despliegue remoto y compararlo con la configuración documentada.
- Smoke test mínimo: resolver tenant por host, iniciar sesión, comprobar aislamiento, consultar slots y crear una reserva idempotente.

## Rollback

- Frontend: redeplegar el artefacto/commit anterior conocido.
- Migraciones: usar migraciones compensatorias compatibles; nunca editar una migración ya aplicada ni ejecutar resets remotos.
- Edge Functions: redeplegar la versión del commit anterior.
