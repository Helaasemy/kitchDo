import type { Catalog } from '@/features/catalog/types';
import { getSupabase } from '@/lib/supabase';

import type { PromptDraft, PromptResolution } from './resolvePrompt';

type CloudDraftHit = {
  kind: 'draft';
  title: string;
  tasks: string[];
  frequency: PromptDraft['frequency'];
  source?: string;
};

export type CloudRefuseResolution = {
  kind: 'refuse';
  reason: string;
};

export type CloudGenerateResult =
  | {
      ok: true;
      resolution: PromptResolution | CloudRefuseResolution;
      source: 'cloud';
    }
  | { ok: false; reason: string };

/** Cheap ChatGPT via Supabase Edge Function `ask-pip`. Key stays on the server. */
export async function cloudGenerate(input: {
  prompt: string;
  kitchenId: string;
  mode: 'home' | 'business';
  catalog: Pick<Catalog, 'presets'>;
}): Promise<CloudGenerateResult> {
  const catalog = input.catalog.presets.map((preset) => ({
    id: preset.id,
    title: preset.title,
    category: preset.category,
    searchTerms: preset.searchTerms.slice(0, 6),
  }));

  const { data, error } = await getSupabase().functions.invoke('ask-pip', {
    body: {
      prompt: input.prompt,
      kitchenId: input.kitchenId,
      mode: input.mode,
      catalog,
    },
  });

  if (error) {
    return { ok: false, reason: error.message || 'Cloud AI failed' };
  }

  if (!data || typeof data !== 'object') {
    return { ok: false, reason: 'Empty AI response' };
  }
  const row = data as Record<string, unknown>;
  if (typeof row.error === 'string' && row.error) {
    return { ok: false, reason: row.error };
  }

  if (row.kind === 'refuse') {
    const reason =
      typeof row.reason === 'string' && row.reason.trim()
        ? row.reason.trim().slice(0, 80)
        : 'not_checklist';
    return {
      ok: true,
      source: 'cloud',
      resolution: { kind: 'refuse', reason },
    };
  }

  if (row.kind === 'catalog' && typeof row.presetId === 'string') {
    const preset = input.catalog.presets.find((p) => p.id === row.presetId);
    if (!preset) return { ok: false, reason: 'Unknown preset from AI' };
    return {
      ok: true,
      source: 'cloud',
      resolution: { kind: 'catalog', preset, score: 999 },
    };
  }

  if (row.kind === 'draft') {
    const draftHit = row as unknown as CloudDraftHit;
    const title = typeof draftHit.title === 'string' ? draftHit.title.trim() : '';
    const tasks = Array.isArray(draftHit.tasks)
      ? draftHit.tasks
          .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          .slice(0, 10)
      : [];
    const frequency =
      draftHit.frequency === 'daily' ||
      draftHit.frequency === 'weekly' ||
      draftHit.frequency === 'monthly' ||
      draftHit.frequency === 'once'
        ? draftHit.frequency
        : 'once';
    if (!title || tasks.length < 2) {
      return { ok: false, reason: 'Weak AI draft' };
    }
    return {
      ok: true,
      source: 'cloud',
      resolution: { kind: 'draft', draft: { title, tasks, frequency } },
    };
  }

  return { ok: false, reason: 'Unrecognized AI payload' };
}
