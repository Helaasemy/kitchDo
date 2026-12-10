import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/design';
import { useAuth } from '@/features/auth';
import { useT } from '@/i18n';

import {
  TUTORIAL_STEPS,
  tutorialIndexAfterPath,
  type TutorialTargetId,
} from './tutorial';

type Hole = { x: number; y: number; width: number; height: number };

type TutorialContextValue = {
  register: (id: TutorialTargetId, hole: Hole | null) => void;
  advanceFrom: (id: TutorialTargetId) => void;
};

const TutorialContext = createContext<TutorialContextValue | null>(null);

const PAD = 8;
const DIM = 'rgba(43, 33, 28, 0.64)';

function sameHole(a: Hole | undefined, b: Hole | null): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

function roundedHole(hole: Hole): Hole {
  return {
    x: Math.round(hole.x),
    y: Math.round(hole.y),
    width: Math.round(hole.width),
    height: Math.round(hole.height),
  };
}

export function TutorialProvider({ children }: { children: ReactNode }) {
  const [holes, setHoles] = useState<Partial<Record<TutorialTargetId, Hole>>>({});
  const [index, setIndex] = useState(0);
  const { onboarding, completeTutorial } = useAuth();
  const pathname = usePathname();
  const active = onboarding?.tutorialPending === true;
  const sessionKey = `${onboarding?.kitchenId ?? ''}:${active ? '1' : '0'}`;
  const [session, setSession] = useState(sessionKey);
  const baseIndex = session !== sessionKey ? 0 : index;
  if (session !== sessionKey) {
    setSession(sessionKey);
  }

  const step = TUTORIAL_STEPS[baseIndex] ?? TUTORIAL_STEPS[0];
  const shownIndex =
    (active && step ? tutorialIndexAfterPath(step.id, pathname) : null) ??
    baseIndex;
  if (shownIndex !== index) {
    setIndex(shownIndex);
  }

  const register = useCallback((id: TutorialTargetId, hole: Hole | null) => {
    const next = hole && hole.width >= 1 && hole.height >= 1 ? roundedHole(hole) : null;
    setHoles((prev) => {
      const current = prev[id];
      if (sameHole(current, next)) return prev;
      if (!next) {
        if (!(id in prev)) return prev;
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  }, []);

  const go = useCallback(
    (fromIndex: number) => {
      const current = TUTORIAL_STEPS[fromIndex];
      if (!current) return;
      if (current.id === 'templatesTab') {
        router.push('/(app)/(tabs)/templates');
      } else if (current.id === 'createList') {
        router.push('/(app)/(tabs)/templates/new');
      } else if (current.id === 'assign') {
        router.push('/(app)/(tabs)/today');
      }
      if (fromIndex >= TUTORIAL_STEPS.length - 1) {
        void completeTutorial();
        return;
      }
      setIndex(fromIndex + 1);
    },
    [completeTutorial],
  );

  const skip = useCallback(() => {
    void completeTutorial();
  }, [completeTutorial]);

  const next = useCallback(() => go(shownIndex), [go, shownIndex]);

  const advanceFrom = useCallback(
    (id: TutorialTargetId) => {
      if (!active || step?.id !== id) return;
      go(shownIndex);
    },
    [active, go, shownIndex, step?.id],
  );

  const value = useMemo(
    () => ({ register, advanceFrom }),
    [register, advanceFrom],
  );

  return (
    <TutorialContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        {children}
        <TutorialOverlay
          active={active}
          index={shownIndex}
          holes={holes}
          onSkip={skip}
          onNext={next}
        />
      </View>
    </TutorialContext.Provider>
  );
}

export function TutorialAnchor({
  id,
  children,
  style,
}: {
  id: TutorialTargetId;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const ctx = useContext(TutorialContext);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const pathname = usePathname();

  const report = useCallback(() => {
    ref.current?.measureInWindow((x: number, y: number, width: number, height: number) => {
      ctx?.register(id, { x, y, width, height });
    });
  }, [ctx, id]);

  useEffect(() => {
    const frame = requestAnimationFrame(report);
    const timer = setTimeout(report, 400);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [pathname, report]);

  useEffect(() => {
    return () => {
      ctx?.register(id, null);
    };
  }, [ctx, id]);

  if (!ctx) return <>{children}</>;

  return (
    <View ref={ref} collapsable={false} style={style} onLayout={report}>
      {children}
    </View>
  );
}

export function useTutorialAdvance(): ((id: TutorialTargetId) => void) | undefined {
  return useContext(TutorialContext)?.advanceFrom;
}

function TutorialOverlay({
  active,
  index,
  holes,
  onSkip,
  onNext,
}: {
  active: boolean;
  index: number;
  holes: Partial<Record<TutorialTargetId, Hole>>;
  onSkip: () => void;
  onNext: () => void;
}) {
  const t = useT();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const step = TUTORIAL_STEPS[index] ?? TUTORIAL_STEPS[0];
  const hole = step ? holes[step.id] : undefined;
  const last = index >= TUTORIAL_STEPS.length - 1;
  const copy = t().onboarding;

  if (!active || !step) return null;

  const spotlight = hole
    ? {
        x: Math.max(0, hole.x - PAD),
        y: Math.max(0, hole.y - PAD),
        width: hole.width + PAD * 2,
        height: hole.height + PAD * 2,
      }
    : null;

  const cardTop = spotlight
    ? spotlight.y + spotlight.height + theme.space.md
    : height * 0.38;
  const placeAbove =
    Boolean(spotlight) && cardTop > height - 180 - insets.bottom;
  const tooltipTop = placeAbove
    ? Math.max(insets.top + 8, (spotlight?.y ?? 0) - 148)
    : Math.min(cardTop, height - 180 - insets.bottom);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {spotlight ? (
        <>
          <View
            pointerEvents="auto"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: spotlight.y,
              backgroundColor: DIM,
            }}
          />
          <View
            pointerEvents="auto"
            style={{
              position: 'absolute',
              top: spotlight.y,
              left: 0,
              width: spotlight.x,
              height: spotlight.height,
              backgroundColor: DIM,
            }}
          />
          <View
            pointerEvents="auto"
            style={{
              position: 'absolute',
              top: spotlight.y,
              left: spotlight.x + spotlight.width,
              right: 0,
              height: spotlight.height,
              backgroundColor: DIM,
            }}
          />
          <View
            pointerEvents="auto"
            style={{
              position: 'absolute',
              top: spotlight.y + spotlight.height,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: DIM,
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: spotlight.x,
              top: spotlight.y,
              width: spotlight.width,
              height: spotlight.height,
              borderRadius: theme.radii.lg,
              borderWidth: 2,
              borderColor: theme.colors.canvas,
            }}
          />
        </>
      ) : (
        <View
          pointerEvents="auto"
          style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]}
        />
      )}

      <View
        pointerEvents="auto"
        style={{
          position: 'absolute',
          left: theme.space.lg,
          right: theme.space.lg,
          top: tooltipTop,
          padding: theme.space.lg,
          borderRadius: theme.radii.xl,
          backgroundColor: theme.colors.white,
          gap: theme.space.sm,
          boxShadow: theme.shadows.raised,
          maxWidth: width,
        }}
      >
        <Text
          style={{
            fontFamily: theme.fonts.bodyExtraBold,
            fontSize: theme.typography.body.fontSize,
            color: theme.colors.ink,
          }}
          allowFontScaling
        >
          {copy[step.titleKey]}
        </Text>
        <Text
          style={{
            fontFamily: theme.fonts.body,
            fontSize: theme.typography.bodySmall.fontSize,
            lineHeight: theme.typography.bodySmall.lineHeight,
            color: theme.colors.inkMuted,
          }}
          allowFontScaling
        >
          {copy[step.bodyKey]}
        </Text>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: theme.space.sm,
          }}
        >
          <Pressable
            accessibilityRole="button"
            onPress={onSkip}
            hitSlop={12}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text
              style={{
                fontFamily: theme.fonts.bodySemiBold,
                fontSize: theme.typography.body.fontSize,
                color: theme.colors.inkMuted,
              }}
              allowFontScaling
            >
              {copy.skip}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onNext}
            hitSlop={12}
            style={{
              minHeight: 44,
              paddingHorizontal: theme.space.lg,
              borderRadius: theme.radii.pill,
              backgroundColor: theme.colors.primary,
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: theme.fonts.bodyBold,
                fontSize: theme.typography.body.fontSize,
                color: theme.colors.onPrimary,
              }}
              allowFontScaling
            >
              {last ? t().common.done : t().common.continue}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

