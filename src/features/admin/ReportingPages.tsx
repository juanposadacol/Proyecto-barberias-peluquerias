import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, ReceiptText } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { StatePanel } from '../../components/StatePanel';
import { formatMoney, formatTime } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import { percentageWidth, reportPeriod, type ReportPreset } from '../reporting/reporting';
import { appointmentStatusText } from '../../lib/labels';
import { useAdminContext } from './adminContext';
import { PageHeader } from './PageHeader';

type JsonNumber = number | string;

interface DashboardData {
  local_date: string;
  timezone: string;
  appointments_total: number;
  pending: number;
  attended: number;
  sales_total: JsonNumber;
  sales_count: number;
  average_ticket: JsonNumber;
  upcoming: Array<{
    id: string;
    starts_at: string;
    customer: string;
    service: string;
    barber: string;
    status: string;
  }>;
}

interface CustomerSummary {
  id: string;
  full_name: string;
  phone: string;
  first_visit: string | null;
  last_visit: string | null;
  visits: number;
  appointments_total: number;
  cancellations: number;
  no_shows: number;
  total_spent: JsonNumber;
  average_ticket: JsonNumber;
  usual_barber: string | null;
  is_active: boolean;
}

interface CustomerDirectoryData {
  page: number;
  page_size: number;
  total: number;
  customers: CustomerSummary[];
}

interface CustomerDetailData {
  customer: {
    id: string;
    name: string;
    phone: string;
    notes: string | null;
    is_active: boolean;
    first_visit: string | null;
    last_visit: string | null;
  };
  metrics: {
    visits: number;
    total_spent: JsonNumber;
    average_ticket: JsonNumber;
    cancellations: number;
    no_shows: number;
  };
  page: number;
  page_size: number;
  total_events: number;
  history: Array<{
    happened_at: string;
    event_type: 'appointment' | 'manual_sale';
    appointment_id: string | null;
    appointment_number: string | null;
    service: string | null;
    barber: string | null;
    appointment_status: string | null;
    appointment_value: JsonNumber | null;
    sale_id: string | null;
    sale_number: string | null;
    sale_total: JsonNumber | null;
    sale_status: string | null;
    items: SaleItem[];
    payments: Payment[];
  }>;
}

interface SaleItem {
  kind: 'service' | 'product';
  name: string;
  quantity: number;
  unit_price?: JsonNumber;
  total: JsonNumber;
  subtotal?: JsonNumber;
  barber?: string | null;
}

interface Payment {
  id?: string;
  method: string;
  amount: JsonNumber;
  reference?: string | null;
  paid_at?: string;
}

interface BusinessReport {
  period: { from: string; to: string; timezone: string; granularity: string };
  sales: {
    total: JsonNumber;
    count: number;
    average_ticket: JsonNumber;
    services_sold: number;
    products_sold: number;
  };
  appointments: {
    total: number;
    attended: number;
    cancelled: number;
    cancellation_percentage: JsonNumber;
    no_shows: number;
    no_show_percentage: JsonNumber;
  };
  customers: {
    new: number;
    recurring: number;
    retention_returned: number;
    retention_eligible: number;
  };
  trend: Array<{ bucket: string; total: JsonNumber; sales_count: number }>;
  top_services: Array<{
    service_id: string;
    name: string;
    quantity: number;
    revenue: JsonNumber;
    percentage: JsonNumber;
  }>;
  top_products: Array<{
    product_id: string;
    name: string;
    quantity: number;
    revenue: JsonNumber;
  }>;
  barbers: Array<{
    id: string;
    name: string;
    assigned: number;
    attended: number;
    cancelled: number;
    no_shows: number;
    services: number;
    service_revenue: JsonNumber;
    average_service_ticket: JsonNumber;
    attendance_percentage: JsonNumber;
  }>;
  payments: Array<{ code: string; name: string; operations: number; total: JsonNumber }>;
}

interface SaleSummary {
  id: string;
  sale_number: string;
  sold_at: string;
  customer: string | null;
  barber: string | null;
  total: JsonNumber;
  status: string;
  origin: 'manual' | 'appointment';
  appointment_id: string | null;
  items: SaleItem[];
  payments: Payment[];
}

interface SalesHistoryData {
  page: number;
  page_size: number;
  total: number;
  sales: SaleSummary[];
}

