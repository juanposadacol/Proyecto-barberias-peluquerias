import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, Rocket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAdminContext } from './adminContext';
import { NewBarberiaForm } from './NewBarberiaForm';
import { PageHeader } from './PageHeader';
import { nextStep, onboardingProgress, publicationSummary } from './onboarding';
import { loadOnboardingState, setPublication } from './settingsApi';

/**
 * Puesta en marcha de una barbería sin tocar código: lista de pasos verificada
 * en la base de datos, y alta de nuevas barberías para el administrador de la
 * plataforma.
 */
export function OnboardingPage() {
  const { membership, canManage, isPlatformAdmin } = useAdminContext();
  const barberiaId = membership.barberia_id;
  const queryClient = useQueryClient();
  const queryKey = ['tenant-onboarding', barberiaId];

  const onboardingQuery = useQuery({
    queryKey,
    queryFn: () => loadOnboardingState(barberiaId),
  });

  const publish = useMutation({
    mutationFn: () => setPublication(barberiaId, true),
    onSuccess: () => {
      toast.success('Barbería publicada');
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['tenant-settings', barberiaId] });
    },
    onError: (error: Error) =>
      toast.error(
        error.message.includes('ONBOARDING_INCOMPLETE')
          ? 'Aún faltan pasos obligatorios para publicar.'
          : error.message,
      ),
  });

  const state = onboardingQuery.data;
  const progress = state ? onboardingProgress(state) : 0;
  const next = state ? nextStep(state) : null;

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Puesta en marcha"
        title="Configurar la barbería"
        description="Completa estos pasos y publica el sitio. Todo se hace desde aquí, sin tocar el código."
      />

      {onboardingQuery.isLoading && (
        <div className="admin-card admin-skeleton" aria-hidden="true" />
      )}

      {state && (
        <section className="admin-card onboarding-summary">
          <div className="onboarding-progress">
            <div
              className="onboarding-progress__bar"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progreso de configuración"
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <strong>{progress}%</strong>
          </div>
          <p className="admin-note">{publicationSummary(state)}</p>
          {next && (
            <Link className="button button--primary" to={next.route}>
              Continuar con: {next.label} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
          {canManage && state.ready_to_publish && !state.is_published && (
            <button
              className="button button--primary"
              type="button"
              disabled={publish.isPending}
              onClick={() => publish.mutate()}
            >
              <Rocket size={16} aria-hidden="true" /> Publicar barbería
            </button>
          )}
        </section>
      )}

      {state && (
        <ol className="onboarding-steps">
          {state.steps.map((step, index) => (
            <li key={step.key} className={step.done ? 'onboarding-step--done' : undefined}>
              <span className="onboarding-step__index" aria-hidden="true">
                {step.done ? <Check size={16} /> : index + 1}
              </span>
              <div>
                <strong>{step.label}</strong>
                <small>
                  {step.done
                    ? 'Listo'
                    : step.required
                      ? 'Pendiente · obligatorio'
                      : 'Pendiente · opcional'}
                </small>
              </div>
              <Link className="button button--small" to={step.route}>
                {step.done ? 'Revisar' : 'Completar'}
              </Link>
            </li>
          ))}
        </ol>
      )}

      {isPlatformAdmin && (
        <section className="admin-card">
          <h2 className="admin-form__title">Crear una barbería nueva</h2>
          <p className="admin-note">
            Da de alta un cliente nuevo con su subdominio, diseño y horario base. Después completa
            servicios, barberos y contacto desde el panel de esa barbería.
          </p>
          <NewBarberiaForm />
        </section>
      )}
    </main>
  );
}
