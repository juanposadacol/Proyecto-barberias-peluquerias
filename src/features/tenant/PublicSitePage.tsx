import { useQuery } from '@tanstack/react-query';
import { Clock3, Instagram, MapPin, MessageCircle, Scissors } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BookingPanel } from '../booking/BookingPanel';
import { formatMoney } from '../../lib/format';
import { isSupabaseConfigured, tenantHostname } from '../../lib/supabase';
import { StatePanel } from '../../components/StatePanel';
import { resolveTenant } from './api';

const weekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function PublicSitePage() {
  const hostname = tenantHostname();
  const tenantQuery = useQuery({
    queryKey: ['public-tenant', hostname],
    queryFn: () => resolveTenant(hostname),
    enabled: isSupabaseConfigured,
  });

  if (!isSupabaseConfigured) {
    return (
      <StatePanel title="Conecta Supabase">
        <p>
          Define <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, o usa{' '}
          <code>npm run dev:local</code>.
        </p>
      </StatePanel>
    );
  }
  if (tenantQuery.isLoading)
    return <StatePanel title="Preparando la barbería…">Un momento.</StatePanel>;
  if (tenantQuery.isError) {
    return (
      <StatePanel title="No pudimos cargar la barbería" tone="error">
        <button className="button" type="button" onClick={() => void tenantQuery.refetch()}>
          Reintentar
        </button>
      </StatePanel>
    );
  }
  const tenant = tenantQuery.data;
  if (!tenant) {
    return (
      <StatePanel title="Barbería no publicada">
        <p>No existe un sitio activo para {hostname}.</p>
      </StatePanel>
    );
  }

  return (
    <div
      className={`public-site template-${tenant.template.code}`}
      style={
        {
          '--tenant-primary': tenant.branding.primary_color,
          '--tenant-accent': tenant.branding.accent_color,
        } as React.CSSProperties
      }
    >
      <header className="public-header">
        <a className="tenant-logo" href="#inicio" aria-label={tenant.name}>
          {tenant.branding.logo_url ? (
            <img src={tenant.branding.logo_url} alt={tenant.name} />
          ) : (
            <span>{tenant.name.slice(0, 2).toUpperCase()}</span>
          )}
          <strong>{tenant.name}</strong>
        </a>
        <nav aria-label="Principal">
          <a href="#servicios">Servicios</a>
          <a href="#equipo">Equipo</a>
          <a className="button button--primary" href="#reservar">
            Reservar
          </a>
        </nav>
      </header>

      <main>
        <section className="hero" id="inicio">
          <div className="hero__content">
            <p className="eyebrow">Barbería · {tenant.contact.city || 'Colombia'}</p>
            <h1>{tenant.branding.tagline || tenant.name}</h1>
            <p>{tenant.branding.description}</p>
            <div className="hero__actions">
              <a className="button button--primary" href="#reservar">
                Agenda tu cita
              </a>
              {tenant.contact.whatsapp && (
                <a
                  className="button button--ghost"
                  href={`https://wa.me/${tenant.contact.whatsapp.replace(/\D/g, '')}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  <MessageCircle size={18} /> WhatsApp
                </a>
              )}
            </div>
          </div>
          <div className="hero__visual" aria-hidden="true">
            {tenant.branding.hero_image_url ? (
              <img src={tenant.branding.hero_image_url} alt="" />
            ) : (
              <Scissors size={88} />
            )}
          </div>
        </section>

        <section className="public-section" id="servicios">
          <div className="section-heading">
            <p className="eyebrow">Lo que hacemos</p>
            <h2>Servicios hechos a tu medida</h2>
          </div>
          <div className="service-grid">
            {tenant.services.map((service, index) => (
              <article className="service-card" key={service.id}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <h3>{service.name}</h3>
                <p>{service.description}</p>
                <div>
                  <strong>{formatMoney(service.price, tenant.currency)}</strong>
                  <small>{service.duration_minutes} min</small>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="public-section public-section--tint" id="equipo">
          <div className="section-heading">
            <p className="eyebrow">Nuestro equipo</p>
            <h2>Elige las manos indicadas</h2>
          </div>
          <div className="barber-grid">
            {tenant.barbers.map((barber) => (
              <article className="barber-card" key={barber.id}>
                <div className="barber-card__photo">
                  {barber.photo_url ? (
                    <img src={barber.photo_url} alt={barber.name} />
                  ) : (
                    barber.name[0]
                  )}
                </div>
                <h3>{barber.name}</h3>
                <strong>{barber.specialty}</strong>
                <p>{barber.bio}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="public-section booking-section" id="reservar">
          <div className="section-heading">
            <p className="eyebrow">Agenda en línea</p>
            <h2>Tu próximo corte empieza aquí</h2>
            <p>Disponibilidad real, sin llamadas y sin filas.</p>
          </div>
          <BookingPanel hostname={hostname} tenant={tenant} />
        </section>

        <section className="contact-strip">
          <div>
            <MapPin />
            <span>
              <strong>Visítanos</strong>
              {tenant.contact.address || 'Consulta nuestra ubicación'}
            </span>
          </div>
          <div>
            <Clock3 />
            <span>
              <strong>Horario</strong>
              {tenant.hours.at(0)
                ? `${weekdays[tenant.hours.at(0)!.weekday]} ${tenant.hours.at(0)!.opens_at.slice(0, 5)}–${tenant.hours.at(0)!.closes_at.slice(0, 5)}`
                : 'Consulta disponibilidad en la agenda'}
            </span>
          </div>
          {tenant.contact.instagram_url && (
            <a href={tenant.contact.instagram_url} rel="noreferrer" target="_blank">
              <Instagram />
              <span>
                <strong>Síguenos</strong>
                Instagram
              </span>
            </a>
          )}
        </section>
      </main>

      <footer className="public-footer">
        <span>
          © {new Date().getFullYear()} {tenant.name}
        </span>
        <Link to="/admin/login">Administrar</Link>
      </footer>
    </div>
  );
}
