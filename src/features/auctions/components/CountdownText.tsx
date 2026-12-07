import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { formatCountdown, getRemainingMs } from '../../../lib/time';
import { colors, fontFamily } from '../../../theme';

export interface CountdownTextProps {
  targetIso: string | null | undefined;
  spaced?: boolean;
  style?: StyleProp<TextStyle>;
  urgentStyle?: StyleProp<TextStyle>;
  onExpire?: () => void;
}

/**
 * Live UTC-based countdown text using JetBrains Mono + tabular-nums.
 * Calls `onExpire` once (after a short 1.5s grace delay) when reaching 00:00:00.
 */
export function CountdownText({
  targetIso,
  spaced = false,
  style,
  urgentStyle,
  onExpire,
}: CountdownTextProps) {
  const [tick, setTick] = useState(0);
  const expiredForTargetRef = useRef<string | null>(null);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  const remainingMs = targetIso ? getRemainingMs(targetIso) : 0;

  useEffect(() => {
    if (!targetIso || remainingMs <= 0) {
      return undefined;
    }

    const interval = setInterval(() => {
      const nextRemaining = getRemainingMs(targetIso);
      setTick((prev) => prev + 1);

      if (nextRemaining <= 0) {
        clearInterval(interval);
        if (expiredForTargetRef.current !== targetIso) {
          expiredForTargetRef.current = targetIso;
          setTimeout(() => {
            onExpireRef.current?.();
          }, 1500);
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [remainingMs, targetIso]);

  // Reference tick to keep render explicitly driven by interval updates
  void tick;

  const formatted = formatCountdown(remainingMs);
  const display = spaced ? formatted.replace(/:/g, ' : ') : formatted;
  const isUrgent = remainingMs > 0 && remainingMs < 60_000;

  return (
    <Text style={[styles.base, style, isUrgent && (urgentStyle ?? styles.urgent)]}>
      {display}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    fontFamily: fontFamily.monoBold,
    fontSize: 13,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  urgent: {
    color: colors.vermilion,
  },
});

export default CountdownText;

