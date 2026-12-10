import type { Catalog } from '@/features/catalog/types';

import { appleGenerate } from './appleGenerate';
import { cloudGenerate } from './cloudGenerate';
import { logPip, logPipSource } from './log';
import { resolvePrompt, type PromptResolution } from './resolvePrompt';
import { shouldRefusePrompt } from './scope';

export type PromptSource = 'catalog' | 'apple' | 'cloud' | 'heuristic' | 'refuse';

export type AsyncPromptResolution =
  | (PromptResolution & { source: Exclude<PromptSource, 'refuse'> })
  | { kind: 'refuse'; reason: string; source: 'refuse' | 'apple' | 'cloud' };

/**
 * Prefer free local catalog, then on-device (Apple/etc), then cheap cloud, then heuristic.
 * Off-topic prompts resolve to kind:"refuse" and must not create a list.
 */
export async function resolvePromptAsync(input: {
  prompt: string;
  kitchenId: string;
  mode: 'home' | 'business';
  catalog: Pick<Catalog, 'presets' | 'categories'>;
}): Promise<AsyncPromptResolution> {
  logPip('resolve start', {
    mode: input.mode,
    promptChars: input.prompt.trim().length,
  });

  const local = resolvePrompt(input.prompt, input.catalog);
  if (local.kind === 'catalog') {
    const resolved = { ...local, source: 'catalog' as const };
    logPipSource('catalog', {
      presetId: local.preset.id,
      score: local.score,
      title: local.preset.title,
    });
    return resolved;
  }

  if (shouldRefusePrompt(input.prompt)) {
    const resolved = {
      kind: 'refuse' as const,
      reason: 'not_checklist',
      source: 'refuse' as const,
    };
    logPipSource('refuse', { reason: resolved.reason, gate: 'local' });
    return resolved;
  }

  logPip('catalog miss → trying on-device');

  const apple = await appleGenerate({
    prompt: input.prompt,
    mode: input.mode,
  });
  if (apple.ok) {
    const resolved = {
      kind: 'draft' as const,
      draft: apple.draft,
      source: 'apple' as const,
    };
    logPipSource('apple', {
      title: apple.draft.title,
      taskCount: apple.draft.tasks.length,
      frequency: apple.draft.frequency,
    });
    return resolved;
  }
  if (apple.refuse) {
    const resolved = {
      kind: 'refuse' as const,
      reason: apple.reason || 'not_checklist',
      source: 'apple' as const,
    };
    logPipSource('refuse', { reason: resolved.reason, gate: 'apple' });
    return resolved;
  }
  logPip('on-device miss → trying cloud', { reason: apple.reason });

  const cloud = await cloudGenerate({
    prompt: input.prompt,
    kitchenId: input.kitchenId,
    mode: input.mode,
    catalog: input.catalog,
  });
  if (cloud.ok) {
    if (cloud.resolution.kind === 'refuse') {
      const resolved = {
        kind: 'refuse' as const,
        reason: cloud.resolution.reason,
        source: 'cloud' as const,
      };
      logPipSource('refuse', { reason: resolved.reason, gate: 'cloud' });
      return resolved;
    }
    const resolved = { ...cloud.resolution, source: 'cloud' as const };
    logPipSource(
      'cloud',
      cloud.resolution.kind === 'catalog'
        ? {
            presetId: cloud.resolution.preset.id,
            title: cloud.resolution.preset.title,
          }
        : {
            title: cloud.resolution.draft.title,
            taskCount: cloud.resolution.draft.tasks.length,
            frequency: cloud.resolution.draft.frequency,
          },
    );
    return resolved;
  }
  logPip('cloud miss → heuristic', { reason: cloud.reason });

  // Last chance: do not invent a checklist for obvious off-topic prompts.
  if (shouldRefusePrompt(input.prompt)) {
    const resolved = {
      kind: 'refuse' as const,
      reason: 'not_checklist',
      source: 'refuse' as const,
    };
    logPipSource('refuse', { reason: resolved.reason, gate: 'pre-heuristic' });
    return resolved;
  }

  const resolved = { ...local, source: 'heuristic' as const };
  logPipSource('heuristic', {
    title: local.draft.title,
    taskCount: local.draft.tasks.length,
  });
  return resolved;
}
