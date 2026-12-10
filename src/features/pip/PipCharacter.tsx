import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/design';

export type PipVisualState = 'idle' | 'listening' | 'working' | 'ready' | 'fail';

type Props = {
  state: PipVisualState;
  size?: number;
};

/**
 * Stand-in for the Pip Rive file. Same state names the .riv state machine will use.
 * Swap this for @rive-app/react-native when assets/pip.riv ships.
 */
export function PipCharacter({ state, size = 140 }: Props) {
  const theme = useTheme();
  const reduceMotion = theme.reduceMotion;
  const tilt = useSharedValue(0);
  const bob = useSharedValue(0);
  const spark = useSharedValue(0);
  const eye = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      tilt.value = state === 'listening' ? -6 : state === 'fail' ? 8 : 0;
      bob.value = 0;
      spark.value = state === 'ready' ? 1 : 0;
      eye.value = 1;
      return;
    }

    eye.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2200 }),
        withTiming(0.15, { duration: 90 }),
        withTiming(1, { duration: 90 }),
      ),
      -1,
      false,
    );

    if (state === 'idle') {
      tilt.value = withRepeat(
        withSequence(
          withTiming(4, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
          withTiming(-4, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
      bob.value = withRepeat(
        withSequence(
          withTiming(-3, { duration: 900, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
      spark.value = withTiming(0, { duration: 200 });
      return;
    }

    if (state === 'listening') {
      tilt.value = withTiming(-10, { duration: 280 });
      bob.value = withTiming(-2, { duration: 280 });
      spark.value = withTiming(0, { duration: 200 });
      return;
    }

    if (state === 'working') {
      tilt.value = withRepeat(
        withSequence(
          withTiming(18, { duration: 420, easing: Easing.inOut(Easing.quad) }),
          withTiming(-18, { duration: 420, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        true,
      );
      bob.value = withRepeat(
        withSequence(
          withTiming(-6, { duration: 280 }),
          withTiming(2, { duration: 280 }),
        ),
        -1,
        true,
      );
      spark.value = withTiming(0, { duration: 150 });
      return;
    }

    if (state === 'ready') {
      tilt.value = withSequence(
        withTiming(-8, { duration: 160 }),
        withTiming(0, { duration: 220 }),
      );
      bob.value = withSequence(
        withTiming(-14, { duration: 180 }),
        withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) }),
      );
      spark.value = withSequence(
        withTiming(1, { duration: 180 }),
        withTiming(1, { duration: 700 }),
        withTiming(0, { duration: 280 }),
      );
      return;
    }

    // fail
    tilt.value = withSequence(
      withTiming(12, { duration: 200 }),
      withTiming(8, { duration: 400 }),
    );
    bob.value = withTiming(6, { duration: 280 });
    spark.value = withTiming(0, { duration: 150 });
  }, [state, reduceMotion, tilt, bob, spark, eye]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bob.value }, { rotate: `${tilt.value}deg` }],
  }));

  const eyeStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: eye.value }],
  }));

  const sparkStyle = useAnimatedStyle(() => ({
    opacity: spark.value,
    transform: [{ scale: 0.6 + spark.value * 0.5 }],
  }));

  const cream = theme.colors.sand;
  const tip = theme.colors.primary;
  const ink = theme.colors.ink;
  const blush = theme.colors.primaryTint;

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Pip"
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={[{ width: size, height: size }, bodyStyle]}>
        <Svg width={size} height={size} viewBox="0 0 140 140">
          {/* handle */}
          <Rect x={64} y={12} width={12} height={48} rx={6} fill={cream} />
          <Rect x={62} y={8} width={16} height={14} rx={7} fill={tip} />
          {/* bowl */}
          <Path
            d="M28 68 C28 104 52 122 70 122 C88 122 112 104 112 68 C112 58 96 54 70 54 C44 54 28 58 28 68 Z"
            fill={cream}
          />
          <Ellipse cx={70} cy={66} rx={40} ry={12} fill={theme.colors.card} />
          {/* blush */}
          <Ellipse cx={48} cy={86} rx={7} ry={4} fill={blush} opacity={0.9} />
          <Ellipse cx={92} cy={86} rx={7} ry={4} fill={blush} opacity={0.9} />
          {/* smile */}
          <Path
            d={
              state === 'fail'
                ? 'M58 98 Q70 92 82 98'
                : state === 'ready'
                  ? 'M56 96 Q70 108 84 96'
                  : 'M58 98 Q70 104 82 98'
            }
            stroke={ink}
            strokeWidth={2.5}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: size * 0.34,
              top: size * 0.55,
              width: size * 0.1,
              height: size * 0.1,
            },
            eyeStyle,
          ]}
        >
          <View
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 99,
              backgroundColor: ink,
            }}
          />
        </Animated.View>
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: size * 0.56,
              top: size * 0.55,
              width: size * 0.1,
              height: size * 0.1,
            },
            eyeStyle,
          ]}
        >
          <View
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 99,
              backgroundColor: ink,
            }}
          />
        </Animated.View>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            right: size * 0.08,
            top: size * 0.18,
          },
          sparkStyle,
        ]}
      >
        <Svg width={36} height={36} viewBox="0 0 36 36">
          <Circle cx={18} cy={18} r={16} fill={tip} opacity={0.15} />
          <Path
            d="M12 18 L16 18 L18 12 L20 18 L24 18 L21 21 L22 26 L18 23 L14 26 L15 21 Z"
            fill={tip}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}
