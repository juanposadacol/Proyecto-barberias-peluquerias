# Templates públicos, personalización y puesta en marcha

Documento autoritativo de la Fase 7. Describe cómo se eligen y construyen los tres
diseños públicos, qué puede configurar una barbería sin tocar código y cómo se da
de alta un cliente nuevo.

## Principio: un backend, tres presentaciones

`barberia_settings.template_id` apunta a una fila de `templates` (`urban`,
`classic`, `modern`). Ese código es lo único que cambia entre diseños.

Los tres consumen exactamente los mismos datos: las mismas barberías, servicios,
barberos, agenda, clientes, POS, ventas, reportes y reglas multi-tenant. La
diferencia es de presentación.

Para que eso sea una garantía y no una intención, la lógica vive fuera de los
templates:

| Capa              | Archivo                                            | Responsabilidad                                                                  |
| ----------------- | -------------------------------------------------- | -------------------------------------------------------------------------------- |
| Contrato de datos | `resolve_public_barberia`                          | Único origen de los datos públicos del tenant.                                   |
| Modelo de vista   | `src/features/tenant/siteModel.ts`                 | Normaliza el tenant, aplica textos por defecto y agrupa horarios. Puro.          |
| Color             | `src/features/tenant/theme.ts`                     | Convierte la paleta de la barbería en tokens CSS con contraste verificado. Puro. |
| SEO               | `src/features/tenant/seo.ts`                       | Título, descripción, canonical, Open Graph, favicon y datos estructurados.       |
| Selección         | `src/features/tenant/templates/TemplateOutlet.tsx` | Traduce `template.code` a un diseño; un código desconocido cae en `urban`.       |
| Agenda            | `src/features/booking/BookingPanel.tsx`            | Reserva pública compartida por los tres diseños.                                 |

Un template sólo recibe `{ model, tenant, hostname }` y no habla con Supabase.
No puede introducir reglas de negocio propias ni datos de demostración.

Cada diseño se carga como un chunk independiente con su propio CSS, así que el
visitante descarga únicamente el diseño que su barbería eligió.

### Qué distingue a cada diseño

No son variaciones de color: cambian la estructura del documento.

- **Urban** — fondo oscuro, portada a sangre con superposición, marquesina de
  precios, servicios como lista numerada y equipo en carrusel con scroll-snap.
- **Classic** — papel crema y tipografía serif, cinta superior, composición
  centrada y simétrica, carta de precios con línea de puntos, retratos en
  medallón y horario en tabla.
- **Modern** — blanco y líneas finas, portada asimétrica con cifras del negocio,
  servicios como tabla de precios, retículas amplias y barra de reserva fija en
  móvil.

## Cambiar de diseño

El cambio pasa por `set_barberia_template(p_barberia_id, p_template_code)`:

- exige rol administrador de esa barbería;
- rechaza códigos inexistentes;
- actualiza únicamente `template_id`;
- deja registro `TEMPLATE_CHANGED` en `audit_logs`.

Cambiar de diseño no altera clientes, citas, ventas, servicios, barberos,
horarios, configuración ni dominios. La prueba
`005_site_personalization_test.sql` compara el estado completo de la barbería
antes y después de recorrer los tres diseños.

## Qué puede configurar una barbería

Todo desde `/admin/configuracion`, sin desplegar código:

- **Marca y diseño**: frase principal, descripción, logo, imagen principal,
  paleta y diseño.
- **Textos y SEO**: título y subtítulo de portada, texto del botón, sección
  «sobre nosotros», títulos de cada sección, título y descripción para
  buscadores, imagen para compartir y favicon.
- **Contacto y redes**: teléfono, WhatsApp, correo, dirección, ciudad,
  departamento, coordenadas, enlace de mapa, Instagram, Facebook, TikTok,
  YouTube y sitio web.
- **Fotografías**: galería, portada, logo y fotos de barberos vía `barberia_media`.
- **Reglas de agenda**: intervalo entre turnos, días de anticipación y aviso mínimo.
- **Dominios y publicación**: subdominios, dominios propios y estado del sitio.

Cualquier campo vacío se resuelve con un valor derivado del nombre y la
descripción de la barbería. No hay textos de una barbería concreta en el código.

### Colores

La personalización de color está acotada a propósito. Hay paletas predefinidas y
un modo personalizado, pero ningún valor llega crudo al diseño:
`buildThemeTokens` calcula el texto legible sobre cada fondo y corrige el acento
hasta alcanzar 4.5:1 antes de emitir los tokens CSS. Un usuario no puede dejar su
sitio ilegible.

## Puesta en marcha

`/admin/puesta-en-marcha` muestra una lista de verificación calculada en
PostgreSQL por `barberia_onboarding_state`, de modo que el panel y la publicación
comparten una única definición de «está lista».

Pasos obligatorios: datos básicos, logo o imagen principal, contacto y ubicación,
servicios, barberos con servicios asignados, horarios de local y de barbero,
diseño y dominio activo. Opcionales: galería y textos SEO.

`set_barberia_publication` rechaza publicar si falta un paso obligatorio y sella
`onboarding_completed_at` la primera vez que el sitio se publica.

## Dar de alta una barbería nueva

`provision_barberia` (sólo administrador de plataforma) crea en una sola
operación la barbería, su configuración, su host, la membresía del administrador,
los métodos de pago y un horario base de lunes a sábado. Desde ahí el
administrador de esa barbería completa servicios, barberos y contacto y publica.

No hay configuración por barbería en el código fuente: un cliente nuevo no
requiere abrir el repositorio.

## Dominios

La arquitectura ya distingue subdominios de dominios propios y guarda su estado
(`pending`, `verified`, `active`, `failed`). El panel permite registrarlos y el
sitio resuelve por host. La verificación DNS y la contratación de dominios reales
quedan fuera de esta fase: no se ha contratado ni modificado ningún DNS.

## Pendiente para una fase posterior

Comprobantes de venta y anulación formal con motivo, fecha y usuario. La
infraestructura de snapshots y auditoría ya lo permitiría, pero abordarlo aquí
habría desplazado el objetivo de la fase. Queda documentado como trabajo
siguiente.
