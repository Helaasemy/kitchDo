/**
 * QA-only: when true, replays coach marks each login until Skip/Done this session.
 * Keep false in production so Skip/complete persists on device.
 */
export const FORCE_TODAY_TUTORIAL_ON_LOGIN = false;

let dismissedThisSession = false;

export function resetForcedTutorial(): void {
  dismissedThisSession = false;
}

export function dismissForcedTutorial(): void {
  dismissedThisSession = true;
}

export function shouldForceTutorial(): boolean {
  return FORCE_TODAY_TUTORIAL_ON_LOGIN && !dismissedThisSession;
}