interface SaleDetailData {
  id: string;
  sale_number: string;
  status: string;
  sold_at: string;
  barberia: string;
  timezone: string;
  currency: string;
  customer: string | null;
  customer_phone: string | null;
  barber: string | null;
  appointment_id: string | null;
  appointment_number: string | null;
  origin: 'manual' | 'appointment';
  subtotal: JsonNumber;
  discount: JsonNumber;
  total: JsonNumber;
  notes: string | null;
  items: SaleItem[];
  payments: Payment[];
}

const number = (value: JsonNumber | null | undefined) => Number(value ?? 0);
const quantityLabel = (value: number, singular: string, plural: string) =>
  `${value} ${value === 1 ? singular : plural}`;

function formatDate(value: string | null, timezone: string, withTime = false) {
  if (!value) return 'Sin visitas';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' as const } : {}),
    timeZone: timezone,
  }).format(new Date(value));
}

function Pagination({
  page,
  total,
  pageSize,
  onChange,
}: {
  page: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Paginación">
      <button
        className="button button--small"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
        type="button"
      >
        <ChevronLeft size={17} /> Anterior
      </button>
      <span>
        Página {page} de {pages}
      </span>
      <button
        className="button button--small"
        disabled={page === pages}
        onClick={() => onChange(page + 1)}
        type="button"
      >
        Siguiente <ChevronRight size={17} />
      </button>
    </nav>
  );
}

function RequireManager({ children }: { children: ReactNode }) {
  const { canManage } = useAdminContext();
  return canManage ? (
    children
  ) : (
    <StatePanel title="Acceso restringido">
      Este módulo está disponible para administradores de la barbería.
    </StatePanel>
  );
}

