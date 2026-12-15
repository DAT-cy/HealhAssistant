import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '@/theme/tokens';

interface Props {
  /** 0 → 100 */
  value: number;
  size?: number;
  thickness?: number;
  color?: string;
  trackColor?: string;
  /** Bo tron hai dau vong khi dat 100%. */
  rounded?: boolean;
  children?: React.ReactNode;
  style?: ViewStyle;
  /** Co animate gia tri khi mount khong (mac dinh co). */
  animate?: boolean;
  gradient?: { from: string; to: string };
}

/**
 * Vong tron tien do dung SVG, ho tro animate muot khi gia tri thay doi.
 * Dung cho Health Score, calories va tien do lo trinh.
 *
 * Luu y: khong dung `Animated.createAnimatedComponent(Circle)` vi tren web
 * react-native-svg khong nhan gia tri Animated cho `strokeDashoffset` (se nem
 * loi render). Thay vao do ta lay gia tri so qua listener roi ve lai state,
 * cach nay hoat dong giong nhet tren ca iOS, Android va web.
 */
export default function CircularProgress({
  value,
  size = 132,
  thickness = 12,
  color = colors.primary,
  trackColor = colors.secondary,
  rounded = true,
  children,
  style,
  animate = true,
  gradient,
}: Props) {
  const [animated] = useState(() => new Animated.Value(0));
  const [animatedProgress, setAnimatedProgress] = useState(0);

  useEffect(() => {
    const target = clamp(value) / 100;
    if (!animate) return undefined;
    const listener = animated.addListener(({ value: current }) => setAnimatedProgress(current));
    const animation = Animated.timing(animated, {
      toValue: target,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => {
      animation.stop();
      animated.removeListener(listener);
    };
  }, [animated, animate, value]);

  // Không animate thì hiển thị đúng giá trị ngay, không cần đồng bộ state trong effect.
  const progress = animate ? animatedProgress : clamp(value) / 100;

  const strokeWidth = thickness;
  const radiusValue = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radiusValue;
  const dashoffset = circumference * (1 - progress);

  return (
    <View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        {gradient ? (
          <Defs>
            <LinearGradient id="progressRing" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={gradient.from} />
              <Stop offset="1" stopColor={gradient.to} />
            </LinearGradient>
          </Defs>
        ) : null}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radiusValue}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radiusValue}
          stroke={gradient ? 'url(#progressRing)' : color}
          strokeWidth={strokeWidth}
          strokeLinecap={rounded ? 'round' : 'butt'}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashoffset}
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">{children}</View>
    </View>
  );
}

function clamp(value: number) {
  return Math.min(100, Math.max(0, value));
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
