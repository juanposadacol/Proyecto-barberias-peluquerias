import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookingPanel } from '../../booking/BookingPanel';
import { formatMoney } from '../../../lib/format';
import { BOOKING_ANCHOR } from '../siteModel';
import type { TemplateProps } from './types';
import './modern.css';

/**
 * Modern: minimalismo y espacio en blanco. Jerarquía por tamaño y línea fina,
 * navegación reducida y barra de reserva fija en móvil.
 */
export function ModernTemplate({ model, tenant, hostname }: TemplateProps) {
  const [preselectedBarberId, setPreselectedBarberId] = useState<string | null>(null);

  return (
    <div className="modern-site">
      <a className="modern-skip" href={`#${BOOKING_ANCHOR}`}>
        Ir a reservar
      </a>

      <header className="modern-header">
        <a className="modern-brand" href="#inicio">
          {model.logoUrl && <img src={model.logoUrl} alt="" width={32} height={32} />}
          <span>{model.name}</span>
        </a>
        <nav aria-label="Secciones del sitio">
          {model.navigation.map((item) => (
            <a key={item.key} href={item.url}>
              {item.label}
            </a>
          ))}
        </nav>
        <a className="modern-cta" href={`#${BOOKING_ANCHOR}`}>
          {model.hero.ctaLabel}
        </a>
      </header>

      <main id="inicio">
        <section className="modern-hero">
          <div className="modern-hero__body">
            <p className="modern-eyebrow">{model.hero.eyebrow}</p>
            <h1>{model.hero.title}</h1>
            {model.hero.subtitle && <p className="modern-hero__text">{model.hero.subtitle}</p>}
            <a className="modern-link" href={`#${BOOKING_ANCHOR}`}>
              {model.hero.ctaLabel} <ArrowRight size={17} aria-hidden="true" />
            </a>
            <dl className="modern-facts">
              <div>
                <dt>Servicios</dt>
                <dd>{model.services.items.length}</dd>
              </div>
              <div>
                <dt>Barberos</dt>
                <dd>{model.team.items.length}</dd>
              </div>
              {model.locationLabel && (
                <div>
                  <dt>Ubicación</dt>
                  <dd>{model.locationLabel}</dd>
                </div>
              )}
            </dl>
          </div>
          <div className="modern-hero__media">
            {model.hero.imageUrl ? (
              <img
                src={model.hero.imageUrl}
                alt={model.hero.imageAlt}
                fetchPriority="high"
                decoding="async"
              />
            ) : (
              <div className="modern-hero__placeholder" aria-hidden="true" />
            )}
          </div>
        </section>

        <section className="modern-section" id={model.services.section.id}>
          <div className="modern-section__head">
            <p className="modern-eyebrow">{model.services.section.eyebrow}</p>
            <h2>{model.services.section.title}</h2>
            {model.services.section.subtitle && <p>{model.services.section.subtitle}</p>}
          </div>
          {model.services.items.length ? (
            <ul className="modern-services">
              {model.services.items.map((service) => (
                <li key={service.id}>
                  <div>
                    <h3>{service.name}</h3>
                    {service.description && <p>{service.description}</p>}
                  </div>
                  <span className="modern-services__duration">{service.duration_minutes} min</span>
                  <span className="modern-services__price">
                    {formatMoney(service.price, model.currency)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="modern-empty">La carta de servicios se publicará muy pronto.</p>
          )}
        </section>

        {model.about && (
          <section className="modern-section modern-about">
            <h2>{model.about.title}</h2>
            <p>{model.about.body}</p>
          </section>
        )}

        {model.team.items.length > 0 && (
          <section className="modern-section" id={model.team.section.id}>
            <div className="modern-section__head">
              <p className="modern-eyebrow">{model.team.section.eyebrow}</p>
              <h2>{model.team.section.title}</h2>
              {model.team.section.subtitle && <p>{model.team.section.subtitle}</p>}
            </div>
            <ul className="modern-team">
              {model.team.items.map((barber) => (
                <li key={barber.id}>
                  <div className="modern-team__photo">
                    {barber.photo_url ? (
                      <img src={barber.photo_url} alt={barber.name} loading="lazy" />
                    ) : (
                      <span aria-hidden="true">{barber.name.slice(0, 1)}</span>
                    )}
                  </div>
                  <h3>{barber.name}</h3>
                  {barber.specialty && <p className="modern-team__role">{barber.specialty}</p>}
                  {barber.bio && <p className="modern-team__bio">{barber.bio}</p>}
                  <a
                    className="modern-link modern-link--small"
                    href={`#${BOOKING_ANCHOR}`}
                    onClick={() => setPreselectedBarberId(barber.id)}
                  >
                    Reservar con {barber.name.split(' ')[0]}
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {model.gallery.length > 0 && (
          <section className="modern-section" id="galeria">
            <div className="modern-section__head">
              <p className="modern-eyebrow">Nuestro trabajo</p>
              <h2>Galería</h2>
            </div>
            <ul className="modern-gallery">
              {model.gallery.map((item) => (
                <li key={item.url}>
                  <img src={item.url} alt={item.alt} loading="lazy" decoding="async" />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="modern-section" id={BOOKING_ANCHOR}>
          <div className="modern-section__head">
            <p className="modern-eyebrow">{model.booking.section.eyebrow}</p>
            <h2>{model.booking.section.title}</h2>
            {model.booking.section.subtitle && <p>{model.booking.section.subtitle}</p>}
          </div>
          <div className="modern-booking">
            <BookingPanel
              key={preselectedBarberId ?? 'sin-barbero'}
              tenant={tenant}
              hostname={hostname}
              preselectedBarberId={preselectedBarberId}
            />
          </div>
        </section>

        <section className="modern-section modern-contact" id="contacto">
          <div className="modern-section__head">
            <p className="modern-eyebrow">Visítanos</p>
            <h2>Horario y contacto</h2>
          </div>
          <div className="modern-contact__grid">
            <dl className="modern-hours">
              {model.hours.map((group) => (
                <div key={group.label}>
                  <dt>{group.label}</dt>
                  <dd>{group.range ?? 'Cerrado'}</dd>
                </div>
              ))}
            </dl>
            <ul className="modern-contact__list">
              {model.contact.address && (
                <li>
                  <span>Dirección</span>
                  {model.contact.mapUrl ? (
                    <a href={model.contact.mapUrl} rel="noreferrer noopener" target="_blank">
                      {model.contact.address}
                    </a>
                  ) : (
                    <p>{model.contact.address}</p>
                  )}
                </li>
              )}
              {model.contact.phone && (
                <li>
                  <span>Teléfono</span>
                  <a href={`tel:${model.contact.phone.replace(/\s/g, '')}`}>
                    {model.contact.phone}
                  </a>
                </li>
              )}
              {model.contact.whatsappUrl && (
                <li>
                  <span>WhatsApp</span>
                  <a href={model.contact.whatsappUrl} rel="noreferrer noopener" target="_blank">
                    Escribir ahora
                  </a>
                </li>
              )}
              {model.contact.email && (
                <li>
                  <span>Correo</span>
                  <a href={`mailto:${model.contact.email}`}>{model.contact.email}</a>
                </li>
              )}
              {model.social.length > 0 && (
                <li>
                  <span>Redes</span>
                  <p className="modern-social">
                    {model.social.map((link) => (
                      <a key={link.key} href={link.url} rel="noreferrer noopener" target="_blank">
                        {link.label}
                      </a>
                    ))}
                  </p>
                </li>
              )}
            </ul>
          </div>
        </section>
      </main>

      <footer className="modern-footer">
        <span>
          © {new Date().getFullYear()} {model.name}
        </span>
        <Link to="/admin/login">Administrar</Link>
      </footer>

      <div className="modern-sticky-cta">
        <span>{model.name}</span>
        <a href={`#${BOOKING_ANCHOR}`}>{model.hero.ctaLabel}</a>
      </div>
    </div>
  );
}
