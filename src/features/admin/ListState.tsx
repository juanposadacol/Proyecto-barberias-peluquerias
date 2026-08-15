import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Estados de carga, error y lista vacía para las páginas del panel.
 *
 * Una barbería recién creada llega a Servicios, Barberos y Horarios sin ningún
 * dato: sin esto vería una pantalla en blanco y no sabría qué hacer.
 */
export function ListState({
  isLoading,
  isError,
  isEmpty,
  onRetry,
  icon: Icon,
  emptyTitle,
  emptyHint,
  children,
}: {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  onRetry: () => void;
  icon: LucideIcon;
  emptyTitle: string;
  emptyHint: string;
  children: ReactNode;
}) {
  if (isLoading) {
    return <div className="admin-card admin-skeleton" aria-hidden="true" />;
  }

  if (isError) {
    return (
      <div className="admin-card admin-empty" role="alert">
        <Icon aria-hidden="true" />
        <h2>No pudimos cargar esta información</h2>
        <p>Revisa tu conexión e inténtalo de nuevo.</p>
        <button className="button button--primary" type="button" onClick={onRetry}>
          Reintentar
        </button>
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="admin-card admin-empty">
        <Icon aria-hidden="true" />
        <h2>{emptyTitle}</h2>
        <p>{emptyHint}</p>
      </div>
    );
  }

  return <>{children}</>;
}
