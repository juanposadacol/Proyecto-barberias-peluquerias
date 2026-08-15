import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmButton } from './ConfirmButton';

describe('ConfirmButton', () => {
  it('no ejecuta la acción destructiva con una sola pulsación', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton onConfirm={onConfirm}>Quitar</ConfirmButton>);

    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /sí, continuar/i })).toBeInTheDocument();
  });

  it('ejecuta la acción sólo tras confirmar', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton onConfirm={onConfirm}>Quitar</ConfirmButton>);

    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }));
    await userEvent.click(screen.getByRole('button', { name: /sí, continuar/i }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('permite retroceder sin ejecutar nada', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton onConfirm={onConfirm}>Quitar</ConfirmButton>);

    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }));
    await userEvent.click(screen.getByRole('button', { name: /cancelar/i }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Quitar' })).toBeInTheDocument();
  });

  it('anuncia la pregunta de confirmación para lectores de pantalla', async () => {
    render(
      <ConfirmButton onConfirm={() => {}} confirmLabel="¿Eliminar esta fotografía?">
        Quitar
      </ConfirmButton>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }));

    expect(screen.getByRole('group', { name: '¿Eliminar esta fotografía?' })).toBeInTheDocument();
  });
});
