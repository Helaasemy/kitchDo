/**
 * Cheap local gate for prompts that are clearly not checklist requests.
 * Ambiguous cases still go to Apple / cloud, which can return kind:"refuse".
 */
export function shouldRefusePrompt(prompt: string): boolean {
  const p = prompt.trim();
  if (!p) return false;

  // Pure math / expressions: "10*11", "2+2=", "√9"
  if (/^[\d\s+\-*/×x÷().^=√?]+$/i.test(p)) return true;

  // "result for 10*11", "calculate 3*4"
  if (/\b(result|answer)\s+(for|of|to)\b/i.test(p) && /[\d*+\-/×x÷]/.test(p)) {
    return true;
  }
  if (/^calculate\b/i.test(p)) return true;

  const wantsList = /\b(list|checklist|pack(?:ing)?|tasks?|routine|closing|opening|prep|clean(?:ing)?|reset|sop|mise)\b/i.test(
    p,
  );

  // Trivia / chat without list intent
  if (
    /^(what(?:'s|s|\s+is|\s+are)|who|when|where|why|how\s+come)\b/i.test(p) &&
    !wantsList
  ) {
    return true;
  }

  if (
    /\b(tell me a joke|write (me )?a poem|sing |translate this|define )\b/i.test(p) &&
    !wantsList
  ) {
    return true;
  }

  return false;
}

export class PipRefuseError extends Error {
  readonly code = 'pip_refuse' as const;

  constructor(reason = 'not_checklist') {
    super(reason);
    this.name = 'PipRefuseError';
  }
}

export function isPipRefuseError(error: unknown): error is PipRefuseError {
  return (
    error instanceof PipRefuseError ||
    (typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === 'pip_refuse')
  );
}