export function DashboardPage() {
  const { membership, canManage } = useAdminContext();
  const query = useQuery({
    queryKey: ['dashboard-report', membership.barberia_id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_dashboard_metrics', {
        p_barberia_id: membership.barberia_id,
      });
      if (error) throw error;
      return data as DashboardData;
    },
    enabled: canManage,
    refetchInterval: 60_000,
  });
  if (!canManage) {
    return (
      <StatePanel title="Agenda personal">
        Consulta tus próximas citas desde la sección Agenda.
      </StatePanel>
    );
  }
  if (query.isLoading)
    return <StatePanel title="Preparando el día…">Consultando citas y ventas reales.</StatePanel>;
  if (query.isError || !query.data)
    return (
      <StatePanel title="No fue posible cargar el resumen" tone="error">
        Intenta nuevamente.
      </StatePanel>
    );
  const data = query.data;
  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Hoy"
        title={`Buenos días, ${membership.barberias.name}`}
        description={`Operación del ${formatDate(`${data.local_date}T12:00:00Z`, 'UTC')}.`}
      />
      <section className="metric-grid metric-grid--five">
        <article>
          <span>Citas hoy</span>
          <strong>{data.appointments_total}</strong>
          <small>Total programadas</small>
        </article>
        <article>
          <span>Pendientes</span>
          <strong>{data.pending}</strong>
          <small>Pendientes o confirmadas</small>
        </article>
        <article>
          <span>Atendidos</span>
          <strong>{data.attended}</strong>
          <small>Citas completadas</small>
        </article>
        <article>
          <span>Ventas hoy</span>
          <strong>{formatMoney(number(data.sales_total), membership.barberias.currency)}</strong>
          <small>{quantityLabel(data.sales_count, 'venta completada', 'ventas completadas')}</small>
        </article>
        <article>
          <span>Ticket promedio</span>
          <strong>{formatMoney(number(data.average_ticket), membership.barberias.currency)}</strong>
          <small>Solo ventas completadas</small>
        </article>
      </section>
      <section className="admin-card dashboard-upcoming">
        <div className="section-title-row">
          <div>
            <p className="eyebrow">Agenda</p>
            <h2>Próximas citas</h2>
          </div>
          <Link className="button button--small" to="/admin/agenda">
            Ver agenda
          </Link>
        </div>
        {data.upcoming.length ? (
          <div className="compact-list">
            {data.upcoming.map((appointment) => (
              <article key={appointment.id} className="upcoming-row">
                <time>{formatTime(appointment.starts_at, data.timezone)}</time>
                <div>
                  <strong>{appointment.customer}</strong>
                  <span>{appointment.service}</span>
                </div>
                <span>{appointment.barber}</span>
                <span className={`badge badge--${appointment.status}`}>
                  {appointmentStatusText(appointment.status)}
                </span>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-inline">
            <CalendarDays />
            <p>No quedan citas pendientes para hoy.</p>
          </div>
        )}
      </section>
    </main>
  );
}

export function CustomersPage() {
  const { membership } = useAdminContext();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('last_visit');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['customers-report', membership.barberia_id, search, sort, page],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_customer_directory', {
        p_barberia_id: membership.barberia_id,
        p_search: search || null,
        p_sort: sort,
        p_page: page,
        p_page_size: 20,
      });
      if (error) throw error;
      return data as CustomerDirectoryData;
    },
  });
  return (
    <RequireManager>
      <main className="admin-page">
        <PageHeader
          eyebrow="Relaciones"
          title="Clientes"
          description="Visitas, citas y gasto calculados desde el historial real de la barbería."
        />
        <section className="admin-card filter-bar">
          <label>
            Buscar
            <input
              value={search}
              placeholder="Nombre o celular"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label>
            Ordenar por
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              <option value="last_visit">Última visita</option>
              <option value="visits">Número de visitas</option>
              <option value="total_spent">Total gastado</option>
            </select>
          </label>
        </section>
        {query.isLoading && (
          <section className="admin-card empty-inline">Cargando clientes…</section>
        )}
        {query.isError && (
          <section className="admin-card form-error">No fue posible cargar los clientes.</section>
        )}
        {query.data && (
          <>
            <section className="responsive-table customer-table">
              <div className="table-head">
                <span>Cliente</span>
                <span>Visitas</span>
                <span>Citas</span>
                <span>Última visita</span>
                <span>Total gastado</span>
                <span>Barbero habitual</span>
              </div>
              {query.data.customers.map((customer) => (
                <Link
                  className="table-row customer-row"
                  key={customer.id}
                  to={`/admin/clientes/${customer.id}`}
                >
                  <span data-label="Cliente">
                    <strong>{customer.full_name}</strong>
                    <small>
                      {customer.phone} · {customer.is_active ? 'Activo' : 'Inactivo'}
                    </small>
                  </span>
                  <span data-label="Visitas">
                    <strong>{customer.visits}</strong>
                  </span>
                  <span data-label="Citas">
                    <strong>{customer.appointments_total}</strong>
                    <small>
                      {customer.cancellations} canceladas · {customer.no_shows} no asistió
                    </small>
                  </span>
                  <span data-label="Última visita">
                    {formatDate(customer.last_visit, membership.barberias.timezone)}
                  </span>
                  <span data-label="Total gastado">
                    <strong>
                      {formatMoney(number(customer.total_spent), membership.barberias.currency)}
                    </strong>
                    <small>
                      Ticket{' '}
                      {formatMoney(number(customer.average_ticket), membership.barberias.currency)}
                    </small>
                  </span>
                  <span data-label="Barbero habitual">
                    {customer.usual_barber ?? 'Aún no definido'}
                  </span>
                </Link>
              ))}
              {!query.data.customers.length && (
                <div className="admin-card empty-inline">
                  No encontramos clientes con ese criterio.
                </div>
              )}
            </section>
            <Pagination
              page={page}
              total={query.data.total}
              pageSize={query.data.page_size}
              onChange={setPage}
            />
          </>
        )}
      </main>
    </RequireManager>
  );
}

