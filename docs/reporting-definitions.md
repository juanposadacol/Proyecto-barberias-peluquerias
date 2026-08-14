# Definiciones de clientes y reportes

La Fase 6 calcula métricas en PostgreSQL mediante RPCs multi-tenant. El frontend presenta los resultados; no reconstruye importes financieros.

## Fuente de verdad

- Ventas, ticket promedio e ingresos: únicamente `sales` con estado `completed` y sus snapshots `total_amount`.
- Servicios y productos vendidos: `sale_items.quantity`, `unit_price` y `total_amount`. Nunca se consulta el precio vivo del catálogo para reportar historia.
- Formas de pago: transacciones de `sale_payments` y `payment_method_name_snapshot`.
- Cancelaciones, no asistencias y atención: estados reales de `appointments`.
- Ingresos por barbero: solo items `service` cuyo `sale_items.barber_id` identifica al barbero. Los productos no se atribuyen.
- Ticket de servicios por barbero: ingresos de sus items de servicio divididos entre ventas distintas que contienen esos items. No es una métrica de nómina ni comisión.

## Fechas y clientes

Todos los rangos de fecha se convierten a instantes usando `barberias.timezone`. El límite inicial es inclusivo y el final corresponde al inicio del día siguiente, exclusivo.

Una **actividad válida** es una cita `attended` o una venta `completed` vinculada al cliente. La unión evita contar dos veces el mismo par cliente/instante cuando corresponda.

- Cliente nuevo: su primera actividad válida ocurrió dentro del período.
- Cliente recurrente: tuvo actividad válida antes del período y también dentro del período.
- Retención simple: clientes con actividad previa que regresaron dentro del período, comparados con todos los clientes que tenían actividad válida previa.
- Visitas en la ficha: citas `attended`. Una venta manual suma gasto y actividad válida, pero no inventa una visita ni una cita.
- Barbero habitual: el barbero con más citas atendidas; los empates se resuelven por atención más reciente y nombre.

Los registros creados sin actividad válida no se consideran clientes nuevos hasta que exista una atención o venta completada.

## Rendimiento

Los listados de clientes y ventas están paginados. Los reportes aceptan hasta 731 días por consulta. La serie de ventas usa horas para uno o dos días, días hasta 63 días y meses para períodos mayores. No se usan vistas materializadas en esta etapa.
