import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, PackagePlus, Plus, ReceiptText, ShoppingCart } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { StatePanel } from '../../components/StatePanel';
import { formatMoney, formatTime } from '../../lib/format';
import { appointmentStatusText, saleStatusText } from '../../lib/labels';
import { supabase } from '../../lib/supabase';
import type { Appointment, TenantMembership } from '../../types/domain';
import { buildSaleItems, calculateSalePreview } from '../pos/pos';

interface AdminContextValue {
  membership: TenantMembership;
  canManage: boolean;
}

interface ProductRow {
  id: string;
  name: string;
  description: string | null;
  price: number;
  is_active: boolean;
}

interface ServiceRow {
  id: string;
  name: string;
  price: number;
}

interface BarberRow {
  id: string;
  name: string;
}

interface CustomerRow {
  id: string;
  full_name: string;
  phone: string;
}

interface PaymentMethodRow {
  id: string;
  code: string;
  name: string;
  requires_reference: boolean;
}

interface SaleRow {
  id: string;
  sale_number: string;
  appointment_id: string | null;
  customer_name_snapshot: string | null;
  barber_name_snapshot: string | null;
  total_amount: number;
  status: 'completed' | 'voided';
  sold_at: string;
}

interface SaleResult {
  sale_id: string;
  sale_number: string;
  total: number;
  idempotent_replay: boolean;
}

