import { Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookingPanel } from '../../booking/BookingPanel';
import { formatMoney } from '../../../lib/format';
import { BOOKING_ANCHOR } from '../siteModel';
import type { TemplateProps } from './types';
import './classic.css';

/**
 * Classic: barbería tradicional. Composición centrada y simétrica, tipografía
 * serif, carta de precios con línea de puntos y retratos en medallón.
 */
export function ClassicTemplate({ model, tenant, hostname }: TemplateProps) {
  const [preselectedBarberId, setPreselectedBarberId] = useState<string | null>(null);
  const establishedLine = [model.locationLabel, 'Barbería'].filter(Boolean).join(' · ');

  return (
    <div className="classic-site">
      <a className="classic-skip" href={`#${BOOKING_ANCHOR}`}>
        Ir a reservar
      </a>

      <div className="classic-ribbon">
        <span>{establishedLine}</span>
        {model.contact.phone && <span>{model.contact.phone}</span>}
      </div>

      <header className="classic-header">
        <a className="classic-brand" href="#inicio">
          {model.logoUrl ? (
            <img src={model.logoUrl} alt="" width={72} height={72} />
          ) : (
            <span className="classic-monogram" aria-hidden="true">
              {model.initials}
            </span>
          )}
          <strong>{model.name}</strong>
          {model.tagline && <em>{model.tagline}</em>}
        </a>
        <nav aria-label="Secciones del sitio">
          {model.navigation.map((item) => (
            <a key={item.key} href={item.url}>
              {item.label}
            </a>
          ))}
          <a className="classic-nav-cta" href={`#${BOOKING_ANCHOR}`}>
            {model.hero.ctaLabel}
          </a>
        </nav>
      </header>

      <main id="inicio">
        <section className="classic-hero">
          <p className="classic-eyebrow">{model.hero.eyebrow}</p>
          <h1>{model.hero.title}</h1>
          <div className="classic-ornament" aria-hidden="true">
            <span />
            <svg viewBox="0 0 24 24" width="22" height="22" focusable="false">
              <path
                d="M12 2l2.2 6.4L21 10.6l-5.4 4 1.8 6.6-5.4-3.8-5.4 3.8 1.8-6.6-5.4-4 6.8-2.2z"
                fill="currentColor"
              />
            </svg>
            <span />
          </div>
          {model.hero.subtitle && <p className="classic-hero__text">{model.hero.subtitle}</p>}
          <a className="classic-button" href={`#${BOOKING_ANCHOR}`}>
            {model.hero.ctaLabel}
          </a>
          <figure className="classic-frame">
            {model.hero.imageUrl ? (
              <img
                src={model.hero.imageUrl}
                alt={model.hero.imageAlt}
                fetchPriority="high"
                decoding="async"
              />
            ) : (
              <div className="classic-frame__fallback" aria-hidden="true">
                <span>{model.initials}</span>
              </div>
            )}
          </figure>
        </section>

        {model.about && (
          <section className="classic-about">
            <h2>{model.about.title}</h2>
            <p>{model.about.body}</p>
          </section>
        )}

        <section className="classic-section" id={model.services.section.id}>
          <div className="classic-section__head">
            <p className="classic-eyebrow">{model.services.section.eyebrow}</p>
            <h2>{model.services.section.title}</h2>
            {model.services.section.subtitle && <p>{model.services.section.subtitle}</p>}
          </div>
          {model.services.items.length ? (
            <ul className="classic-menu">
              {model.services.items.map((service) => (
                <li key={service.id}>
                  <div className="classic-menu__line">
                    <h3>{service.name}</h3>
                    <span className="classic-menu__leader" aria-hidden="true" />
                    <strong>{formatMoney(service.price, model.currency)}</strong>
                  </div>
                  <p className="classic-menu__meta">
                    {service.duration_minutes} minutos
                    {service.description ? ` · ${service.description}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="classic-empty">La carta de servicios se publicará muy pronto.</p>
          )}
        </section>

        {model.team.items.length > 0 && (
          <section className="classic-section classic-section--tint" id={model.team.section.id}>
            <div className="classic-section__head">
              <p className="classic-eyebrow">{model.team.section.eyebrow}</p>
              <h2>{model.team.section.title}</h2>
              {model.team.section.subtitle && <p>{model.team.section.subtitle}</p>}
            </div>
            <ul className="classic-team">
              {model.team.items.map((barber) => (
                <li key={barber.id}>
                  <div className="classic-medallion">
                    {barber.photo_url ? (
                      <img src={barber.photo_url} alt={barber.name} loading="lazy" />
                    ) : (
                      <span aria-hidden="true">{barber.name.slice(0, 1)}</span>
                    )}
                  </div>
                  <h3>{barber.name}</h3>
                  {barber.specialty && <p className="classic-team__role">{barber.specialty}</p>}
                  {barber.bio && <p className="classic-team__bio">{barber.bio}</p>}
                  <a
                    className="classic-team__cta"
                    href={`#${BOOKING_ANCHOR}`}
                    onClick={() => setPreselectedBarberId(barber.id)}
                  >
                    Reservar con {barber.name.split(' ')[0]}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {model.gallery.length > 0 && (
          <section className="classic-section" id="galeria">
            <div className="classic-section__head">
              <p className="classic-eyebrow">Nuestro trabajo</p>
              <h2>Galería</h2>
            </div>
            <ul className="classic-gallery">
              {model.gallery.map((item) => (
                <li key={item.url}>
                  <img src={item.url} alt={item.alt} loading="lazy" decoding="async" />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="classic-section classic-booking" id={BOOKING_ANCHOR}>
          <div className="classic-section__head">
            <p className="classic-eyebrow">{model.booking.section.eyebrow}</p>
            <h2>{model.booking.section.title}</h2>
            {model.booking.section.subtitle && <p>{model.booking.section.subtitle}</p>}
          </div>
          <div className="classic-booking__frame">
            <BookingPanel
              key={preselectedBarberId ?? 'sin-barbero'}
              tenant={tenant}
              hostname={hostname}
              preselectedBarberId={preselectedBarberId}
            />
          </div>
        </section>

        <section className="classic-section classic-section--tint" id="contacto">
          <div className="classic-section__head">
            <p className="classic-eyebrow">Visítanos</p>
            <h2>Horario y contacto</h2>
          </div>
          <div className="classic-contact">
            <table className="classic-hours">
              <caption className="classic-visually-hidden">Horario de atención semanal</caption>
              <tbody>
                {model.hours.map((group) => (
                  <tr key={group.label}>
                    <th scope="row">{group.label}</th>
                    <td>{group.range ?? 'Cerrado'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="classic-contact__list">
              {model.contact.address && (
                <li>
                  <MapPin size={17} aria-hidden="true" />
                  {model.contact.mapUrl ? (
                    <a href={model.contact.mapUrl} rel="noreferrer noopener" target="_blank">
                      {model.contact.address}
                    </a>
                  ) : (
                    <span>{model.contact.address}</span>
                  )}
                </li>
              )}
              {model.contact.phone && (
                <li>
                  <Phone size={17} aria-hidden="true" />
                  <a href={`tel:${model.contact.phone.replace(/\s/g, '')}`}>
                    {model.contact.phone}
                  </a>
                </li>
              )}
              {model.contact.email && (
                <li>
                  <Mail size={17} aria-hidden="true" />
                  <a href={`mailto:${model.contact.email}`}>{model.contact.email}</a>
                </li>
              )}
              {model.social.map((link) => (
                <li key={link.key}>
                  <Instagram size={17} aria-hidden="true" />
                  <a href={link.url} rel="noreferrer noopener" target="_blank">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="classic-footer">
        <div className="classic-ornament" aria-hidden="true">
          <span />
          <svg viewBox="0 0 24 24" width="18" height="18" focusable="false">
            <path
              d="M12 2l2.2 6.4L21 10.6l-5.4 4 1.8 6.6-5.4-3.8-5.4 3.8 1.8-6.6-5.4-4 6.8-2.2z"
              fill="currentColor"
            />
          </svg>
          <span />
        </div>
        <p>
          © {new Date().getFullYear()} {model.name}
        </p>
        <Link to="/admin/login">Administrar</Link>
      </footer>
    </div>
  );
}
