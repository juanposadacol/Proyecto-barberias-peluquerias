import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Clock3,
  LayoutDashboard,
  LogOut,
  Menu,
  Scissors,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { NavLink, Navigate, Outlet, useOutletContext, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { StatePanel } from '../../components/StatePanel';
import { addDaysInput, formatMoney, formatTime, localDateInput } from '../../lib/format';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import type { AdminBarber, AdminService, Appointment, TenantMembership } from '../../types/domain';
import { useAuth } from '../auth/AuthProvider';

const navigation = [
  { to: '/admin', label: 'Resumen', icon: LayoutDashboard, end: true },
  { to: '/admin/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/admin/pos', label: 'POS', icon: ShoppingCart, requiresManage: true },
  { to: '/admin/servicios', label: 'Servicios', icon: Scissors },
  { to: '/admin/barberos', label: 'Barberos', icon: Users },
  { to: '/admin/horarios', label: 'Horarios', icon: Clock3 },
  { to: '/admin/configuracion', label: 'Configuración', icon: Settings },
];

interface AdminContextValue {
  membership: TenantMembership;
  canManage: boolean;
}

async function loadMembership(): Promise<TenantMembership | null> {
  const { data, error } = await supabase
    .from('barberia_memberships')
    .select('barberia_id, role, barberias!inner(id, name, slug, timezone, currency)')
    .eq('is_active', true)
    .order('created_at')
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as TenantMembership | null;
}

export function AdminLoginPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/admin" replace />;
  if (!isSupabaseConfigured) {
    return (
      <StatePanel title="Conecta Supabase">
        <p>El panel requiere las variables públicas del proyecto Barberías.</p>
      </StatePanel>
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')),
      password: String(form.get('password')),
    });
    if (signInError) setError('Correo o contraseña incorrectos.');
    setLoading(false);
  };

  return (
    <main className="login-page">
      <section className="login-brand">
        <span className="brand-mark">B</span>
        <p className="eyebrow">Proyecto Barberías</p>
        <h1>Tu operación, clara desde la primera cita.</h1>
        <p>Agenda, equipo, servicios y sitio público en un solo lugar.</p>
      </section>
      <form className="login-card" onSubmit={(event) => void submit(event)}>
        <p className="eyebrow">Acceso administrativo</p>
        <h2>Bienvenido</h2>
        <label>
          Correo
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Contraseña
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="button button--primary" disabled={loading} type="submit">
          {loading ? 'Ingresando…' : 'Ingresar'}
        </button>
        <a href="/">Volver al sitio público</a>
      </form>
    </main>
  );
}

export function AdminLayout() {
  const { user, loading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const membershipQuery = useQuery({
    queryKey: ['admin-membership', user?.id],
    queryFn: loadMembership,
    enabled: Boolean(user),
  });

  if (loading) return <StatePanel title="Validando acceso…">Un momento.</StatePanel>;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (membershipQuery.isLoading)
    return <StatePanel title="Cargando tu barbería…">Un momento.</StatePanel>;
  if (membershipQuery.isError) {
    return (
      <StatePanel title="No fue posible cargar tu acceso" tone="error">
        Intenta nuevamente.
      </StatePanel>
    );
  }
  if (!membershipQuery.data) {
    return (
      <StatePanel title="Sin acceso asignado">
        <p>Tu usuario no tiene una membresía activa en una barbería.</p>
        <button className="button" type="button" onClick={() => void signOut()}>
          Cerrar sesión
        </button>
      </StatePanel>
    );
  }

  const context: AdminContextValue = {
    membership: membershipQuery.data,
    canManage: ['owner', 'admin_barberia'].includes(membershipQuery.data.role),
  };

  return (
    <div className="admin-shell">
      <aside className={menuOpen ? 'admin-sidebar admin-sidebar--open' : 'admin-sidebar'}>
        <div className="admin-sidebar__brand">
          <span className="brand-mark">B</span>
          <span>
            <strong>{context.membership.barberias.name}</strong>
            <small>{context.membership.role.replace('_', ' ')}</small>
          </span>
          <button
            className="icon-button mobile-only"
            onClick={() => setMenuOpen(false)}
            type="button"
          >
            <X aria-label="Cerrar menú" />
          </button>
        </div>
        <nav aria-label="Administración">
          {navigation
            .filter((item) => !item.requiresManage || context.canManage)
            .map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} end={end} to={to} onClick={() => setMenuOpen(false)}>
                <Icon size={19} /> {label}
              </NavLink>
            ))}
        </nav>
        <button className="sidebar-signout" type="button" onClick={() => void signOut()}>
          <LogOut size={18} /> Cerrar sesión
        </button>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <button
            className="icon-button mobile-only"
            onClick={() => setMenuOpen(true)}
            type="button"
          >
            <Menu aria-label="Abrir menú" />
          </button>
          <span>{user.email}</span>
          <a className="button button--small" href="/" target="_blank">
            Ver sitio
          </a>
        </header>
        <Outlet context={context} />
      </div>
    </div>
  );
}

