import { addPresetToTemplates, getCatalogSnapshot } from '@/features/catalog';
import type { KitchenMode } from '@/i18n';

import { starterPresets } from './starterPresets';

/** Adopt the first featured list so Today has something to tick. */
export async function seedStarterList(input: {
  userId: string;
  kitchenId: string;
  mode: KitchenMode;
}): Promise<{ tutorialItemId: string } | null> {
  const preset = starterPresets(getCatalogSnapshot(), input.mode, 1)[0];
  if (!preset) return null;
  const { firstItemId } = await addPresetToTemplates({
    userId: input.userId,
    kitchenId: input.kitchenId,
    preset,
  });
  if (!firstItemId) return null;
  return { tutorialItemId: firstItemId };
}
