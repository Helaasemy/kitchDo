export const TUTORIAL_TARGETS = [
  'templatesTab',
  'createList',
  'addTask',
  'assign',
  'todayTab',
] as const;

export type TutorialTargetId = (typeof TUTORIAL_TARGETS)[number];

export type TutorialStep = {
  id: TutorialTargetId;
  titleKey:
    | 'tutorialTemplatesTitle'
    | 'tutorialCreateTitle'
    | 'tutorialAddTitle'
    | 'tutorialAssignTitle'
    | 'tutorialUseTitle';
  bodyKey:
    | 'tutorialTemplatesBody'
    | 'tutorialCreateBody'
    | 'tutorialAddBody'
    | 'tutorialAssignBody'
    | 'tutorialUseBody';
};

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'templatesTab',
    titleKey: 'tutorialTemplatesTitle',
    bodyKey: 'tutorialTemplatesBody',
  },
  {
    id: 'createList',
    titleKey: 'tutorialCreateTitle',
    bodyKey: 'tutorialCreateBody',
  },
  {
    id: 'addTask',
    titleKey: 'tutorialAddTitle',
    bodyKey: 'tutorialAddBody',
  },
  {
    id: 'assign',
    titleKey: 'tutorialAssignTitle',
    bodyKey: 'tutorialAssignBody',
  },
  {
    id: 'todayTab',
    titleKey: 'tutorialUseTitle',
    bodyKey: 'tutorialUseBody',
  },
];

export function isTemplateEditorPath(pathname: string): boolean {
  if (!pathname.includes('templates') || pathname.includes('catalog')) {
    return false;
  }
  return pathname.includes('/new') || /\/templates\/[^/]+/.test(pathname);
}

export function isTodayPath(pathname: string): boolean {
  return (
    pathname.endsWith('/today') ||
    pathname === '/' ||
    pathname.endsWith('/(tabs)')
  );
}

/** Next step index when the user already opened the highlighted screen. */
export function tutorialIndexAfterPath(
  stepId: TutorialTargetId,
  pathname: string,
): number | null {
  if (stepId === 'templatesTab' && pathname.includes('templates')) return 1;
  if (stepId === 'createList' && isTemplateEditorPath(pathname)) return 2;
  if (stepId === 'assign' && isTodayPath(pathname)) return 4;
  return null;
}
