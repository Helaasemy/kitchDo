import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';

import {
  BackLink,
  Button,
  Chip,
  ErrorText,
  Screen,
} from '@/components/ui';
import { useTheme } from '@/design';
import { useAuth } from '@/features/auth';
import { isListLimitError, usePlanPaywall } from '@/features/billing';
import { useCatalog } from '@/features/catalog';
import {
  PipCharacter,
  canSubmitPrompt,
  createListFromPrompt,
  isPipRefuseError,
  suggestionsForMode,
  type PipVisualState,
} from '@/features/pip';
import { tone, useT } from '@/i18n';

function statusFor(
  state: PipVisualState,
  copy: {
    idle: string;
    listening: string;
    working: string;
    ready: string;
    fail: string;
  },
): string {
  if (state === 'listening') return copy.listening;
  if (state === 'working') return copy.working;
  if (state === 'ready') return copy.ready;
  if (state === 'fail') return copy.fail;
  return copy.idle;
}

export default function AskPipScreen() {
  const t = useT();
  const theme = useTheme();
  const catalog = useCatalog();
  const { user, kitchenId, canEditTemplates, kitchenMode } = useAuth();
  const { guardList, paywall, openLists } = usePlanPaywall();
  const copy = t().pip;
  const userId = user?.id;

  const [prompt, setPrompt] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pipState, setPipState] = useState<PipVisualState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);

  const readyToSubmit = canSubmitPrompt(prompt) && !busy;
  const visual: PipVisualState = busy
    ? pipState
    : error
      ? 'fail'
      : focused || prompt.trim().length > 0
        ? 'listening'
        : 'idle';

  const chips = useMemo(() => {
    const items = suggestionsForMode(kitchenMode);
    const labels =
      kitchenMode === 'business'
        ? [copy.chipCloseBusiness, copy.chipOpenBusiness, copy.chipPrepBusiness]
        : [copy.chipTravelHome, copy.chipEveningHome, copy.chipWeeklyHome];
    const fills =
      kitchenMode === 'business'
        ? [
            copy.chipFillCloseBusiness,
            copy.chipFillOpenBusiness,
            copy.chipFillPrepBusiness,
          ]
        : [
            copy.chipFillTravelHome,
            copy.chipFillEveningHome,
            copy.chipFillWeeklyHome,
          ];
    return items.map((item, index) => ({
      label: labels[index] ?? item.id,
      fill: fills[index] ?? item.id,
    }));
  }, [
    kitchenMode,
    copy.chipTravelHome,
    copy.chipEveningHome,
    copy.chipWeeklyHome,
    copy.chipCloseBusiness,
    copy.chipOpenBusiness,
    copy.chipPrepBusiness,
    copy.chipFillTravelHome,
    copy.chipFillEveningHome,
    copy.chipFillWeeklyHome,
    copy.chipFillCloseBusiness,
    copy.chipFillOpenBusiness,
    copy.chipFillPrepBusiness,
  ]);

  const onMake = async () => {
    if (!readyToSubmit || !userId || !kitchenId) return;
    if (!canEditTemplates) {
      setError(t().invite.cannotEdit);
      setPipState('fail');
      return;
    }
    if (!(await guardList(kitchenId))) return;

    setError(null);
    setRefused(false);
    setBusy(true);
    setPipState('working');
    void Haptics.selectionAsync();

    const started = Date.now();
    try {
      const { templateId } = await createListFromPrompt({
        userId,
        kitchenId,
        prompt,
        mode: kitchenMode,
        catalog,
      });
      const wait = Math.max(0, 900 - (Date.now() - started));
      if (wait) await new Promise((r) => setTimeout(r, wait));
      setPipState('ready');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await new Promise((r) => setTimeout(r, theme.reduceMotion ? 120 : 520));
      router.replace(`/(app)/(tabs)/templates/${templateId}/hub`);
    } catch (e) {
      if (isPipRefuseError(e)) {
        setRefused(true);
        setError(null);
      } else {
        const raw = e instanceof Error ? e.message : t().common.errorGeneric;
        if (isListLimitError(raw)) {
          openLists();
          setError(t().billing.listLimit);
        } else {
          setError(raw);
        }
      }
      setPipState('fail');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={{ flex: 1, gap: theme.space.lg }}>
          <BackLink fallback="/(app)/(tabs)/templates" />

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              alignItems: 'center',
              gap: theme.space.lg,
              paddingBottom: theme.space.xl,
            }}
          >
            <PipCharacter state={visual === 'fail' && !busy ? 'fail' : visual} />
            <Text
              style={{
                fontFamily: theme.fonts.bodySemiBold,
                fontSize: theme.typography.body.fontSize,
                lineHeight: theme.typography.body.lineHeight,
                color: theme.colors.inkMuted,
                textAlign: 'center',
                paddingHorizontal: theme.space.lg,
              }}
              accessibilityLiveRegion="polite"
              allowFontScaling
            >
              {statusFor(visual === 'fail' && !busy ? 'fail' : visual, {
                idle: copy.statusIdle,
                listening: copy.statusListening,
                working: copy.statusWorking,
                ready: copy.statusReady,
                fail: refused ? copy.statusRefuse : copy.statusFail,
              })}
            </Text>
          </ScrollView>

          <View style={{ gap: theme.space.md, paddingBottom: theme.space.sm }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: theme.space.sm }}
            >
              {chips.map((chip) => (
                <Chip
                  key={chip.label}
                  label={chip.label}
                  selected={prompt.trim().toLowerCase() === chip.fill}
                  onPress={() => {
                    if (busy) return;
                    setPrompt(chip.fill);
                    setError(null);
                    setRefused(false);
                    setPipState('idle');
                    void Haptics.selectionAsync();
                  }}
                />
              ))}
            </ScrollView>

            <TextInput
              value={prompt}
              onChangeText={(next) => {
                setPrompt(next);
                if (error) setError(null);
                if (refused) setRefused(false);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              editable={!busy}
              multiline
              placeholder={tone(
                kitchenMode,
                copy.placeholderHome,
                copy.placeholderBusiness,
              )}
              placeholderTextColor={theme.colors.inkSubtle}
              accessibilityLabel={tone(
                kitchenMode,
                copy.placeholderHome,
                copy.placeholderBusiness,
              )}
              style={{
                minHeight: 96,
                maxHeight: 160,
                borderWidth: 1,
                borderColor: theme.colors.borderStrong,
                borderRadius: theme.radii.xl,
                paddingHorizontal: theme.space.lg,
                paddingVertical: theme.space.md,
                fontFamily: theme.fonts.body,
                fontSize: theme.typography.body.fontSize,
                lineHeight: theme.typography.body.lineHeight,
                color: theme.colors.ink,
                backgroundColor: theme.colors.card,
                textAlignVertical: 'top',
              }}
              allowFontScaling
            />

            <ErrorText message={error} />

            <Button
              label={busy ? copy.workingButton : copy.makeList}
              onPress={() => void onMake()}
              disabled={!readyToSubmit}
            />

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => router.push('/(app)/(tabs)/templates/new')}
              hitSlop={8}
              style={{ alignItems: 'center', minHeight: 44, justifyContent: 'center' }}
            >
              <Text
                style={{
                  fontFamily: theme.fonts.bodySemiBold,
                  fontSize: theme.typography.bodySmall.fontSize,
                  color: theme.colors.inkMuted,
                }}
                allowFontScaling
              >
                {copy.blankInstead}
              </Text>
            </Pressable>
          </View>
        </View>
        {paywall}
      </KeyboardAvoidingView>
    </Screen>
  );
}
