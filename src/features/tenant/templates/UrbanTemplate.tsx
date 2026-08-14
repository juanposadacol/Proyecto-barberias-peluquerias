import { ArrowUpRight, Clock3, MapPin, MessageCircle, Phone, Scissors } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookingPanel } from '../../booking/BookingPanel';
import { formatMoney } from '../../../lib/format';
import { BOOKING_ANCHOR } from '../siteModel';
import type { TemplateProps } from './types';
import './urban.css';

/**
 * Urban: barbería de barrio contemporánea. Fondo oscuro, portada a pantalla
 * completa, listado de servicios como marquesina de precios y equipo en
 * carrusel horizontal con scroll-snap para móvil.
 */
export function UrbanTemplate({ model, tenant, hostname }: TemplateProps) {
  const [preselectedBarberId, setPreselectedBarberId] = useState<string | null>(null);

  return (
    <div className="urban-site">
      <a className="urban-skip" href={`#${BOOKING_ANCHOR}`}>
        Ir a reservar
      </a>

      <header className="urban-header">
        <a className="urban-brand" href="#inicio">
          {model.logoUrl ? (
            <img src={model.logoUrl} alt="" width={44} height={44} />
          ) : (
            <span aria-hidden="true">{model.initials}</span>
          )}
          <strong>{model.name}</strong>
        </a>
        <nav aria-label="Secciones del sitio">
          {model.navigation.map((item) => (
            <a key={item.key} href={item.url}>
              {item.label}
            </a>
          ))}
        </nav>
        <a className="urban-cta" href={`#${BOOKING_ANCHOR}`}>
          {model.hero.ctaLabel} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </header>

      <main id="inicio">
        <section className="urban-hero">
          <div className="urban-hero__media" aria-hidden={model.hero.imageUrl ? undefined : 'true'}>
            {model.hero.imageUrl ? (
              <img
                src={model.hero.imageUrl}
                alt={model.hero.imageAlt}
                fetchPriority="high"
                decoding="async"
              />
            ) : (
              <div className="urban-hero__fallback">
                <Scissors size={120} strokeWidth={1} />
              </div>
            )}
          </div>
          <div className="urban-hero__body">
            <p className="urban-eyebrow">{model.hero.eyebrow}</p>
            <h1>{model.hero.title}</h1>
            {model.hero.subtitle && <p className="urban-hero__text">{model.hero.subtitle}</p>}
            <div className="urban-hero__actions">
              <a className="urban-button urban-button--solid" href={`#${BOOKING_ANCHOR}`}>
                {model.hero.ctaLabel}
              </a>
              {model.contact.whatsappUrl && (
                <a
                  className="urban-button urban-button--ghost"
                  href={model.contact.whatsappUrl}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  <MessageCircle size={18} aria-hidden="true" /> WhatsApp
                </a>
              )}
            </div>
          </div>
        </section>

        {model.services.items.length > 0 && (
          <div className="urban-ticker" aria-hidden="true">
            <div className="urban-ticker__track">
              {[0, 1].map((copy) => (
                <span key={copy}>
                  {model.services.items.map((service) => (
                    <span key={service.id}>
                      {service.name} — {formatMoney(service.price, model.currency)}
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>
        )}

        <section className="urban-section" id={model.services.section.id}>
          <div className="urban-section__head">
            <p className="urban-eyebrow">{model.services.section.eyebrow}</p>
            <h2>{model.services.section.title}</h2>
            {model.services.section.subtitle && <p>{model.services.section.subtitle}</p>}
          </div>
          {model.services.items.length ? (
            <ul className="urban-services">
              {model.services.items.map((service, index) => (
                <li key={service.id}>
                  <span className="urban-services__index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="urban-services__body">
                    <h3>{service.name}</h3>
                    {service.description && <p>{service.description}</p>}
                  </div>
                  <span className="urban-services__meta">
                    <Clock3 size={15} aria-hidden="true" /> {service.duration_minutes} min
                  </span>
                  <strong className="urban-services__price">
                    {formatMoney(service.price, model.currency)}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="urban-empty">La carta de servicios se publicará muy pronto.</p>
          )}
        </section>

        {model.team.items.length > 0 && (
          <section className="urban-section urban-section--team" id={model.team.section.id}>
            <div className="urban-section__head">
              <p className="urban-eyebrow">{model.team.section.eyebrow}</p>
              <h2>{model.team.section.title}</h2>
              {model.team.section.subtitle && <p>{model.team.section.subtitle}</p>}
            </div>
            <ul className="urban-team">
              {model.team.items.map((barber) => (
                <li key={barber.id}>
                  <div className="urban-team__photo">
                    {barber.photo_url ? (
                      <img src={barber.photo_url} alt={barber.name} loading="lazy" />
                    ) : (
                      <span aria-hidden="true">{barber.name.slice(0, 1)}</span>
                    )}
                  </div>
                  <div className="urban-team__body">
                    <h3>{barber.name}</h3>
                    {barber.specialty && (
                      <p className="urban-team__specialty">{barber.specialty}</p>
                    )}
                    {barber.bio && <p className="urban-team__bio">{barber.bio}</p>}
                    <a
                      className="urban-team__cta"
                      href={`#${BOOKING_ANCHOR}`}
                      onClick={() => setPreselectedBarberId(barber.id)}
                    >
                      Reservar con {barber.name.split(' ')[0]}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {model.gallery.length > 0 && (
          <section className="urban-gallery" id="galeria" aria-label="Galería de trabajos">
            {model.gallery.map((item) => (
              <figure key={item.url}>
                <img src={item.url} alt={item.alt} loading="lazy" decoding="async" />
              </figure>
            ))}
          </section>
        )}

        <section className="urban-section urban-booking" id={BOOKING_ANCHOR}>
          <div className="urban-section__head">
            <p className="urban-eyebrow">{model.booking.section.eyebrow}</p>
            <h2>{model.booking.section.title}</h2>
            {model.booking.section.subtitle && <p>{model.booking.section.subtitle}</p>}
          </div>
          <div className="urban-booking__panel">
            <BookingPanel
              key={preselectedBarberId ?? 'sin-barbero'}
              tenant={tenant}
              hostname={hostname}
              preselectedBarberId={preselectedBarberId}
            />
          </div>
        </section>

        <section className="urban-contact" id="contacto">
          <div>
            <h2>{model.about?.title ?? `Visítanos`}</h2>
            {model.about && <p className="urban-contact__about">{model.about.body}</p>}
            <ul className="urban-contact__list">
              {model.contact.address && (
                <li>
                  <MapPin size={18} aria-hidden="true" />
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
                  <Phone size={18} aria-hidden="true" />
                  <a href={`tel:${model.contact.phone.replace(/\s/g, '')}`}>
                    {model.contact.phone}
                  </a>
                </li>
              )}
              {model.contact.whatsappUrl && (
                <li>
                  <MessageCircle size={18} aria-hidden="true" />
                  <a href={model.contact.whatsappUrl} rel="noreferrer noopener" target="_blank">
                    Escribir por WhatsApp
                  </a>
                </li>
              )}
            </ul>
            {model.social.length > 0 && (
              <ul className="urban-social">
                {model.social.map((link) => (
                  <li key={link.key}>
                    <a href={link.url} rel="noreferrer noopener" target="_blank">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="urban-hours">
            <h3>Horario</h3>
            <dl>
              {model.hours.map((group) => (
                <div key={group.label}>
                  <dt>{group.label}</dt>
                  <dd>{group.range ?? 'Cerrado'}</dd>
                </div>
              ))}
            </dl>
            {!model.hours.some((group) => group.range) && (
              <p className="urban-empty">Consulta la disponibilidad directamente en la agenda.</p>
            )}
          </div>
        </section>
      </main>

      <footer className="urban-footer">
        <span>
          © {new Date().getFullYear()} {model.name}
        </span>
        <Link to="/admin/login">Administrar</Link>
      </footer>
    </div>
  );
}
