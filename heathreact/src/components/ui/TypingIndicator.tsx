import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors, radius } from '@/theme/tokens';

interface Props {
  /** So luong "du" cham. */
  dots?: number;
  size?: number;
  color?: string;
}

/** Typing indicator khi AI dang tra loi. */
export default function TypingIndicator({ dots = 3, size = 7, color = colors.aiAccent }: Props) {
  const [values] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));

  // dots đổi số lượng hiển thị nhưng luôn có tối đa 3 giá trị animate.
  useEffect(() => {
    const animations = values.map((value, index) => Animated.loop(
      Animated.sequence([
        Animated.delay(index * 160),
        Animated.timing(value, { toValue: 1, duration: 320, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration: 320, useNativeDriver: true }),
      ]),
    ));
    animations.forEach((animation) => animation.start());
    return () => animations.forEach((animation) => animation.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.wrap} accessibilityLabel="Trợ lý đang trả lời">
      {values.slice(0, dots).map((value, index) => (
        <Animated.View
          key={`dot-${index}`}
          style={[
            styles.dot,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
              opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
              transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 },
  dot: { borderRadius: radius.pill },
});
