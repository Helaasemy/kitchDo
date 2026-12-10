import type { Catalog, CatalogPreset } from '@/features/catalog/types';
import { searchCatalog } from '@/features/catalog/search';

/** Catalog hit good enough to adopt instead of inventing a list. */
export const CATALOG_MATCH_MIN_SCORE = 120;

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean);
}

export type PromptDraft = {
  title: string;
  tasks: string[];
  frequency: 'daily' | 'weekly' | 'monthly' | 'once';
};

export type PromptResolution =
  | { kind: 'catalog'; preset: CatalogPreset; score: number }
  | { kind: 'draft'; draft: PromptDraft };

const MIN_PROMPT = 8;

export function canSubmitPrompt(raw: string): boolean {
  return raw.trim().length >= MIN_PROMPT;
}

function titleFromPrompt(raw: string): string {
  const oneLine = raw.trim().replace(/\s+/g, ' ');
  if (oneLine.length <= 56) return oneLine;
  return `${oneLine.slice(0, 53).trimEnd()}…`;
}

function guessFrequency(raw: string): PromptDraft['frequency'] {
  const n = raw.toLowerCase();
  if (/\b(every day|daily|each morning|each night)\b/.test(n)) return 'daily';
  if (/\b(weekly|every week|each week)\b/.test(n)) return 'weekly';
  if (/\b(monthly|every month)\b/.test(n)) return 'monthly';
  return 'once';
}

/** Starter tasks when the prompt is a short wish, not a pasted list. */
export function starterTasksForPrompt(raw: string): string[] {
  const n = raw.toLowerCase();
  if (/\b(travel|trip|pack|flight|weekend away|vacation|holiday)\b/.test(n)) {
    return [
      'Check passport / ID and tickets',
      'Pack clothes for the weather',
      'Chargers, meds, and toiletries',
      'Confirm stay and transport',
      'House check: locks, bins, plants',
    ];
  }
  if (/\b(clos(e|ing)|lock up|end of day)\b/.test(n)) {
    return [
      'Clear and wipe counters',
      'Put food away / fridge check',
      'Trash and recycling out',
      'Lights and equipment off',
      'Lock doors and set alarm',
    ];
  }
  if (/\b(open(ing)?|start of day|prep for service)\b/.test(n)) {
    return [
      'Unlock and lights on',
      'Check deliveries / stock',
      'Set stations / mise en place',
      'Sanitizer and handwash ready',
      'Quick walk-through before open',
    ];
  }
  if (/\b(clean|tidy|reset|chores)\b/.test(n)) {
    return [
      'Clear surfaces',
      'Wipe and sanitize',
      'Floors / mats',
      'Bins if full',
      'Quick final look',
    ];
  }
  return [
    'Write the first step',
    'Add what must not be forgotten',
    'Note who should do each part',
    'Run it once and trim what you skip',
  ];
}

export function draftFromPrompt(raw: string): PromptDraft {
  const lines = parseLines(raw);
  if (lines.length >= 2) {
    return {
      title: lines[0]!.slice(0, 60),
      tasks: lines.slice(1),
      frequency: guessFrequency(raw),
    };
  }
  return {
    title: titleFromPrompt(raw),
    tasks: starterTasksForPrompt(raw),
    frequency: guessFrequency(raw),
  };
}

/**
 * Prefer a strong catalog match; otherwise build a draft in the same shape.
 * AI can replace the draft branch later without changing this contract.
 */
export function resolvePrompt(
  raw: string,
  catalog: Pick<Catalog, 'presets' | 'categories'>,
): PromptResolution {
  const query = raw.trim();
  const hits = searchCatalog(catalog as Catalog, query);
  const best = hits[0];
  if (best && best.score >= CATALOG_MATCH_MIN_SCORE) {
    return { kind: 'catalog', preset: best.preset, score: best.score };
  }
  return { kind: 'draft', draft: draftFromPrompt(query) };
}
