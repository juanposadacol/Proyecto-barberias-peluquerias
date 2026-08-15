# Producción y operación

Documento autoritativo de la Etapa 8. Describe cómo se despliega la plataforma,
cómo se incorpora una barbería nueva, cómo se comprueba que funciona y cómo se
garantiza que ninguna barbería vea los datos de otra.

## 1. Estado de producción

### Arquitectura

| Pieza                 | Tecnología                         | Dónde vive                     |
| --------------------- | ---------------------------------- | ------------------------------ |
| Sitio público y panel | React 19 + Vite + TypeScript (SPA) | Host estático (`netlify.toml`) |
| Datos y autorización  | PostgreSQL + RLS                   | Supabase                       |
| Autenticación         | Supabase Auth (correo/contraseña)  | Supabase                       |
| Reserva pública       | Edge Function `book-appointment`   | Supabase                       |
| Imágenes              | URLs públicas en `barberia_media`  | Proveedor externo del cliente  |

El frontend nunca es la autoridad de aislamiento: toda consulta pasa por RLS o
por una función con verificación de pertenencia.

### Variables de entorno

Sólo tres, todas públicas. Están documentadas en `.env.example`.

| Variable                        | Obligatoria | Notas                                                   |
| ------------------------------- | ----------- | ------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | sí          | URL del proyecto Supabase de Barberías.                 |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | sí          | Llave pública. Nunca la `service_role`.                 |
| `VITE_DEV_HOSTNAME`             | no          | **Sólo desarrollo.** Se ignora en builds de producción. |

Cualquier variable con prefijo `VITE_` termina en el navegador. `SUPABASE_SERVICE_ROLE_KEY`
sólo puede existir como secreto de las Edge Functions, nunca en el build.

`VITE_DEV_HOSTNAME` fuerza el host con el que se resuelve la barbería. Si se
honrara en producción, esa variable serviría la misma barbería en todos los
dominios; por eso `tenantHostname()` sólo la respeta cuando `import.meta.env.DEV`
es verdadero, y hay una prueba que lo fija.

### Despliegue del frontend

`netlify.toml` declara el build (`npm run build` → `dist`) y tres cosas que
cualquier host estático equivalente necesita:

1. **Redirect SPA** `/* → /index.html 200`. Sin esto, recargar `/admin/agenda`
   devuelve 404. Hay además un `public/_redirects` de respaldo.
2. **`index.html` y `sw.js` sin caché**, para que un despliegue nuevo se vea de
   inmediato; los assets llevan hash y se cachean un año.
3. **Cabeceras de seguridad**: `nosniff`, `X-Frame-Options: DENY`,
   `Referrer-Policy`, HSTS y `Permissions-Policy`.

### Despliegue del backend

```powershell
npx supabase link --project-ref <PROJECT_REF_BARBERIAS>
npx supabase db push --dry-run
npx supabase db push
npx supabase functions deploy book-appointment
```

Antes de desplegar hay que ajustar en Supabase Auth el `site_url` y las
`additional_redirect_urls` al dominio real: `supabase/config.toml` sólo declara
`http://localhost:5173`, que es el valor de desarrollo.

`supabase/seed.sql` es exclusivamente local y `supabase db push` no lo aplica.

## 2. Alta de una barbería nueva

El procedimiento completo no requiere tocar código.

1. **El dueño crea su cuenta** en `/admin/login` con su correo y contraseña. Aún
   no verá nada: no tiene acceso a ninguna barbería.
2. **El administrador de plataforma da de alta la barbería** en
   `/admin/puesta-en-marcha` → «Crear una barbería nueva»: nombre, identificador,
   host, diseño inicial, zona horaria y moneda. Queda creada con su dominio,
   métodos de pago y horario base de lunes a sábado.
3. **Le concede acceso al dueño** en `/admin/equipo`, escribiendo el correo con
   el que se registró y eligiendo «Administrador».
4. **El dueño completa su barbería** desde su propio panel:
   - `/admin/configuracion`: marca, textos, contacto, fotografías, diseño;
   - `/admin/servicios`: servicios con precio y duración;
   - `/admin/barberos`: equipo (heredan servicios y horarios al crearse);
   - `/admin/horarios`: jornada del local;
   - `/admin/equipo`: acceso para sus barberos.
