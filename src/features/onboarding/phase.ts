import type { OnboardingDraft } from '@/features/auth/onboardingStore';

export type OnboardingFork = 'choose' | 'create';
export type OnboardingCreateStep = 'type' | 'names';
export type OnboardingPhase = 'fork' | 'type' | 'names';

export function onboardingPhase(input: {
  fork: OnboardingFork;
  createStep: OnboardingCreateStep;
}): OnboardingPhase {
  if (input.fork === 'choose') return 'fork';
  return input.createStep;
}

/** Account has a kitchen. The Today tick overlay is separate. */
export function isFirstRunComplete(
  draft: Pick<OnboardingDraft, 'completed'> | null,
): boolean {
  return Boolean(draft?.completed);
}

/**
 * Keep the tick tutorial only for the kitchen just created on this device.
 * Switching kitchens, joining, or an older completed draft must not replay it.
 */
export function withLocalTutorialPending(
  server: Pick<OnboardingDraft, 'kitchenId'>,
  local: Pick<OnboardingDraft, 'kitchenId' | 'tutorialPending'> | null,
): boolean {
  if (local?.tutorialPending !== true) return false;
  if (local.kitchenId && server.kitchenId && local.kitchenId !== server.kitchenId) {
    return false;
  }
  return true;
}