export function CustomerDetailPage() {
  const { membership } = useAdminContext();
  const { customerId } = useParams();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const queryKey = ['customer-detail', membership.barberia_id, customerId, page];
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_customer_detail', {
        p_barberia_id: membership.barberia_id,
        p_customer_id: customerId!,
        p_page: page,
        p_page_size: 15,
      });
      if (error) throw error;
      return data as CustomerDetailData;
    },
    enabled: Boolean(customerId),
  });
  const update = useMutation({
    mutationFn: async (form: FormData) => {
      const { error } = await supabase
        .from('customers')
        .update({
          notes: String(form.get('notes')).trim() || null,
          is_active: form.get('is_active') === 'on',
        })
        .eq('barberia_id', membership.barberia_id)
        .eq('id', customerId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Ficha actualizada');
      void queryClient.invalidateQueries({
        queryKey: ['customer-detail', membership.barberia_id, customerId],
      });
    },
    onError: (error) => toast.error(error.message),
  });
  if (!customerId) return <Navigate to="/admin/clientes" replace />;
  if (query.isLoading)
    return <StatePanel title="Cargando cliente…">Consultando su historial.</StatePanel>;
  if (query.isError || !query.data)
    return (
      <StatePanel title="Cliente no disponible" tone="error">
        No existe o no pertenece a esta barbería.
      </StatePanel>
    );
  const data = query.data;
  return (
    <RequireManager>
      <main className="admin-page">
        <Link className="back-link" to="/admin/clientes">
          <ArrowLeft size={17} /> Volver a clientes
        </Link>
        <PageHeader
          eyebrow="Ficha del cliente"
          title={data.customer.name}
          description={`${data.customer.phone} · Cliente desde ${formatDate(data.customer.first_visit, membership.barberias.timezone)} · Última visita ${formatDate(data.customer.last_visit, membership.barberias.timezone)}`}
        />
        <section className="metric-grid metric-grid--five">
          <article>
            <span>Visitas</span>
            <strong>{data.metrics.visits}</strong>
          </article>
          <article>
            <span>Total gastado</span>
            <strong>
              {formatMoney(number(data.metrics.total_spent), membership.barberias.currency)}
            </strong>
          </article>
          <article>
            <span>Ticket promedio</span>
            <strong>
              {formatMoney(number(data.metrics.average_ticket), membership.barberias.currency)}
            </strong>
          </article>
          <article>
            <span>Cancelaciones</span>
            <strong>{data.metrics.cancellations}</strong>
          </article>
          <article>
            <span>No asistencias</span>
            <strong>{data.metrics.no_shows}</strong>
          </article>
        </section>
        <section className="admin-card customer-notes">
          <div>
            <p className="eyebrow">Uso interno</p>
            <h2>Observaciones</h2>
          </div>
          <form
            key={`${data.customer.notes}-${data.customer.is_active}`}
            onSubmit={(event) => {
              event.preventDefault();
              update.mutate(new FormData(event.currentTarget));
            }}
          >
            <textarea
              name="notes"
              defaultValue={data.customer.notes ?? ''}
              rows={3}
              placeholder="Preferencias o información útil para el equipo"
            />
            <label className="check-field">
              <input name="is_active" type="checkbox" defaultChecked={data.customer.is_active} />{' '}
              Cliente activo
            </label>
            <button className="button button--primary" disabled={update.isPending} type="submit">
              Guardar
            </button>
          </form>
        </section>
        <section className="history-section">
          <div className="section-title-row">
            <div>
              <p className="eyebrow">Cronología</p>
              <h2>Historial</h2>
            </div>
            <span>{data.total_events} registros</span>
          </div>
          <div className="history-timeline">
            {data.history.map((event, index) => (
              <article
                className="admin-card history-event"
                key={`${event.event_type}-${event.appointment_id ?? event.sale_id}-${index}`}
              >
                <time>{formatDate(event.happened_at, membership.barberias.timezone, true)}</time>
                <div>
                  <strong>
                    {event.service ??
                      (event.event_type === 'manual_sale' ? 'Venta manual' : 'Cita')}
                  </strong>
                  <span>
                    {event.barber ?? 'Sin barbero'}
                    {event.appointment_status
                      ? ` · ${appointmentStatusText(event.appointment_status)}`
                      : ''}
                  </span>
                  {event.items.length > 0 && (
                    <small>
                      {event.items.map((item) => `${item.quantity}× ${item.name}`).join(' · ')}
                    </small>
                  )}
                  {event.payments.length > 0 && (
                    <small>{event.payments.map((payment) => payment.method).join(' + ')}</small>
                  )}
                </div>
                <div className="history-event__amount">
                  <strong>
                    {formatMoney(
                      number(event.sale_total ?? event.appointment_value),
                      membership.barberias.currency,
                    )}
                  </strong>
                  {event.sale_id && (
                    <Link to={`/admin/ventas/${event.sale_id}`}>{event.sale_number}</Link>
                  )}
                </div>
              </article>
            ))}
          </div>
          <Pagination
            page={page}
            total={data.total_events}
            pageSize={data.page_size}
            onChange={setPage}
          />
        </section>
      </main>
    </RequireManager>
  );
}

const presets: Array<{ value: ReportPreset; label: string }> = [
  { value: 'today', label: 'Hoy' },
  { value: 'yesterday', label: 'Ayer' },
  { value: 'week', label: 'Esta semana' },
  { value: 'month', label: 'Este mes' },
  { value: 'previous_month', label: 'Mes anterior' },
];

