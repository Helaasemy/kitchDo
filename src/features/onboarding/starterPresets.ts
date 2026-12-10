import type { Catalog, CatalogPreset } from '@/features/catalog/types';
import type { KitchenMode } from '@/i18n';

const STARTER_LIMIT = 3;

function categoryKey(mode: KitchenMode): CatalogPreset['category'] {
  return mode === 'business' ? 'kitchen' : 'home';
}

/** Featured presets for the workspace kind, then same-category fill. */
export function starterPresets(
  catalog: Pick<Catalog, 'categories' | 'presets'>,
  mode: KitchenMode,
  limit = STARTER_LIMIT,
): CatalogPreset[] {
  const key = categoryKey(mode);
  const featured = catalog.categories.find((category) => category.key === key)?.featured ?? [];
  const byId = new Map(catalog.presets.map((preset) => [preset.id, preset]));
  const picked: CatalogPreset[] = [];
  const seen = new Set<string>();

  const take = (preset: CatalogPreset | undefined) => {
    if (!preset || seen.has(preset.id) || picked.length >= limit) return;
    seen.add(preset.id);
    picked.push(preset);
  };

  for (const id of featured) take(byId.get(id));
  if (picked.length < limit) {
    for (const preset of catalog.presets) {
      if (preset.category !== key) continue;
      take(preset);
    }
  }
  return picked;
}