function useAdminContext() {
  return useOutletContext<AdminContextValue>();
}

function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="admin-page__header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
}

export function DashboardPage() {
  const { membership } = useAdminContext();
  const tenantId = membership.barberia_id;
  const today = localDateInput();
  const tomorrow = addDaysInput(1);
  const metrics = useQuery({
    queryKey: ['dashboard', tenantId, today],
    queryFn: async () => {
      const [appointments, services, barbers] = await Promise.all([
        supabase
          .from('appointments')
          .select('id,status,price_snapshot', { count: 'exact' })
          .eq('barberia_id', tenantId)
          .gte('starts_at', `${today}T00:00:00`)
          .lt('starts_at', `${tomorrow}T00:00:00`),
        supabase
          .from('services')
          .select('id', { count: 'exact', head: true })
          .eq('barberia_id', tenantId)
          .eq('is_active', true),
        supabase
          .from('barbers')
          .select('id', { count: 'exact', head: true })
          .eq('barberia_id', tenantId)
          .eq('is_active', true),
      ]);
      const error = appointments.error || services.error || barbers.error;
      if (error) throw error;
      const rows = (appointments.data ?? []) as Array<{ status: string; price_snapshot: number }>;
      return {
        appointments: appointments.count ?? rows.length,
        confirmed: rows.filter((row) => row.status === 'confirmed').length,
        projected: rows
          .filter((row) => !['cancelled', 'no_show'].includes(row.status))
          .reduce((total, row) => total + Number(row.price_snapshot), 0),
        services: services.count ?? 0,
        barbers: barbers.count ?? 0,
      };
    },
  });
  const data = metrics.data ?? {
    appointments: 0,
    confirmed: 0,
    projected: 0,
    services: 0,
    barbers: 0,
  };

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Hoy"
        title={`Hola, ${membership.barberias.name}`}
        description="Así se ve la operación de tu barbería."
      />
      <section className="metric-grid">
        <article>
          <span>Citas de hoy</span>
          <strong>{data.appointments}</strong>
          <small>{data.confirmed} confirmadas</small>
        </article>
        <article>
          <span>Ingreso proyectado</span>
          <strong>{formatMoney(data.projected, membership.barberias.currency)}</strong>
          <small>Sin cancelaciones</small>
        </article>
        <article>
          <span>Servicios activos</span>
          <strong>{data.services}</strong>
          <small>Catálogo publicado</small>
        </article>
        <article>
          <span>Barberos activos</span>
          <strong>{data.barbers}</strong>
          <small>Equipo disponible</small>
        </article>
      </section>
      <section className="admin-card admin-empty">
        <CalendarDays size={36} />
        <h2>Agenda del día</h2>
        <p>Consulta, confirma y completa las citas desde la vista de agenda.</p>
        <NavLink className="button button--primary" to="/admin/agenda">
          Abrir agenda
        </NavLink>
      </section>
    </main>
  );
}

