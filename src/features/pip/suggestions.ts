export type PipSuggestion = {
  id: string;
};

const HOME: PipSuggestion[] = [
  { id: 'travel' },
  { id: 'evening' },
  { id: 'weekly' },
];

const BUSINESS: PipSuggestion[] = [
  { id: 'close' },
  { id: 'open' },
  { id: 'prep' },
];

/** Suggested chip ids for Ask Pip; labels/fills come from i18n. */
export function suggestionsForMode(mode: 'home' | 'business'): PipSuggestion[] {
  return mode === 'business' ? BUSINESS : HOME;
}
