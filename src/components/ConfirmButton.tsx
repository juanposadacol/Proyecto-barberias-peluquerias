import { useState, type ReactNode } from 'react';

/**
 * Botón para acciones destructivas: exige una segunda pulsación explícita en
 * lugar de ejecutar de inmediato. Evita un diálogo modal para no bloquear la
 * navegación con teclado ni romper el flujo en móvil.
 */
export function ConfirmButton({
  children,
  onConfirm,
  confirmLabel = '¿Confirmas?',
  disabled = false,
  className = 'button button--small button--danger',
  title,
}: {
  children: ReactNode;
  onConfirm: () => void;
  confirmLabel?: string;
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <button
        className={className}
        type="button"
        disabled={disabled}
        title={title}
        onClick={() => setArmed(true)}
      >
        {children}
      </button>
    );
  }

  return (
    <span className="confirm-group" role="group" aria-label={confirmLabel}>
      <span className="confirm-group__question">{confirmLabel}</span>
      <button
        className="button button--small button--danger"
        type="button"
        disabled={disabled}
        onClick={() => {
          setArmed(false);
          onConfirm();
        }}
      >
        Sí, continuar
      </button>
      <button className="button button--small" type="button" onClick={() => setArmed(false)}>
        Cancelar
      </button>
    </span>
  );
}
