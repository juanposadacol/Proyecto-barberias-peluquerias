import { describe, expect, it } from 'vitest';
import type { OnboardingState } from '../../types/domain';
import {
  nextStep,
  onboardingProgress,
  pendingSteps,
  publicationSummary,
  slugify,
  suggestHostname,
} from './onboarding';

function makeState(overrides: Partial<OnboardingState> = {}): OnboardingState {
  const steps = [
    {
      key: 'identity',
      label: 'Datos básicos',
      required: true,
      done: true,
      route: '/admin/configuracion',
    },
    {
      key: 'services',
      label: 'Servicios y precios',
      required: true,
      done: false,
      route: '/admin/servicios',
    },
    { key: 'barbers', label: 'Barberos', required: true, done: false, route: '/admin/barberos' },
    {
      key: 'gallery',
      label: 'Galería',
      required: false,
      done: false,
      route: '/admin/configuracion',
    },
  ];
  return {
    barberia_id: '20000000-0000-4000-8000-000000000001',
    tenant_status: 'draft',
    is_published: false,
    onboarding_completed_at: null,
    steps,
    required_total: 3,
    required_done: 1,
    optional_done: 0,
    ready_to_publish: false,
    pending: ['barbers', 'services'],
    ...overrides,
  };
}

describe('onboarding', () => {
  it('normaliza nombres comerciales en identificadores válidos', () => {
    expect(slugify('El Patrón Barber Club')).toBe('el-patron-barber-club');
    expect(slugify('  Cumbre   Studio  ')).toBe('cumbre-studio');
    expect(slugify('Barbería #1 — ¡La mejor!')).toBe('barberia-1-la-mejor');
  });

  it('sugiere un subdominio a partir del identificador', () => {
    expect(suggestHostname('El Patrón', 'barberias.app')).toBe('el-patron.barberias.app');
    expect(suggestHostname('', 'barberias.app')).toBe('');
  });

  it('calcula el avance sólo con los pasos obligatorios', () => {
    expect(onboardingProgress(makeState())).toBe(33);
    expect(onboardingProgress(makeState({ required_done: 3, required_total: 3 }))).toBe(100);
    expect(onboardingProgress(makeState({ required_total: 0, required_done: 0 }))).toBe(0);
  });

  it('señala el siguiente paso obligatorio pendiente', () => {
    expect(pendingSteps(makeState())).toHaveLength(2);
    expect(nextStep(makeState())?.key).toBe('services');
    expect(
      nextStep(makeState({ steps: makeState().steps.map((s) => ({ ...s, done: true })) })),
    ).toBeNull();
  });

  it('resume el estado de publicación en lenguaje del negocio', () => {
    expect(publicationSummary(makeState())).toBe('Faltan 2 pasos obligatorios.');
    expect(publicationSummary(makeState({ is_published: true }))).toBe(
      'Publicada y visible para tus clientes.',
    );
    expect(
      publicationSummary(
        makeState({
          ready_to_publish: true,
          steps: makeState().steps.map((step) => ({ ...step, done: true })),
        }),
      ),
    ).toBe('Lista para publicar: sólo falta activarla.');
  });
});
