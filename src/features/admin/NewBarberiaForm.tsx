import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import type { TemplateCode } from '../../types/domain';
import { TEMPLATE_CODES, TEMPLATE_LABELS } from '../tenant/templates/registry';
import { slugify, suggestHostname } from './onboarding';
import { provisionBarberia } from './settingsApi';

const SUGGESTED_BASE_DOMAIN = 'barberias.app';

/**
 * Alta de una barbería nueva. Sólo el administrador de la plataforma la ve; la
 * autorización real la impone `provision_barberia` en PostgreSQL.
 */
export function NewBarberiaForm({ onCreated }: { onCreated?: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');

  const create = useMutation({
    mutationFn: (form: FormData) =>
      provisionBarberia({
        name: String(form.get('name')).trim(),
        slug: slugify(String(form.get('slug'))),
        hostname: String(form.get('hostname')).trim().toLowerCase(),
        templateCode: String(form.get('template_code')) as TemplateCode,
        timezone: String(form.get('timezone')).trim(),
        currency: String(form.get('currency')).trim().toUpperCase(),
      }),
    onSuccess: (result) => {
      toast.success(`Barbería creada en ${result.hostname}`);
      setName('');
      setSlug('');
      void queryClient.invalidateQueries({ queryKey: ['admin-memberships'] });
      onCreated?.();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const suggestion = suggestHostname(slug || 'mi-barberia', SUGGESTED_BASE_DOMAIN);

  return (
    <form
      className="admin-form"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(new FormData(event.currentTarget));
      }}
    >
      <label className="admin-field">
        <span className="admin-field__label">Nombre comercial</span>
        <input
          name="name"
          required
          minLength={2}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setSlug(slugify(event.target.value));
          }}
        />
      </label>
      <label className="admin-field">
        <span className="admin-field__label">Identificador</span>
        <input
          name="slug"
          required
          pattern="[a-z0-9-]+"
          value={slug}
          onChange={(event) => setSlug(slugify(event.target.value))}
        />
      </label>
      <label className="admin-field admin-field--wide">
        <span className="admin-field__label">Host del sitio</span>
        <input name="hostname" required placeholder={suggestion} />
        <small className="admin-field__hint">Sugerencia: {suggestion}</small>
      </label>
      <label className="admin-field">
        <span className="admin-field__label">Diseño inicial</span>
        <select name="template_code" defaultValue="urban">
          {TEMPLATE_CODES.map((code) => (
            <option key={code} value={code}>
              {TEMPLATE_LABELS[code].name}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span className="admin-field__label">Zona horaria</span>
        <input name="timezone" defaultValue="America/Bogota" required />
      </label>
      <label className="admin-field">
        <span className="admin-field__label">Moneda</span>
        <input name="currency" defaultValue="COP" pattern="[A-Za-z]{3}" required />
      </label>
      <button className="button button--primary" disabled={create.isPending} type="submit">
        {create.isPending ? 'Creando…' : 'Crear barbería'}
      </button>
    </form>
  );
}
