import type { PromptSource } from './resolvePromptAsync';

/** Dev + production console trail so we can see which Ask Pip backend won. */
export function logPip(message: string, extra?: Record<string, unknown>): void {
  if (extra) {
    console.log(`[AskPip] ${message}`, extra);
  } else {
    console.log(`[AskPip] ${message}`);
  }
}

export function logPipSource(source: PromptSource, detail?: Record<string, unknown>): void {
  logPip(`resolved via ${source}`, detail);
}