export function ServicesPage() {
  const { membership, canManage } = useAdminContext();
  const queryClient = useQueryClient();
  const queryKey = ['admin-services', membership.barberia_id];
  const services = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .eq('barberia_id', membership.barberia_id)
        .order('sort_order')
        .order('name');
      if (error) throw error;
      return data as AdminService[];
    },
  });
  const createService = useMutation({
    mutationFn: async (form: FormData) => {
      const name = String(form.get('name')).trim();
      const { error } = await supabase.from('services').insert({
        barberia_id: membership.barberia_id,
        name,
        slug: name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
        price: Number(form.get('price')),
        duration_minutes: Number(form.get('duration')),
        description: String(form.get('description')).trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Servicio creado');
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(error.message),
  });
  const toggle = async (service: AdminService) => {
    const { error } = await supabase
      .from('services')
      .update({ is_active: !service.is_active })
      .eq('id', service.id)
      .eq('barberia_id', membership.barberia_id);
    if (error) toast.error(error.message);
    else void queryClient.invalidateQueries({ queryKey });
  };

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Catálogo"
        title="Servicios"
        description="Precios, duración y publicación por barbería."
      />
      {canManage && (
        <form
          className="admin-card inline-create"
          onSubmit={(event) => {
            event.preventDefault();
            createService.mutate(new FormData(event.currentTarget));
            event.currentTarget.reset();
          }}
        >
          <input name="name" placeholder="Nombre del servicio" required minLength={2} />
          <input name="price" type="number" min="0" step="1000" placeholder="Precio" required />
          <input name="duration" type="number" min="5" step="5" placeholder="Minutos" required />
          <input name="description" placeholder="Descripción corta" />
          <button
            className="button button--primary"
            disabled={createService.isPending}
            type="submit"
          >
            Agregar
          </button>
        </form>
      )}
      <section className="admin-list">
        {services.data?.map((service) => (
          <article className="admin-row" key={service.id}>
            <span className={service.is_active ? 'status-dot status-dot--active' : 'status-dot'} />
            <div>
              <strong>{service.name}</strong>
              <small>{service.description || 'Sin descripción'}</small>
            </div>
            <span>{service.duration_minutes} min</span>
            <strong>{formatMoney(service.price, membership.barberias.currency)}</strong>
            {canManage && (
              <button
                className="button button--small"
                type="button"
                onClick={() => void toggle(service)}
              >
                {service.is_active ? 'Ocultar' : 'Publicar'}
              </button>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}

export function BarbersPage() {
  const { membership, canManage } = useAdminContext();
  const queryClient = useQueryClient();
  const queryKey = ['admin-barbers', membership.barberia_id];
  const barbers = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('barbers')
        .select('*')
        .eq('barberia_id', membership.barberia_id)
        .order('sort_order')
        .order('name');
      if (error) throw error;
      return data as AdminBarber[];
    },
  });
  const createBarber = useMutation({
    mutationFn: async (form: FormData) => {
      const { data: barber, error } = await supabase
        .from('barbers')
        .insert({
          barberia_id: membership.barberia_id,
          name: String(form.get('name')).trim(),
          specialty: String(form.get('specialty')).trim() || null,
          bio: String(form.get('bio')).trim() || null,
        })
        .select('id')
        .single();
      if (error) throw error;
      const [servicesResult, hoursResult] = await Promise.all([
        supabase
          .from('services')
          .select('id')
          .eq('barberia_id', membership.barberia_id)
          .eq('is_active', true),
        supabase
          .from('business_hours')
          .select('weekday,opens_at,closes_at')
          .eq('barberia_id', membership.barberia_id)
          .eq('is_active', true),
      ]);
      if (servicesResult.error || hoursResult.error) {
        throw servicesResult.error || hoursResult.error;
      }
      const services = servicesResult.data;
      if (services.length) {
        const { error: assignmentError } = await supabase.from('barber_services').insert(
          services.map((service) => ({
            barberia_id: membership.barberia_id,
            barber_id: barber.id,
            service_id: service.id,
          })),
        );
        if (assignmentError) throw assignmentError;
      }
      if (hoursResult.data.length) {
        const { error: hoursError } = await supabase.from('barber_hours').insert(
          hoursResult.data.map((hour) => ({
            barberia_id: membership.barberia_id,
            barber_id: barber.id,
            weekday: hour.weekday,
            starts_at: hour.opens_at,
            ends_at: hour.closes_at,
          })),
        );
        if (hoursError) throw hoursError;
      }
    },
    onSuccess: () => {
      toast.success('Barbero creado');
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(error.message),
  });
  const toggle = async (barber: AdminBarber) => {
    const { error } = await supabase
      .from('barbers')
      .update({ is_active: !barber.is_active })
      .eq('id', barber.id)
      .eq('barberia_id', membership.barberia_id);
    if (error) toast.error(error.message);
    else void queryClient.invalidateQueries({ queryKey });
  };

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Equipo"
        title="Barberos"
        description="Perfiles operativos y presentación en el sitio público."
      />
      {canManage && (
        <form
          className="admin-card inline-create"
          onSubmit={(event) => {
            event.preventDefault();
            createBarber.mutate(new FormData(event.currentTarget));
            event.currentTarget.reset();
          }}
        >
          <input name="name" placeholder="Nombre" required minLength={2} />
          <input name="specialty" placeholder="Especialidad" />
          <input name="bio" placeholder="Descripción corta" />
          <button
            className="button button--primary"
            disabled={createBarber.isPending}
            type="submit"
          >
            Agregar
          </button>
        </form>
      )}
      <section className="profile-grid">
        {barbers.data?.map((barber) => (
          <article className="admin-card profile-card" key={barber.id}>
            <span className="profile-avatar">{barber.name[0]}</span>
            <div>
              <h2>{barber.name}</h2>
              <strong>{barber.specialty || 'Barbero'}</strong>
              <p>{barber.bio || 'Sin biografía.'}</p>
            </div>
            <span className={barber.is_active ? 'badge badge--active' : 'badge'}>
              {barber.is_active ? 'Activo' : 'Oculto'}
            </span>
            {canManage && (
              <button
                className="button button--small"
                type="button"
                onClick={() => void toggle(barber)}
              >
                {barber.is_active ? 'Desactivar' : 'Activar'}
              </button>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}

const weekdayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
type BusinessHour = {
  id: string;
  weekday: number;
  opens_at: string;
  closes_at: string;
  is_active: boolean;
};

export function HoursPage() {
  const { membership, canManage } = useAdminContext();
  const queryClient = useQueryClient();
  const queryKey = ['business-hours', membership.barberia_id];
  const hours = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('business_hours')
        .select('id,weekday,opens_at,closes_at,is_active')
        .eq('barberia_id', membership.barberia_id)
        .order('weekday');
      if (error) throw error;
      return data as BusinessHour[];
    },
  });
  const save = async (hour: BusinessHour, values: Partial<BusinessHour>) => {
    const { error } = await supabase
      .from('business_hours')
      .update(values)
      .eq('id', hour.id)
      .eq('barberia_id', membership.barberia_id);
    if (error) toast.error(error.message);
    else {
      toast.success('Horario actualizado');
      void queryClient.invalidateQueries({ queryKey });
    }
  };
  const initialize = async () => {
    const existing = new Set(hours.data?.map((hour) => hour.weekday));
    const rows = weekdayNames.flatMap((_name, weekday) =>
      existing.has(weekday)
        ? []
        : [{ barberia_id: membership.barberia_id, weekday, opens_at: '09:00', closes_at: '18:00' }],
    );
    if (!rows.length) return;
    const { error } = await supabase.from('business_hours').insert(rows);
    if (error) toast.error(error.message);
    else void queryClient.invalidateQueries({ queryKey });
  };

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Disponibilidad"
        title="Horarios"
        description="Jornada general que limita la agenda de todos los barberos."
      />
      {canManage && (hours.data?.length ?? 0) < 7 && (
        <button className="button button--primary" type="button" onClick={() => void initialize()}>
          Completar semana
        </button>
      )}
      <section className="admin-card hours-table">
        {hours.data?.map((hour) => (
          <div key={hour.id}>
            <strong>{weekdayNames[hour.weekday]}</strong>
            <input
              aria-label={`Apertura ${weekdayNames[hour.weekday]}`}
              defaultValue={hour.opens_at.slice(0, 5)}
              disabled={!canManage}
              type="time"
              onBlur={(event) => void save(hour, { opens_at: event.target.value })}
            />
            <span>hasta</span>
            <input
              aria-label={`Cierre ${weekdayNames[hour.weekday]}`}
              defaultValue={hour.closes_at.slice(0, 5)}
              disabled={!canManage}
              type="time"
              onBlur={(event) => void save(hour, { closes_at: event.target.value })}
            />
            {canManage && (
              <button
                className="button button--small"
                type="button"
                onClick={() => void save(hour, { is_active: !hour.is_active })}
              >
                {hour.is_active ? 'Abierto' : 'Cerrado'}
              </button>
            )}
          </div>
        ))}
      </section>
      <p className="admin-note">
        Los horarios individuales de cada barbero nunca pueden ampliar la jornada general; solo
        restringirla.
      </p>
    </main>
  );
}

export function AgendaPage() {
  const { membership, canManage } = useAdminContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedDate = searchParams.get('date');
  const date =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : localDateInput();
  const queryClient = useQueryClient();
  const queryKey = ['agenda', membership.barberia_id, date];
  const appointments = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_agenda_for_date', {
        p_barberia_id: membership.barberia_id,
        p_date: date,
      });
      if (error) throw error;
      return data as Appointment[];
    },
  });
  const transition = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Appointment['status'] }) => {
      const { error } = await supabase.rpc('transition_appointment', {
        p_appointment_id: id,
        p_target_status: status,
        p_reason: null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Cita actualizada');
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Operación"
        title="Agenda"
        description="Reservas visibles únicamente para tu barbería y el barbero asignado."
      />
      <label className="date-filter">
        Fecha{' '}
        <input
          type="date"
          value={date}
          onChange={(event) => setSearchParams({ date: event.target.value })}
        />
      </label>
      <section className="agenda-list">
        {appointments.data?.map((appointment) => (
          <article className="agenda-card" key={appointment.id}>
            <time>{formatTime(appointment.starts_at, membership.barberias.timezone)}</time>
            <div>
              <strong>{appointment.customer_name_snapshot}</strong>
              <span>
                {appointment.service_name_snapshot} · {appointment.barber_name_snapshot}
              </span>
              <small>{appointment.customer_phone_snapshot}</small>
            </div>
            <span className={`badge badge--${appointment.status}`}>{appointment.status}</span>
            <strong>
              {formatMoney(appointment.price_snapshot, membership.barberias.currency)}
            </strong>
            <div className="agenda-actions">
              {appointment.status === 'pending' && (
                <button
                  className="button button--small"
                  type="button"
                  onClick={() => transition.mutate({ id: appointment.id, status: 'confirmed' })}
                >
                  Confirmar
                </button>
              )}
              {appointment.status === 'confirmed' && (
                <button
                  className="button button--small"
                  type="button"
                  onClick={() => transition.mutate({ id: appointment.id, status: 'attended' })}
                >
                  Atendida
                </button>
              )}
              {['pending', 'confirmed'].includes(appointment.status) && (
                <button
                  className="button button--small button--danger"
                  type="button"
                  onClick={() => transition.mutate({ id: appointment.id, status: 'cancelled' })}
                >
                  Cancelar
                </button>
              )}
              {appointment.status === 'attended' && canManage && (
                <NavLink
                  className="button button--small button--primary"
                  to={`/admin/pos?appointment=${appointment.id}`}
                >
                  Cobrar
                </NavLink>
              )}
            </div>
          </article>
        ))}
        {!appointments.isLoading && appointments.data?.length === 0 && (
          <div className="admin-card admin-empty">
            <CalendarDays />
            <h2>Sin citas para esta fecha</h2>
            <p>La agenda se actualizará cuando llegue una reserva.</p>
          </div>
        )}
      </section>
    </main>
  );
}

type SettingsRow = {
  tagline: string | null;
  description: string | null;
  primary_color: string;
  accent_color: string;
  contact_phone: string | null;
  whatsapp_phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  department: string | null;
  is_published: boolean;
  template_id: string;
};

export function SettingsPage() {
  const { membership, canManage } = useAdminContext();
  const queryClient = useQueryClient();
  const queryKey = ['tenant-settings', membership.barberia_id];
  const settings = useQuery({
    queryKey,
    queryFn: async () => {
      const [{ data, error }, templates, domains] = await Promise.all([
        supabase
          .from('barberia_settings')
          .select('*')
          .eq('barberia_id', membership.barberia_id)
          .single(),
        supabase.from('templates').select('id,name,code').eq('is_active', true).order('name'),
        supabase
          .from('barberia_domains')
          .select('hostname,status,is_primary')
          .eq('barberia_id', membership.barberia_id)
          .order('is_primary', { ascending: false }),
      ]);
      if (error || templates.error || domains.error)
        throw error || templates.error || domains.error;
      return {
        settings: data as SettingsRow,
        templates: templates.data as Array<{ id: string; name: string; code: string }>,
        domains: domains.data as Array<{ hostname: string; status: string; is_primary: boolean }>,
      };
    },
  });
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const { error } = await supabase
        .from('barberia_settings')
        .update({
          tagline: String(form.get('tagline')).trim() || null,
          description: String(form.get('description')).trim() || null,
          primary_color: String(form.get('primary_color')),
          accent_color: String(form.get('accent_color')),
          contact_phone: String(form.get('contact_phone')).trim() || null,
          whatsapp_phone: String(form.get('whatsapp_phone')).trim() || null,
          email: String(form.get('email')).trim() || null,
          address: String(form.get('address')).trim() || null,
          city: String(form.get('city')).trim() || null,
          department: String(form.get('department')).trim() || null,
          template_id: String(form.get('template_id')),
          is_published: form.get('is_published') === 'on',
        })
        .eq('barberia_id', membership.barberia_id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Configuración guardada');
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(error.message),
  });
  const data = settings.data;

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Marca y publicación"
        title="Configuración"
        description="Identidad, contacto, template y dominios de esta barbería."
      />
      {data && (
        <form
          className="admin-card settings-form"
          key={JSON.stringify(data.settings)}
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(new FormData(event.currentTarget));
          }}
        >
          <label className="wide">
            Frase principal
            <input
              name="tagline"
              defaultValue={data.settings.tagline ?? ''}
              disabled={!canManage}
            />
          </label>
          <label className="wide">
            Descripción
            <textarea
              name="description"
              rows={4}
              defaultValue={data.settings.description ?? ''}
              disabled={!canManage}
            />
          </label>
          <label>
            Color principal
            <input
              name="primary_color"
              type="color"
              defaultValue={data.settings.primary_color}
              disabled={!canManage}
            />
          </label>
          <label>
            Color de acento
            <input
              name="accent_color"
              type="color"
              defaultValue={data.settings.accent_color}
              disabled={!canManage}
            />
          </label>
          <label>
            Template
            <select
              name="template_id"
              defaultValue={data.settings.template_id}
              disabled={!canManage}
            >
              {data.templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name} · {template.code}
                </option>
              ))}
            </select>
          </label>
          <label>
            Teléfono
            <input
              name="contact_phone"
              defaultValue={data.settings.contact_phone ?? ''}
              disabled={!canManage}
            />
          </label>
          <label>
            WhatsApp
            <input
              name="whatsapp_phone"
              defaultValue={data.settings.whatsapp_phone ?? ''}
              disabled={!canManage}
            />
          </label>
          <label>
            Correo
            <input
              name="email"
              type="email"
              defaultValue={data.settings.email ?? ''}
              disabled={!canManage}
            />
          </label>
          <label className="wide">
            Dirección
            <input
              name="address"
              defaultValue={data.settings.address ?? ''}
              disabled={!canManage}
            />
          </label>
          <label>
            Ciudad
            <input name="city" defaultValue={data.settings.city ?? ''} disabled={!canManage} />
          </label>
          <label>
            Departamento
            <input
              name="department"
              defaultValue={data.settings.department ?? ''}
              disabled={!canManage}
            />
          </label>
          <label className="check-field wide">
            <input
              name="is_published"
              type="checkbox"
              defaultChecked={data.settings.is_published}
              disabled={!canManage}
            />{' '}
            Sitio público visible
          </label>
          {canManage && (
            <button className="button button--primary" disabled={save.isPending} type="submit">
              Guardar cambios
            </button>
          )}
        </form>
      )}
      <section className="admin-card domain-list">
        <h2>Dominios</h2>
        {data?.domains.map((domain) => (
          <div key={domain.hostname}>
            <code>{domain.hostname}</code>
            <span className={`badge badge--${domain.status}`}>{domain.status}</span>
            {domain.is_primary && <small>Principal</small>}
          </div>
        ))}
      </section>
    </main>
  );
}
