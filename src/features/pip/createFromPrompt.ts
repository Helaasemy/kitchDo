import { addPresetToTemplates } from '@/features/catalog/adopt';
import type { Catalog } from '@/features/catalog/types';
import { saveTemplateFrequencies } from '@/features/recurring/api';
import { publishTemplate, saveTemplateDraft } from '@/features/templates/api';
import { newId } from '@/lib/ids';

import { logPip } from './log';
import {
  resolvePromptAsync,
  type AsyncPromptResolution,
} from './resolvePromptAsync';
import { PipRefuseError } from './scope';

export async function createListFromPrompt(input: {
  userId: string;
  kitchenId: string;
  prompt: string;
  mode: 'home' | 'business';
  catalog: Pick<Catalog, 'presets' | 'categories'>;
}): Promise<{ templateId: string; resolution: AsyncPromptResolution }> {
  const resolution = await resolvePromptAsync({
    prompt: input.prompt,
    kitchenId: input.kitchenId,
    mode: input.mode,
    catalog: input.catalog,
  });

  if (resolution.kind === 'refuse') {
    logPip('list refused', {
      reason: resolution.reason,
      source: resolution.source,
    });
    throw new PipRefuseError(resolution.reason);
  }

  if (resolution.kind === 'catalog') {
    const { templateId } = await addPresetToTemplates({
      userId: input.userId,
      kitchenId: input.kitchenId,
      preset: resolution.preset,
    });
    logPip('list created', { templateId, source: resolution.source, kind: 'catalog' });
    return { templateId, resolution };
  }

  const { draft } = resolution;
  const templateId = newId();
  const items = draft.tasks.map((title, sort_order) => ({
    id: newId(),
    section_id: null as string | null,
    title,
    instructions: null as string | null,
    sort_order,
  }));

  const saved = await saveTemplateDraft({
    templateId,
    kitchenId: input.kitchenId,
    expectedRevision: 0,
    title: draft.title,
    description: null,
    sections: [],
    items,
  });
  await publishTemplate({ templateId, expectedRevision: saved.revision });
  await saveTemplateFrequencies({
    userId: input.userId,
    kitchenId: input.kitchenId,
    templateId,
    templateTitle: draft.title,
    tasks: items.map((item) => ({
      itemId: item.id,
      frequency: draft.frequency,
      title: item.title,
      sectionTitle: null,
      sortOrder: item.sort_order,
    })),
  });

  logPip('list created', {
    templateId,
    source: resolution.source,
    kind: 'draft',
    title: draft.title,
    taskCount: draft.tasks.length,
  });
  return { templateId, resolution };
}
