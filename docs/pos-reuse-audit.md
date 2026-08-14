# Auditoría de reutilización del POS de Plataforma Chorizos

Auditoría de solo lectura realizada sobre el commit `77c850c` de
`plataforma-chorizos-comercial-entrega`. Ese repositorio y su infraestructura no fueron
modificados.

| Elemento              | Situación en Chorizos                                                 | Decisión para Barberías        | Adaptación                                                 | Riesgo |
| --------------------- | --------------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------- | ------ |
| Snapshots de venta    | Pedido, items, cliente, método y totales conservan valores históricos | Reutilizar el patrón           | Renombrar a venta y admitir servicios/productos            | Bajo   |
| Cálculo de precios    | PostgreSQL vuelve a resolver precios y no confía en el navegador      | Reutilizar el patrón           | Precio simple por tenant en el MVP                         | Bajo   |
| Transacción comercial | RPC `SECURITY DEFINER` crea pedido/items y efectos relacionados       | Reutilizar el patrón           | Una RPC crea venta, items, pago y actualiza cliente        | Medio  |
| Idempotencia          | UUID único, validación de reuso y manejo de carreras                  | Reutilizar el patrón corregido | Huella de toda la solicitud por barbería                   | Bajo   |
| Métodos de pago       | Maestro configurable con snapshot en el pago                          | Reutilizar con adaptación      | Seis métodos predeterminados por barbería                  | Bajo   |
| Clientes              | Celular normalizado y acumulados comerciales                          | Reutilizar con adaptación      | Cliente ya pertenece al tenant y acumula gasto             | Bajo   |
| Inventario            | Reservas, kardex, compras y costo promedio                            | No aplica todavía              | Productos sin inventario avanzado, según el roadmap        | Bajo   |
| Crédito/cartera       | Pagos parciales y cuentas por cobrar                                  | No aplica al MVP               | El cobro inicial exige pago total                          | Bajo   |
| Entregas/pedidos      | Máquina de estados e integración logística                            | No aplica                      | La entidad operativa es la cita                            | Bajo   |
| Comprobantes PDF      | Generación con jsPDF en el frontend                                   | Pendiente de adaptar           | Usará snapshots de `sales`, `sale_items` y `sale_payments` | Medio  |
| Reportes              | Métricas financieras y rankings                                       | Reutilizar después             | Agrupar además por servicio y barbero                      | Bajo   |

## Contrato adoptado

- `products`, `payment_methods`, `sales`, `sale_items` y `sale_payments` son tenant-scoped.
- Una cita solo se cobra cuando está `attended` y solo puede originar una venta.
- El servicio de la cita se carga automáticamente con su precio histórico.
- Los productos adicionales y servicios manuales se resuelven otra vez en PostgreSQL.
- El frontend nunca envía un precio autoritativo.
- Las ventas financieras solo se escriben mediante `create_sale`; RLS permite lectura únicamente
  a administradores de la barbería.
- Inventario, crédito, devoluciones y comprobantes quedan fuera de esta fase para evitar copiar
  complejidad que todavía no aporta al MVP.
