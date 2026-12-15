import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, radius } from '@/theme/tokens';

interface Props {
  /** 0 → 100 */
  value: number;
  height?: number;
  color?: string;
  trackColor?: string;
  style?: ViewStyle;
  animate?: boolean;
  /** Bo tron hai dau thanh. */
  rounded?: boolean;
}

/** Thanh tien do ngang, co animate nhe khi gia tri thay doi. */
export default function ProgressBar({
  value,
  height = 8,
  color = colors.primary,
  trackColor = colors.secondarySoft,
  style,
  animate = true,
  rounded = true,
}: Props) {
  const [animated] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const target = Math.min(100, Math.max(0, value));
    if (!animate) {
      animated.setValue(target);
      return undefined;
    }
    const animation = Animated.timing(animated, {
      toValue: target,
      duration: 750,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [animated, animate, value]);

  const width = animated.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }}
      style={[styles.track, { height, borderRadius: rounded ? height / 2 : radius.xs, backgroundColor: trackColor }, style]}
    >
      <Animated.View style={[styles.fill, { width, backgroundColor: color, borderRadius: rounded ? height / 2 : radius.xs }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
  fill: { height: '100%' },
});
