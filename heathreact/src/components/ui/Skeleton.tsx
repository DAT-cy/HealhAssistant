import React, { useEffect, useState } from 'react';
import { Animated, type ViewStyle } from 'react-native';
import { colors, radius } from '@/theme/tokens';

interface Props {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

/** Skeleton loading: khung xam nhe, pulse lien tuc. */
export default function Skeleton({ width = '100%', height = 14, borderRadius = radius.sm, style }: Props) {
  const [pulse] = useState(() => new Animated.Value(0.4));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 780, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 780, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  return (
    <Animated.View
      accessibilityLabel="Đang tải nội dung"
      style={[
        { width, height, borderRadius, backgroundColor: colors.secondary },
        { opacity: pulse },
        style,
      ]}
    />
  );
}