export function PosPage() {
  const { membership, canManage } = useOutletContext<AdminContextValue>();
  const [searchParams, setSearchParams] = useSearchParams();
  const appointmentId = searchParams.get('appointment');
  const queryClient = useQueryClient();
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedBarberId, setSelectedBarberId] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [reference, setReference] = useState('');
  const [discount, setDiscount] = useState(0);
  const [productQuantities, setProductQuantities] = useState<Record<string, number>>({});
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [lastSale, setLastSale] = useState<SaleResult | null>(null);

  const catalog = useQuery({
    queryKey: ['pos-catalog', membership.barberia_id],
    queryFn: async () => {
      const [products, services, barbers, customers, paymentMethods] = await Promise.all([
        supabase
          .from('products')
          .select('id,name,description,price,is_active')
          .eq('barberia_id', membership.barberia_id)
          .eq('is_active', true)
          .order('sort_order')
          .order('name'),
        supabase
          .from('services')
          .select('id,name,price')
          .eq('barberia_id', membership.barberia_id)
          .eq('is_active', true)
          .order('sort_order')
          .order('name'),
        supabase
          .from('barbers')
          .select('id,name')
          .eq('barberia_id', membership.barberia_id)
          .eq('is_active', true)
          .order('sort_order')
          .order('name'),
        supabase
          .from('customers')
          .select('id,full_name,phone')
          .eq('barberia_id', membership.barberia_id)
          .order('last_visit_at', { ascending: false, nullsFirst: false })
          .limit(100),
        supabase
          .from('payment_methods')
          .select('id,code,name,requires_reference')
          .eq('barberia_id', membership.barberia_id)
          .eq('is_active', true)
          .order('sort_order'),
      ]);
      const error =
        products.error ||
        services.error ||
        barbers.error ||
        customers.error ||
        paymentMethods.error;
      if (error) throw error;
      return {
        products: products.data as ProductRow[],
        services: services.data as ServiceRow[],
        barbers: barbers.data as BarberRow[],
        customers: customers.data as CustomerRow[],
        paymentMethods: paymentMethods.data as PaymentMethodRow[],
      };
    },
    enabled: canManage,
  });

  const appointment = useQuery({
    queryKey: ['pos-appointment', membership.barberia_id, appointmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('barberia_id', membership.barberia_id)
        .eq('id', appointmentId!)
        .maybeSingle();
      if (error) throw error;
      return data as Appointment | null;
    },
    enabled: canManage && Boolean(appointmentId),
  });

  const existingSale = useQuery({
    queryKey: ['pos-appointment-sale', membership.barberia_id, appointmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales')
        .select(
          'id,sale_number,appointment_id,customer_name_snapshot,barber_name_snapshot,total_amount,status,sold_at',
        )
        .eq('barberia_id', membership.barberia_id)
        .eq('appointment_id', appointmentId!)
        .maybeSingle();
      if (error) throw error;
      return data as SaleRow | null;
    },
    enabled: canManage && Boolean(appointmentId),
  });

  const recentSales = useQuery({
    queryKey: ['pos-sales', membership.barberia_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales')
        .select(
          'id,sale_number,appointment_id,customer_name_snapshot,barber_name_snapshot,total_amount,status,sold_at',
        )
        .eq('barberia_id', membership.barberia_id)
        .order('sold_at', { ascending: false })
        .limit(12);
      if (error) throw error;
      return data as SaleRow[];
    },
    enabled: canManage,
  });

  const activePaymentMethodId = paymentMethodId || catalog.data?.paymentMethods[0]?.id || '';
  const selectedPaymentMethod = catalog.data?.paymentMethods.find(
    (method) => method.id === activePaymentMethodId,
  );
  const preview = useMemo(
    () =>
      calculateSalePreview({
        appointmentPrice: appointment.data?.price_snapshot ?? 0,
        serviceId: appointmentId ? '' : selectedServiceId,
        services: catalog.data?.services ?? [],
        products: catalog.data?.products ?? [],
        productQuantities,
        discount,
      }),
    [
      appointment.data?.price_snapshot,
      appointmentId,
      catalog.data,
      discount,
      productQuantities,
      selectedServiceId,
    ],
  );

  const sale = useMutation({
    mutationFn: async () => {
      const items = buildSaleItems(appointmentId ? '' : selectedServiceId, productQuantities);
      const { data, error } = await supabase.rpc('create_sale', {
        p_barberia_id: membership.barberia_id,
        p_idempotency_key: idempotencyKey,
        p_payment_method_id: activePaymentMethodId,
        p_items: items,
        p_appointment_id: appointmentId,
        p_customer_id: appointmentId ? null : selectedCustomerId || null,
        p_barber_id: appointmentId ? null : selectedBarberId || null,
        p_discount: discount,
        p_reference: reference || null,
        p_notes: appointmentId ? 'Cobro originado desde la agenda' : 'Venta manual desde POS',
      });
      if (error) throw error;
      return data as SaleResult;
    },
    onSuccess: (result) => {
      setLastSale(result);
      setProductQuantities({});
      setSelectedServiceId('');
      setDiscount(0);
      setReference('');
      setIdempotencyKey(crypto.randomUUID());
      toast.success(`Venta ${result.sale_number} registrada`);
      void queryClient.invalidateQueries({ queryKey: ['pos-sales', membership.barberia_id] });
      void queryClient.invalidateQueries({
        queryKey: ['pos-appointment-sale', membership.barberia_id, appointmentId],
      });
    },
    onError: (error) => toast.error(error.message),
  });

  const createProduct = useMutation({
    mutationFn: async (form: FormData) => {
      const { error } = await supabase.from('products').insert({
        barberia_id: membership.barberia_id,
        name: String(form.get('name')).trim(),
        price: Number(form.get('price')),
        description: String(form.get('description')).trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Producto agregado');
      void queryClient.invalidateQueries({ queryKey: ['pos-catalog', membership.barberia_id] });
    },
    onError: (error) => toast.error(error.message),
  });

  if (!canManage) {
    return (
      <StatePanel title="Acceso restringido">
        El POS está disponible únicamente para administradores de la barbería.
      </StatePanel>
    );
  }
  if (catalog.isLoading || (appointmentId && appointment.isLoading)) {
    return <StatePanel title="Cargando POS…">Preparando catálogo y medios de pago.</StatePanel>;
  }
  if (catalog.isError || appointment.isError || existingSale.isError) {
    return (
      <StatePanel title="No fue posible abrir el POS" tone="error">
        Revisa la conexión local e intenta nuevamente.
      </StatePanel>
    );
  }

  const linkedAppointment = appointment.data;
  const alreadyCharged = existingSale.data;
  const hasLines = Boolean(
    appointmentId ||
    selectedServiceId ||
    Object.values(productQuantities).some((value) => value > 0),
  );
  const canSubmit =
    hasLines &&
    preview.total > 0 &&
    Boolean(activePaymentMethodId) &&
    (!selectedPaymentMethod?.requires_reference || Boolean(reference.trim())) &&
    (!selectedServiceId || Boolean(selectedBarberId)) &&
    (!appointmentId || linkedAppointment?.status === 'attended') &&
    !alreadyCharged;

  return (
    <main className="admin-page">
      <header className="admin-page__header">
        <div>
          <p className="eyebrow">Caja</p>
          <h1>Punto de venta</h1>
          <p>Cobra servicios y productos con precios verificados nuevamente en PostgreSQL.</p>
        </div>
      </header>

      {appointmentId && !linkedAppointment && (
        <section className="admin-card pos-alert pos-alert--error">
          La cita no existe o no pertenece a esta barbería.
        </section>
      )}
      {linkedAppointment && (
        <section className="admin-card pos-appointment">
          <div>
            <p className="eyebrow">Cita vinculada</p>
            <h2>{linkedAppointment.customer_name_snapshot}</h2>
            <span>
              {linkedAppointment.service_name_snapshot} con {linkedAppointment.barber_name_snapshot}
            </span>
          </div>
          <div>
            <span className={`badge badge--${linkedAppointment.status}`}>
              {appointmentStatusText(linkedAppointment.status)}
            </span>
            <strong>
              {formatMoney(linkedAppointment.price_snapshot, membership.barberias.currency)}
            </strong>
          </div>
          <button
            className="button button--ghost button--small"
            type="button"
            onClick={() => setSearchParams({})}
          >
            Venta sin cita
          </button>
        </section>
      )}
      {alreadyCharged && (
        <section className="admin-card pos-alert">
          <ReceiptText />
          <div>
            <strong>Esta cita ya fue cobrada en {alreadyCharged.sale_number}</strong>
            <span>{formatMoney(alreadyCharged.total_amount, membership.barberias.currency)}</span>
          </div>
        </section>
      )}

      <div className="pos-layout">
        <section className="pos-catalog">
          {!appointmentId && (
            <div className="admin-card pos-manual-fields">
              <label>
                Cliente (opcional)
                <select
                  value={selectedCustomerId}
                  onChange={(event) => setSelectedCustomerId(event.target.value)}
                >
                  <option value="">Consumidor final</option>
                  {catalog.data?.customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.full_name} · {customer.phone}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Barbero
                <select
                  value={selectedBarberId}
                  onChange={(event) => setSelectedBarberId(event.target.value)}
                >
                  <option value="">Selecciona</option>
                  {catalog.data?.barbers.map((barber) => (
                    <option key={barber.id} value={barber.id}>
                      {barber.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Servicio
                <select
                  value={selectedServiceId}
                  onChange={(event) => setSelectedServiceId(event.target.value)}
                >
                  <option value="">Sin servicio</option>
                  {catalog.data?.services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name} · {formatMoney(service.price, membership.barberias.currency)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="pos-section-title">
            <div>
              <p className="eyebrow">Productos adicionales</p>
              <h2>Catálogo</h2>
            </div>
          </div>
          <div className="pos-product-grid">
            {catalog.data?.products.map((product) => {
              const quantity = productQuantities[product.id] ?? 0;
              return (
                <article
                  className={
                    quantity
                      ? 'admin-card pos-product pos-product--selected'
                      : 'admin-card pos-product'
                  }
                  key={product.id}
                >
                  <PackagePlus />
                  <div>
                    <strong>{product.name}</strong>
                    <small>{product.description || 'Producto de venta en mostrador'}</small>
                  </div>
                  <strong>{formatMoney(product.price, membership.barberias.currency)}</strong>
                  <div className="quantity-control" aria-label={`Cantidad de ${product.name}`}>
                    <button
                      type="button"
                      onClick={() =>
                        setProductQuantities((current) => ({
                          ...current,
                          [product.id]: Math.max(0, quantity - 1),
                        }))
                      }
                    >
                      <Minus aria-label={`Quitar ${product.name}`} size={16} />
                    </button>
                    <span>{quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setProductQuantities((current) => ({
                          ...current,
                          [product.id]: Math.min(100, quantity + 1),
                        }))
                      }
                    >
                      <Plus aria-label={`Agregar ${product.name}`} size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
            {catalog.data?.products.length === 0 && (
              <div className="admin-card admin-empty pos-empty">
                <PackagePlus />
                <h2>Aún no hay productos</h2>
                <p>Agrega ceras, shampoo u otros artículos para ofrecerlos en caja.</p>
              </div>
            )}
          </div>

          <form
            className="admin-card inline-create pos-product-create"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              const form = event.currentTarget;
              createProduct.mutate(new FormData(form), { onSuccess: () => form.reset() });
            }}
          >
            <input name="name" placeholder="Nuevo producto" minLength={2} required />
            <input name="price" type="number" min="0" step="100" placeholder="Precio" required />
            <input name="description" placeholder="Descripción opcional" />
            <button className="button" disabled={createProduct.isPending} type="submit">
              {createProduct.isPending ? 'Guardando…' : 'Agregar producto'}
            </button>
          </form>
        </section>

        <aside className="admin-card pos-checkout">
          <div className="pos-checkout__title">
            <ShoppingCart />
            <div>
              <p className="eyebrow">Resumen</p>
              <h2>Cobro</h2>
            </div>
          </div>
          {linkedAppointment && (
            <div className="pos-line">
              <span>{linkedAppointment.service_name_snapshot}</span>
              <strong>
                {formatMoney(linkedAppointment.price_snapshot, membership.barberias.currency)}
              </strong>
            </div>
          )}
          {!appointmentId && selectedServiceId && (
            <div className="pos-line">
              <span>
                {catalog.data?.services.find((service) => service.id === selectedServiceId)?.name}
              </span>
              <strong>
                {formatMoney(
                  catalog.data?.services.find((service) => service.id === selectedServiceId)
                    ?.price ?? 0,
                  membership.barberias.currency,
                )}
              </strong>
            </div>
          )}
          {catalog.data?.products
            .filter((product) => (productQuantities[product.id] ?? 0) > 0)
            .map((product) => (
              <div className="pos-line" key={product.id}>
                <span>
                  {productQuantities[product.id]} × {product.name}
                </span>
                <strong>
                  {formatMoney(
                    product.price * (productQuantities[product.id] ?? 0),
                    membership.barberias.currency,
                  )}
                </strong>
              </div>
            ))}
          {!hasLines && <p className="admin-note">Selecciona un servicio o producto.</p>}
          <label>
            Descuento
            <input
              type="number"
              min="0"
              max={preview.subtotal}
              step="100"
              value={discount}
              onChange={(event) => setDiscount(Number(event.target.value))}
            />
          </label>
          <label>
            Método de pago
            <select
              value={activePaymentMethodId}
              onChange={(event) => setPaymentMethodId(event.target.value)}
              required
            >
              {catalog.data?.paymentMethods.map((method) => (
                <option key={method.id} value={method.id}>
                  {method.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Referencia {selectedPaymentMethod?.requires_reference ? '(obligatoria)' : '(opcional)'}
            <input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              required={selectedPaymentMethod?.requires_reference}
              placeholder="Número de transacción"
            />
          </label>
          <div className="pos-totals">
            <span>
              Subtotal{' '}
              <strong>{formatMoney(preview.subtotal, membership.barberias.currency)}</strong>
            </span>
            <span>
              Descuento{' '}
              <strong>-{formatMoney(preview.discount, membership.barberias.currency)}</strong>
            </span>
            <span className="pos-total">
              Total <strong>{formatMoney(preview.total, membership.barberias.currency)}</strong>
            </span>
          </div>
          {appointmentId && linkedAppointment?.status !== 'attended' && (
            <p className="form-error">Marca primero la cita como atendida.</p>
          )}
          <button
            className="button button--primary pos-submit"
            type="button"
            disabled={!canSubmit || sale.isPending}
            onClick={() => sale.mutate()}
          >
            {sale.isPending ? 'Registrando…' : 'Finalizar venta'}
          </button>
          {lastSale && (
            <div className="pos-success">
              <ReceiptText />
              <span>Venta {lastSale.sale_number}</span>
              <strong>{formatMoney(lastSale.total, membership.barberias.currency)}</strong>
            </div>
          )}
        </aside>
      </div>

      <section className="pos-history">
        <div className="pos-section-title">
          <div>
            <p className="eyebrow">Historial</p>
            <h2>Ventas recientes</h2>
          </div>
        </div>
        <div className="admin-list">
          {recentSales.data?.map((row) => (
            <article className="admin-row pos-sale-row" key={row.id}>
              <ReceiptText />
              <div>
                <strong>{row.sale_number}</strong>
                <small>
                  {row.customer_name_snapshot || 'Consumidor final'} ·{' '}
                  {row.barber_name_snapshot || 'Venta de producto'}
                </small>
              </div>
              <span>{formatTime(row.sold_at, membership.barberias.timezone)}</span>
              <span className={`badge badge--${row.status}`}>{saleStatusText(row.status)}</span>
              <strong>{formatMoney(row.total_amount, membership.barberias.currency)}</strong>
            </article>
          ))}
          {!recentSales.isLoading && recentSales.data?.length === 0 && (
            <div className="admin-card admin-empty pos-empty">
              <ReceiptText />
              <h2>Aún no hay ventas</h2>
              <p>Las ventas finalizadas aparecerán aquí.</p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
