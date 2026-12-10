import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { BackLink, Button, ErrorText, Screen, TextField, Wordmark } from '@/components/ui';
import { useTheme } from '@/design';
import { useAuth } from '@/features/auth';
import {
  onboardingPhase,
  type OnboardingCreateStep,
} from '@/features/onboarding/phase';
import { getDeviceTimeZone } from '@/lib/dates';
import { useT, type KitchenMode } from '@/i18n';

export default function OnboardingScreen() {
  const t = useT();
  const theme = useTheme();
  const { finishOnboarding, user } = useAuth();
  const copy = t().onboarding;
  const [fork, setFork] = useState<'choose' | 'create'>('choose');
  const [createStep, setCreateStep] = useState<OnboardingCreateStep>('type');
  const [mode, setMode] = useState<KitchenMode | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const zone = useMemo(() => getDeviceTimeZone(), []);

  const phase = onboardingPhase({ fork, createStep });

  const openCreate = () => {
    void Haptics.selectionAsync();
    setError(null);
    setFork('create');
    setCreateStep('type');
  };

  const backFromCreate = () => {
    void Haptics.selectionAsync();
    setError(null);
    if (createStep === 'names') {
      setCreateStep('type');
      return;
    }
    setFork('choose');
    setMode(null);
  };

  const pickMode = (next: KitchenMode) => {
    void Haptics.selectionAsync();
    setMode(next);
    setError(null);
  };

  const continueType = () => {
    if (!mode) {
      setError(copy.chooseMode);
      return;
    }
    void Haptics.selectionAsync();
    setError(null);
    setCreateStep('names');
  };

  const onFinish = async () => {
    setError(null);
    if (!mode) {
      setError(copy.chooseMode);
      return;
    }
    if (!displayName.trim() || !placeName.trim()) {
      setError(mode === 'home' ? copy.namesRequiredHome : copy.namesRequiredBusiness);
      return;
    }
    setLoading(true);
    const result = await finishOnboarding({
      mode,
      displayName,
      kitchenName: placeName,
    });
    setLoading(false);
    if (result.error) {
      setError(result.error);
    }
  };

  return (
    <Screen scroll>
      <View style={{ marginTop: theme.space.xl, gap: theme.space.xl }}>
        {phase === 'fork' ? (
          <Wordmark size="md" />
        ) : (
          <BackLink fallback="/(onboarding)" onPress={backFromCreate} />
        )}

        {phase === 'fork' ? (
          <View style={{ gap: theme.space.xl }}>
            <View style={{ gap: theme.space.sm }}>
              <Text
                style={{
                  fontFamily: theme.fonts.display,
                  fontSize: theme.typography.title.fontSize,
                  lineHeight: theme.typography.title.lineHeight,
                  color: theme.colors.ink,
                }}
                allowFontScaling
              >
                {copy.forkTitle}
              </Text>
              <Text
                style={{
                  fontFamily: theme.fonts.body,
                  fontSize: theme.typography.body.fontSize,
                  lineHeight: theme.typography.body.lineHeight,
                  color: theme.colors.inkMuted,
                }}
                allowFontScaling
              >
                {copy.forkSubtitle}
              </Text>
            </View>
            <View style={{ gap: theme.space.sm }}>
              <ModeCard
                selected={false}
                title={copy.startOwn}
                hint={copy.startOwnHint}
                onPress={openCreate}
              />
              <ModeCard
                selected={false}
                title={copy.haveCode}
                hint={copy.joinSubtitle}
                onPress={() => router.push('/join')}
              />
            </View>
          </View>
        ) : (
          <View style={{ gap: theme.space.xl }}>
            <StepDots
              current={createStep === 'names' ? 2 : 1}
              total={2}
              label={copy.stepOf}
            />
            {phase === 'type' ? (
              <View style={{ gap: theme.space.xl }}>
                <View style={{ gap: theme.space.sm }}>
                  <Text
                    style={{
                      fontFamily: theme.fonts.display,
                      fontSize: theme.typography.title.fontSize,
                      lineHeight: theme.typography.title.lineHeight,
                      color: theme.colors.ink,
                    }}
                    allowFontScaling
                  >
                    {copy.typeTitle}
                  </Text>
                  <Text
                    style={{
                      fontFamily: theme.fonts.body,
                      fontSize: theme.typography.body.fontSize,
                      lineHeight: theme.typography.body.lineHeight,
                      color: theme.colors.inkMuted,
                    }}
                    allowFontScaling
                  >
                    {copy.whereSubtitle}
                  </Text>
                </View>
                <View style={{ gap: theme.space.sm }}>
                  <ModeCard
                    selected={mode === 'home'}
                    title={copy.homeLabel}
                    hint={copy.homeHint}
                    onPress={() => pickMode('home')}
                  />
                  <ModeCard
                    selected={mode === 'business'}
                    title={copy.businessLabel}
                    hint={copy.businessHint}
                    onPress={() => pickMode('business')}
                  />
                </View>
                <ErrorText message={error} boxed />
                <Button
                  label={t().common.continue}
                  onPress={continueType}
                  disabled={!mode}
                />
              </View>
            ) : (
              <View style={{ gap: theme.space.md }}>
                <Text
                  style={{
                    fontFamily: theme.fonts.display,
                    fontSize: theme.typography.title.fontSize,
                    lineHeight: theme.typography.title.lineHeight,
                    color: theme.colors.ink,
                  }}
                  allowFontScaling
                >
                  {mode === 'business' ? copy.namesTitleBusiness : copy.namesTitleHome}
                </Text>
                <Text
                  style={{
                    fontFamily: theme.fonts.body,
                    fontSize: theme.typography.bodySmall.fontSize,
                    color: theme.colors.inkMuted,
                  }}
                  allowFontScaling
                >
                  {mode === 'home'
                    ? copy.profileSubtitleHome
                    : copy.profileSubtitleBusiness}
                </Text>
                <TextField
                  label={t().common.displayName}
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder={
                    mode === 'home'
                      ? copy.displayNamePlaceholderHome
                      : copy.displayNamePlaceholderBusiness
                  }
                  autoComplete="name"
                  textContentType="name"
                />
                <TextField
                  label={
                    mode === 'business' ? copy.placeNameBusiness : copy.placeNameHome
                  }
                  value={placeName}
                  onChangeText={setPlaceName}
                  placeholder={
                    mode === 'home'
                      ? copy.kitchenPlaceholderHome
                      : copy.kitchenPlaceholderBusiness
                  }
                />
                <Text
                  style={{
                    fontFamily: theme.fonts.labelRegular,
                    fontSize: theme.typography.label.fontSize,
                    color: theme.colors.inkSubtle,
                  }}
                  allowFontScaling
                >
                  {copy.timezoneNote} ({zone})
                  {user?.email ? ` · ${user.email}` : ''}
                </Text>
                <ErrorText message={error} boxed />
                <Button
                  label={copy.finish}
                  onPress={() => void onFinish()}
                  loading={loading}
                />
              </View>
            )}
          </View>
        )}
      </View>
    </Screen>
  );
}

