import type { OnboardingState, OnboardingStep } from '../../types/domain';

/**
 * Ayudas puras del onboarding. La verdad sobre qué falta la calcula PostgreSQL
 * (`barberia_onboarding_state`); aquí sólo se presenta.
 */

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function suggestHostname(slug: string, baseDomain: string): string {
  const normalized = slugify(slug);
  const base = baseDomain.trim().toLowerCase().replace(/^\.+/, '');
  return normalized && base ? `${normalized}.${base}` : '';
}

export function onboardingProgress(state: OnboardingState): number {
  if (state.required_total <= 0) return 0;
  return Math.round((state.required_done / state.required_total) * 100);
}

export function pendingSteps(state: OnboardingState): OnboardingStep[] {
  return state.steps.filter((step) => step.required && !step.done);
}

export function optionalSteps(state: OnboardingState): OnboardingStep[] {
  return state.steps.filter((step) => !step.required);
}

export function nextStep(state: OnboardingState): OnboardingStep | null {
  return pendingSteps(state).at(0) ?? null;
}

export function publicationSummary(state: OnboardingState): string {
  if (state.is_published) return 'Publicada y visible para tus clientes.';
  if (state.ready_to_publish) return 'Lista para publicar: sólo falta activarla.';
  const pending = pendingSteps(state);
  const count = pending.length;
  return `Faltan ${count} paso${count === 1 ? '' : 's'} obligatorio${count === 1 ? '' : 's'}.`;
}
