import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmButton } from '../../components/ConfirmButton';
import { membershipRoleText } from '../../lib/labels';
import type { MembershipRole } from '../../types/domain';
import { useAdminContext } from './adminContext';
import { PageHeader } from './PageHeader';
import { grantAccess, listAccess, revokeAccess } from './settingsApi';

const ACCESS_ERRORS: Record<string, string> = {
  USER_NOT_REGISTERED:
    'Ese correo aún no tiene cuenta. Pídele que se registre en el panel y vuelve a intentarlo.',
  INVALID_EMAIL: 'Revisa el correo: no parece una dirección válida.',
  LAST_ADMIN_CANNOT_BE_REMOVED:
    'No puedes quitar al único administrador activo. Asigna otro antes de retirar este acceso.',
  BARBERIA_ADMIN_REQUIRED: 'Necesitas ser administrador de esta barbería para gestionar accesos.',
  MEMBERSHIP_NOT_FOUND: 'Ese acceso ya no existe.',
};

function describeError(error: Error): string {
  const match = Object.keys(ACCESS_ERRORS).find((code) => error.message.includes(code));
  return match ? ACCESS_ERRORS[match]! : error.message;
}

/**
 * Equipo y accesos. Antes de esta pantalla, dar entrada al dueño de una barbería
 * exigía insertar la membresía a mano en la base de datos.
 */
export function TeamPage() {
  const { membership, canManage } = useAdminContext();
  const barberiaId = membership.barberia_id;
  const queryClient = useQueryClient();
  const queryKey = ['barberia-access', barberiaId];

  const accessQuery = useQuery({ queryKey, queryFn: () => listAccess(barberiaId) });

  const grant = useMutation({
    mutationFn: (form: FormData) =>
      grantAccess({
        barberiaId,
        email: String(form.get('email')).trim(),
        role: String(form.get('role')) as MembershipRole,
      }),
    onSuccess: (result) => {
      toast.success(result.reactivated ? 'Acceso reactivado' : 'Acceso concedido');
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error: Error) => toast.error(describeError(error)),
  });

  const revoke = useMutation({
    mutationFn: (membershipId: string) => revokeAccess(barberiaId, membershipId),
    onSuccess: () => {
      toast.success('Acceso retirado');
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error: Error) => toast.error(describeError(error)),
  });

  const members = accessQuery.data ?? [];
  const active = members.filter((item) => item.is_active);

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Accesos"
        title="Equipo"
        description="Quién puede entrar al panel de esta barbería y con qué permisos."
      />

      {canManage && (
        <form
          className="admin-card admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            grant.mutate(new FormData(event.currentTarget));
            event.currentTarget.reset();
          }}
        >
          <h2 className="admin-form__title">Dar acceso a alguien del equipo</h2>
          <p className="admin-note admin-field--wide">
            La persona debe registrarse primero con su propio correo y contraseña. Aquí sólo le
            concedes acceso a esta barbería; nunca manejas su contraseña.
          </p>
          <label className="admin-field">
            <span className="admin-field__label">Correo de la cuenta</span>
            <input name="email" type="email" required placeholder="persona@correo.com" />
          </label>
          <label className="admin-field">
            <span className="admin-field__label">Permiso</span>
            <select name="role" defaultValue="barber">
              <option value="barber">Barbero · sólo su agenda</option>
              <option value="admin_barberia">Administrador · todo el panel</option>
            </select>
          </label>
          <button className="button button--primary" disabled={grant.isPending} type="submit">
            <UserPlus size={16} aria-hidden="true" />
            {grant.isPending ? ' Concediendo…' : ' Dar acceso'}
          </button>
        </form>
      )}

      {accessQuery.isLoading && <div className="admin-card admin-skeleton" aria-hidden="true" />}

      {accessQuery.isError && (
        <div className="admin-card admin-empty">
          <h2>No pudimos cargar el equipo</h2>
          <p>Revisa tu conexión e inténtalo de nuevo.</p>
          <button
            className="button button--primary"
            type="button"
            onClick={() => void accessQuery.refetch()}
          >
            Reintentar
          </button>
        </div>
      )}

      {accessQuery.isSuccess && members.length === 0 && (
        <div className="admin-card admin-empty">
          <ShieldCheck aria-hidden="true" />
          <h2>Sin accesos registrados</h2>
          <p>Concede acceso al dueño o a tus barberos para que puedan entrar al panel.</p>
        </div>
      )}

      {members.length > 0 && (
        <section className="admin-list">
          {members.map((item) => (
            <article className="admin-row" key={item.membership_id}>
              <span className={item.is_active ? 'status-dot status-dot--active' : 'status-dot'} />
              <div>
                <strong>{item.full_name}</strong>
                <small>{item.email}</small>
              </div>
              <span className="badge">{membershipRoleText(item.role)}</span>
              <span>{item.is_active ? 'Activo' : 'Retirado'}</span>
              {canManage && item.is_active && (
                <ConfirmButton
                  onConfirm={() => revoke.mutate(item.membership_id)}
                  disabled={revoke.isPending}
                  confirmLabel={`¿Retirar el acceso de ${item.full_name}?`}
                >
                  Retirar acceso
                </ConfirmButton>
              )}
            </article>
          ))}
        </section>
      )}

      <p className="admin-note">
        Se conservan los accesos retirados para que el histórico de citas y ventas siga atribuido
        correctamente. {active.length} persona{active.length === 1 ? '' : 's'} con acceso activo.
      </p>
    </main>
  );
}