5. **Publica** desde `/admin/puesta-en-marcha`. La lista de verificación se
   calcula en PostgreSQL y la publicación se rechaza si falta un paso obligatorio.
6. **Apuntar el dominio**: si es un subdominio de la plataforma basta con el
   registro DNS comodín; si el cliente trae dominio propio, se registra en
   Configuración → Dominios y se apunta su DNS al host.

Sólo el paso 2 requiere al administrador de plataforma. El resto lo hace el
cliente por sí mismo.

## 3. Lista de comprobación de una barbería

Automática, contra PostgreSQL local:

```powershell
npm run db:test:pg   # migraciones + 212 aserciones pgTAP
npm run e2e:local    # ciclo de vida completo de una barbería nueva
```

`npm run e2e:local` recorre el camino real de un cliente: alta, configuración por
el dueño, publicación, disponibilidad, reserva, rechazo de doble reserva,
idempotencia, agenda, cobro, dashboard, historial y aislamiento frente a las
demás barberías. Deja la base como estaba.

Manual, antes de entregar una barbería:

- [ ] el sitio abre en su host y muestra el diseño elegido;
- [ ] logo, portada, servicios con precio, barberos y horarios son los reales;
- [ ] el botón de reservar lleva a la agenda y ofrece horas;
- [ ] una reserva de prueba aparece en `/admin/agenda`;
- [ ] la cita se confirma, se marca atendida y se cobra en el POS;
- [ ] la venta aparece en Ventas y en el dashboard del día;
- [ ] el dueño entra con su cuenta y sólo ve su barbería;
- [ ] se ve bien en móvil.

## 4. Multi-tenancy: cómo se garantiza el aislamiento

Cuatro capas, ninguna en el frontend:

1. **RLS en las 27 tablas.** Una prueba falla si aparece cualquier tabla pública
   sin RLS activada.
2. **Claves compuestas.** Las relaciones usan `(barberia_id, id)`, así que una
   fila no puede referenciar a otra barbería ni por error de programación.
3. **Verificación en las funciones.** Toda función `security definer` que recibe
   un `barberia_id` comprueba `is_barberia_member` / `is_barberia_admin` antes de
   devolver nada. Las dos funciones públicas (`resolve_public_barberia` y
   `get_available_slots`) resuelven el tenant desde el host, no desde parámetros.
4. **Superficie pública mínima.** `anon` no tiene ningún permiso de tabla y sólo
   puede ejecutar cinco funciones. La reserva pública sólo la puede invocar la
   Edge Function con `service_role`.

`supabase/tests/006_cross_tenant_matrix_test.sql` recorre **todas** las tablas
con `barberia_id` e intenta leer, actualizar y borrar datos de otra barbería,
como administrador y como barbero. Al ser dinámica, cualquier tabla que se añada
en el futuro queda cubierta automáticamente: si alguien crea una tabla sin RLS
correcta, la suite falla.

## 5. Limitaciones conocidas

- **No hay un proyecto Supabase productivo.** La plataforma está preparada para
  desplegarse, pero el proyecto remoto todavía no existe y no se ha contratado
  ningún servicio. Hasta que exista, «producción» está verificada sólo contra
  PostgreSQL local.
- **Las imágenes se referencian por URL.** No hay subida de archivos: el cliente
  aporta URLs públicas. Storage con subida directa queda para más adelante.
- **La verificación de dominios propios es manual.** El estado se registra, pero
  no hay comprobación automática de DNS.
- **No hay comprobantes ni anulación de ventas.** `sales.status` ya contempla
  `voided` y los reportes lo excluyen, pero no existe todavía la operación de
  anular con motivo, fecha y usuario.
- **No hay recordatorios automáticos** por WhatsApp o correo.
- **El registro de cuentas es abierto.** Es intencional —el dueño se registra y
  después recibe acceso— pero implica que cualquiera puede crear una cuenta sin
  barbería asignada. No obtiene ningún dato: sin membresía activa no ve nada.