export function ReportsPage() {
  const { membership } = useAdminContext();
  const initial = reportPeriod('month', membership.barberias.timezone);
  const [range, setRange] = useState(initial);
  const [activePreset, setActivePreset] = useState<string>('month');
  const query = useQuery({
    queryKey: ['business-report', membership.barberia_id, range.from, range.to],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_business_report', {
        p_barberia_id: membership.barberia_id,
        p_from: range.from,
        p_to: range.to,
      });
      if (error) throw error;
      return data as BusinessReport;
    },
  });
  const selectPreset = (preset: ReportPreset) => {
    setRange(reportPeriod(preset, membership.barberias.timezone));
    setActivePreset(preset);
  };
  return (
    <RequireManager>
      <main className="admin-page">
        <PageHeader
          eyebrow="Decisiones"
          title="Reportes"
          description="Ventas, citas y clientes agregados en PostgreSQL con la zona horaria de tu barbería."
        />
        <section className="admin-card report-filters">
          <div className="preset-buttons">
            {presets.map((preset) => (
              <button
                className={
                  activePreset === preset.value
                    ? 'button button--secondary button--small'
                    : 'button button--small'
                }
                key={preset.value}
                onClick={() => selectPreset(preset.value)}
                type="button"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="custom-range">
            <label>
              Desde
              <input
                type="date"
                value={range.from}
                onChange={(event) => {
                  setRange({ ...range, from: event.target.value });
                  setActivePreset('custom');
                }}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                value={range.to}
                onChange={(event) => {
                  setRange({ ...range, to: event.target.value });
                  setActivePreset('custom');
                }}
              />
            </label>
          </div>
        </section>
        {query.isLoading && (
          <section className="admin-card empty-inline">Calculando estadísticas…</section>
        )}
        {query.isError && (
          <section className="admin-card form-error">
            No fue posible calcular este período. El rango máximo es de 24 meses.
          </section>
        )}
        {query.data && <ReportContent data={query.data} currency={membership.barberias.currency} />}
      </main>
    </RequireManager>
  );
}

function ReportContent({ data, currency }: { data: BusinessReport; currency: string }) {
  const maxTrend = Math.max(0, ...data.trend.map((point) => number(point.total)));
  const maxService = Math.max(0, ...data.top_services.map((item) => number(item.revenue)));
  const maxProduct = Math.max(0, ...data.top_products.map((item) => number(item.revenue)));
  return (
    <>
      <section className="metric-grid metric-grid--five">
        <article>
          <span>Ventas</span>
          <strong>{formatMoney(number(data.sales.total), currency)}</strong>
          <small>{quantityLabel(data.sales.count, 'operación', 'operaciones')}</small>
        </article>
        <article>
          <span>Ticket promedio</span>
          <strong>{formatMoney(number(data.sales.average_ticket), currency)}</strong>
        </article>
        <article>
          <span>Servicios realizados</span>
          <strong>{data.sales.services_sold}</strong>
        </article>
        <article>
          <span>Productos vendidos</span>
          <strong>{data.sales.products_sold}</strong>
        </article>
        <article>
          <span>Clientes nuevos</span>
          <strong>{data.customers.new}</strong>
          <small>{data.customers.recurring} recurrentes</small>
        </article>
      </section>
      <section className="report-grid">
        <article className="admin-card report-chart report-chart--wide">
          <div className="section-title-row">
            <div>
              <p className="eyebrow">Evolución</p>
              <h2>
                Ventas por{' '}
                {data.period.granularity === 'hour'
                  ? 'hora'
                  : data.period.granularity === 'month'
                    ? 'mes'
                    : 'día'}
              </h2>
            </div>
          </div>
          {data.trend.length ? (
            <div className="bar-list">
              {data.trend.map((point) => (
                <div className="bar-row" key={point.bucket}>
                  <span>
                    {formatDate(
                      point.bucket,
                      data.period.timezone,
                      data.period.granularity === 'hour',
                    )}
                  </span>
                  <div>
                    <i style={{ width: percentageWidth(number(point.total), maxTrend) }} />
                  </div>
                  <strong>{formatMoney(number(point.total), currency)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-inline">No hay ventas completadas en este período.</div>
          )}
        </article>
        <article className="admin-card">
          <p className="eyebrow">Asistencia</p>
          <h2>Cancelaciones y ausencias</h2>
          <div className="stat-pairs">
            <span>
              <strong>{data.appointments.cancelled}</strong> canceladas{' '}
              <small>{number(data.appointments.cancellation_percentage)}%</small>
            </span>
            <span>
              <strong>{data.appointments.no_shows}</strong> no asistieron{' '}
              <small>{number(data.appointments.no_show_percentage)}%</small>
            </span>
            <span>
              <strong>{data.appointments.attended}</strong> atendidas{' '}
              <small>de {data.appointments.total} citas</small>
            </span>
          </div>
        </article>
        <article className="admin-card">
          <p className="eyebrow">Retención simple</p>
          <h2>Clientes que regresaron</h2>
          <div className="retention-number">
            <strong>{data.customers.retention_returned}</strong>
            <span>
              de{' '}
              {quantityLabel(
                data.customers.retention_eligible,
                'cliente atendido',
                'clientes atendidos',
              )}{' '}
              previamente regresaron durante el período.
            </span>
          </div>
        </article>
      </section>
      <section className="report-grid">
        <Ranking
          title="Servicios más vendidos"
          rows={data.top_services.map((item) => ({
            key: `${item.service_id}-${item.name}`,
            name: item.name,
            detail: `${quantityLabel(item.quantity, 'servicio', 'servicios')} · ${number(item.percentage)}% de ingresos por servicios`,
            value: number(item.revenue),
          }))}
          maximum={maxService}
          currency={currency}
        />
        <Ranking
          title="Productos más vendidos"
          rows={data.top_products.map((item) => ({
            key: `${item.product_id}-${item.name}`,
            name: item.name,
            detail: quantityLabel(item.quantity, 'unidad', 'unidades'),
            value: number(item.revenue),
          }))}
          maximum={maxProduct}
          currency={currency}
        />
      </section>
      <section className="admin-card report-section">
        <div className="section-title-row">
          <div>
            <p className="eyebrow">Operación</p>
            <h2>Rendimiento por barbero</h2>
          </div>
          <small>Los ingresos atribuyen únicamente items de servicio asignados al barbero.</small>
        </div>
        <div className="responsive-table barber-report">
          <div className="table-head">
            <span>Barbero</span>
            <span>Citas</span>
            <span>Asistencia</span>
            <span>Servicios</span>
            <span>Ingresos por servicios</span>
            <span>Ticket de servicios</span>
          </div>
          {data.barbers.map((barber) => (
            <div className="table-row" key={barber.id}>
              <span data-label="Barbero">
                <strong>{barber.name}</strong>
              </span>
              <span data-label="Citas">
                {barber.assigned}
                <small>
                  {barber.cancelled} canceladas · {barber.no_shows} no asistió
                </small>
              </span>
              <span data-label="Asistencia">
                {barber.attended}
                <small>{number(barber.attendance_percentage)}%</small>
              </span>
              <span data-label="Servicios">{barber.services}</span>
              <span data-label="Ingresos">
                {formatMoney(number(barber.service_revenue), currency)}
              </span>
              <span data-label="Ticket">
                {formatMoney(number(barber.average_service_ticket), currency)}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="admin-card report-section">
        <p className="eyebrow">Cobros</p>
        <h2>Formas de pago</h2>
        <div className="payment-grid">
          {data.payments.map((payment) => (
            <article key={`${payment.code}-${payment.name}`}>
              <span>{payment.name}</span>
              <strong>{formatMoney(number(payment.total), currency)}</strong>
              <small>{quantityLabel(payment.operations, 'operación', 'operaciones')}</small>
            </article>
          ))}
          {!data.payments.length && <p>Sin pagos en este período.</p>}
        </div>
      </section>
    </>
  );
}

function Ranking({
  title,
  rows,
  maximum,
  currency,
}: {
  title: string;
  rows: Array<{ key: string; name: string; detail: string; value: number }>;
  maximum: number;
  currency: string;
}) {
  return (
    <article className="admin-card ranking">
      <p className="eyebrow">Más vendidos</p>
      <h2>{title}</h2>
      {rows.length ? (
        rows.map((row) => (
          <div className="ranking-row" key={row.key}>
            <div>
              <strong>{row.name}</strong>
              <small>{row.detail}</small>
            </div>
            <strong>{formatMoney(row.value, currency)}</strong>
            <span>
              <i style={{ width: percentageWidth(row.value, maximum) }} />
            </span>
          </div>
        ))
      ) : (
        <p className="admin-note">Sin datos para este período.</p>
      )}
    </article>
  );
}

export function SalesHistoryPage() {
  const { membership } = useAdminContext();
  const initial = reportPeriod('month', membership.barberias.timezone);
  const [range, setRange] = useState(initial);
  const [search, setSearch] = useState('');
  const [barberId, setBarberId] = useState('');
  const [methodId, setMethodId] = useState('');
  const [page, setPage] = useState(1);
  const filters = useQuery({
    queryKey: ['sales-filter-options', membership.barberia_id],
    queryFn: async () => {
      const [barbers, methods] = await Promise.all([
        supabase
          .from('barbers')
          .select('id,name')
          .eq('barberia_id', membership.barberia_id)
          .order('name'),
        supabase
          .from('payment_methods')
          .select('id,name')
          .eq('barberia_id', membership.barberia_id)
          .order('sort_order'),
      ]);
      const error = barbers.error || methods.error;
      if (error) throw error;
      return { barbers: barbers.data ?? [], methods: methods.data ?? [] };
    },
  });
  const query = useQuery({
    queryKey: ['sales-history', membership.barberia_id, range, search, barberId, methodId, page],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_sales_history', {
        p_barberia_id: membership.barberia_id,
        p_from: range.from,
        p_to: range.to,
        p_search: search || null,
        p_customer_id: null,
        p_barber_id: barberId || null,
        p_payment_method_id: methodId || null,
        p_page: page,
        p_page_size: 20,
      });
      if (error) throw error;
      return data as SalesHistoryData;
    },
  });
  return (
    <RequireManager>
      <main className="admin-page">
        <PageHeader
          eyebrow="Caja"
          title="Historial de ventas"
          description="Valores cerrados, items y pagos exactamente como quedaron registrados en el POS."
        />
        <section className="admin-card sales-filters">
          <label>
            Buscar
            <input
              value={search}
              placeholder="Venta o cliente"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label>
            Desde
            <input
              type="date"
              value={range.from}
              onChange={(event) => {
                setRange({ ...range, from: event.target.value });
                setPage(1);
              }}
            />
          </label>
          <label>
            Hasta
            <input
              type="date"
              value={range.to}
              onChange={(event) => {
                setRange({ ...range, to: event.target.value });
                setPage(1);
              }}
            />
          </label>
          <label>
            Barbero
            <select
              value={barberId}
              onChange={(event) => {
                setBarberId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Todos</option>
              {filters.data?.barbers.map((barber) => (
                <option key={barber.id} value={barber.id}>
                  {barber.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Forma de pago
            <select
              value={methodId}
              onChange={(event) => {
                setMethodId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Todas</option>
              {filters.data?.methods.map((method) => (
                <option key={method.id} value={method.id}>
                  {method.name}
                </option>
              ))}
            </select>
          </label>
        </section>
        {query.isLoading && <section className="admin-card empty-inline">Cargando ventas…</section>}
        {query.isError && (
          <section className="admin-card form-error">No fue posible cargar el historial.</section>
        )}
        {query.data && (
          <>
            <section className="sales-list">
              {query.data.sales.map((sale) => (
                <Link
                  className="admin-card sale-card"
                  key={sale.id}
                  to={`/admin/ventas/${sale.id}`}
                >
                  <ReceiptText />
                  <div>
                    <strong>{sale.sale_number}</strong>
                    <span>{formatDate(sale.sold_at, membership.barberias.timezone, true)}</span>
                    <small>
                      {sale.customer ?? 'Consumidor final'} · {sale.barber ?? 'Sin barbero'}
                    </small>
                    <small>
                      {sale.items.map((item) => `${item.quantity}× ${item.name}`).join(' · ')}
                    </small>
                  </div>
                  <div>
                    <strong>
                      {formatMoney(number(sale.total), membership.barberias.currency)}
                    </strong>
                    <span>{sale.payments.map((payment) => payment.method).join(' + ')}</span>
                    <small>{sale.origin === 'appointment' ? 'Desde cita' : 'Venta manual'}</small>
                  </div>
                  <span className={`badge badge--${sale.status}`}>
                    {sale.status === 'completed' ? 'Completada' : 'Anulada'}
                  </span>
                </Link>
              ))}
              {!query.data.sales.length && (
                <section className="admin-card empty-inline">
                  No hay ventas para estos filtros.
                </section>
              )}
            </section>
            <Pagination
              page={page}
              total={query.data.total}
              pageSize={query.data.page_size}
              onChange={setPage}
            />
          </>
        )}
      </main>
    </RequireManager>
  );
}

export function SaleDetailPage() {
  const { membership } = useAdminContext();
  const { saleId } = useParams();
  const query = useQuery({
    queryKey: ['sale-detail', membership.barberia_id, saleId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_sale_detail', {
        p_barberia_id: membership.barberia_id,
        p_sale_id: saleId!,
      });
      if (error) throw error;
      return data as SaleDetailData;
    },
    enabled: Boolean(saleId),
  });
  if (!saleId) return <Navigate to="/admin/ventas" replace />;
  if (query.isLoading)
    return <StatePanel title="Cargando venta…">Consultando el comprobante.</StatePanel>;
  if (query.isError || !query.data)
    return (
      <StatePanel title="Venta no disponible" tone="error">
        No existe o no pertenece a esta barbería.
      </StatePanel>
    );
  const sale = query.data;
  return (
    <RequireManager>
      <main className="admin-page">
        <Link className="back-link" to="/admin/ventas">
          <ArrowLeft size={17} /> Volver a ventas
        </Link>
        <PageHeader
          eyebrow={sale.origin === 'appointment' ? 'Desde cita' : 'Venta manual'}
          title={sale.sale_number}
          description={`${formatDate(sale.sold_at, sale.timezone, true)} · ${sale.status === 'completed' ? 'Completada' : 'Anulada'}`}
        />
        <section className="sale-detail-grid">
          <article className="admin-card">
            <p className="eyebrow">Información</p>
            <dl className="detail-list">
              <div>
                <dt>Barbería</dt>
                <dd>{sale.barberia}</dd>
              </div>
              <div>
                <dt>Cliente</dt>
                <dd>
                  {sale.customer ?? 'Consumidor final'}
                  {sale.customer_phone ? ` · ${sale.customer_phone}` : ''}
                </dd>
              </div>
              <div>
                <dt>Barbero</dt>
                <dd>{sale.barber ?? 'Sin barbero general'}</dd>
              </div>
              {sale.appointment_number && (
                <div>
                  <dt>Cita vinculada</dt>
                  <dd>{sale.appointment_number}</dd>
                </div>
              )}
            </dl>
          </article>
          <article className="admin-card sale-total-card">
            <span>Total</span>
            <strong>{formatMoney(number(sale.total), sale.currency)}</strong>
            <small>
              Subtotal {formatMoney(number(sale.subtotal), sale.currency)}
              {number(sale.discount)
                ? ` · Descuento ${formatMoney(number(sale.discount), sale.currency)}`
                : ''}
            </small>
          </article>
        </section>
        <section className="admin-card report-section">
          <p className="eyebrow">Detalle</p>
          <h2>Servicios y productos</h2>
          <div className="sale-lines">
            {sale.items.map((item, index) => (
              <div key={`${item.kind}-${item.name}-${index}`}>
                <span>
                  <strong>
                    {item.quantity}× {item.name}
                  </strong>
                  <small>
                    {item.kind === 'service'
                      ? `Servicio${item.barber ? ` · ${item.barber}` : ''}`
                      : 'Producto'}
                  </small>
                </span>
                <span>{formatMoney(number(item.unit_price), sale.currency)} c/u</span>
                <strong>{formatMoney(number(item.subtotal), sale.currency)}</strong>
              </div>
            ))}
          </div>
        </section>
        <section className="admin-card report-section">
          <p className="eyebrow">Pagos</p>
          <h2>Formas de pago</h2>
          <div className="sale-lines">
            {sale.payments.map((payment, index) => (
              <div key={`${payment.method}-${index}`}>
                <span>
                  <strong>{payment.method}</strong>
                  <small>
                    {payment.reference ? `Referencia ${payment.reference}` : 'Sin referencia'}
                  </small>
                </span>
                <strong>{formatMoney(number(payment.amount), sale.currency)}</strong>
              </div>
            ))}
          </div>
        </section>
        <p className="admin-note">
          Las ventas cerradas son de solo lectura. Esta vista no permite alterar datos financieros
          históricos.
        </p>
      </main>
    </RequireManager>
  );
}