function StepDots({
  current,
  total,
  label,
}: {
  current: number;
  total: number;
  label: string;
}) {
  const theme = useTheme();
  const a11y = label
    .replace('{current}', String(current))
    .replace('{total}', String(total));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={a11y}
      accessibilityValue={{ min: 1, max: total, now: current }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.sm,
      }}
    >
      {Array.from({ length: total }, (_, index) => {
        const on = index < current;
        return (
          <View
            key={index}
            style={{
              flex: 1,
              height: 4,
              borderRadius: theme.radii.pill,
              backgroundColor: on ? theme.colors.primary : theme.colors.border,
            }}
          />
        );
      })}
    </View>
  );
}

function ModeCard({
  selected,
  title,
  hint,
  onPress,
}: {
  selected: boolean;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        padding: theme.space.lg,
        minHeight: 44,
        borderRadius: theme.radii.lg,
        borderWidth: 1.5,
        borderColor: selected ? theme.colors.primary : theme.colors.border,
        backgroundColor: selected ? theme.colors.sand : theme.colors.white,
        gap: theme.space.xs,
      }}
    >
      <Text
        style={{
          fontFamily: theme.fonts.bodySemiBold,
          fontSize: theme.typography.body.fontSize,
          color: theme.colors.ink,
        }}
        allowFontScaling
      >
        {title}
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
        {hint}
      </Text>
    </Pressable>
  );
}
