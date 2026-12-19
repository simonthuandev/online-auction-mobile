import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { formatCountdown, getRemainingMs } from '../../../lib/time';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';

export type CountdownVariant = 'inline' | 'heroBlocks';

export interface CountdownTextProps {
  targetIso: string | null | undefined;
  spaced?: boolean;
  variant?: CountdownVariant;
  style?: StyleProp<TextStyle>;
  urgentStyle?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  onExpire?: () => void;
}

const RETRY_DELAYS_MS = [1500, 3500, 6500] as const;

/**
 * Live UTC-based countdown using JetBrains Mono + tabular-nums.
 * Keeps interval stable per `targetIso`, cleans up retry timers, and fires
 * bounded `onExpire` retries (even if mounted when remainingMs <= 0).
 */
export function CountdownText({
  targetIso,
  spaced = false,
  variant = 'inline',
  style,
  urgentStyle,
  containerStyle,
  onExpire,
}: CountdownTextProps) {
  const [tick, setTick] = useState(0);
  const expiredForTargetRef = useRef<string | null>(null);
  const retryTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const clearAllRetryTimers = () => {
      for (const timer of retryTimersRef.current) {
        clearTimeout(timer);
      }
      retryTimersRef.current = [];
    };

    if (!targetIso) {
      return undefined;
    }

    const scheduleExpireRetries = (target: string) => {
      if (expiredForTargetRef.current === target) {
        return;
      }
      expiredForTargetRef.current = target;
      clearAllRetryTimers();
      for (const delayMs of RETRY_DELAYS_MS) {
        const timer = setTimeout(() => {
          onExpireRef.current?.();
        }, delayMs);
        retryTimersRef.current.push(timer);
      }
    };

    if (getRemainingMs(targetIso) <= 0) {
      scheduleExpireRetries(targetIso);
      return clearAllRetryTimers;
    }

    const interval = setInterval(() => {
      const nextRemaining = getRemainingMs(targetIso);
      setTick((prev) => prev + 1);

      if (nextRemaining <= 0) {
        clearInterval(interval);
        scheduleExpireRetries(targetIso);
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      clearAllRetryTimers();
    };
  }, [targetIso]);

  // Reference tick to keep render explicitly driven by interval updates
  void tick;

  const remainingMs = targetIso ? getRemainingMs(targetIso) : 0;
  const formatted = formatCountdown(remainingMs);
  const isUrgent = remainingMs > 0 && remainingMs < 60_000;

  if (variant === 'heroBlocks') {
    const [hours = '00', minutes = '00', seconds = '00'] = formatted.split(':');
    const blocks = [
      { value: hours, label: 'Giờ' },
      { value: minutes, label: 'Phút' },
      { value: seconds, label: 'Giây' },
    ];

    return (
      <View style={[styles.heroRow, containerStyle]}>
        {blocks.map((block, index) => (
          <React.Fragment key={block.label}>
            <View style={[styles.heroBlock, isUrgent && styles.heroBlockUrgent]}>
              <Text style={[styles.heroValue, isUrgent && styles.heroValueUrgent]}>
                {block.value}
              </Text>
              <Text style={[styles.heroLabel, isUrgent && styles.heroLabelUrgent]}>
                {block.label}
              </Text>
            </View>
            {index < blocks.length - 1 ? (
              <Text style={[styles.heroSeparator, isUrgent && styles.heroValueUrgent]}>:</Text>
            ) : null}
          </React.Fragment>
        ))}
      </View>
    );
  }

  const display = spaced ? formatted.replace(/:/g, ' : ') : formatted;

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
    color: colors.dangerStrong,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
  heroBlock: {
    minWidth: 56,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.amberBorder,
    alignItems: 'center',
  },
  heroBlockUrgent: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  heroValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 18,
    lineHeight: 22,
    color: colors.amberStrong,
    fontVariant: ['tabular-nums'],
  },
  heroValueUrgent: {
    color: colors.dangerStrong,
  },
  heroLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 11,
    color: colors.muted,
    marginTop: 1,
  },
  heroLabelUrgent: {
    color: colors.dangerStrong,
  },
  heroSeparator: {
    fontFamily: fontFamily.monoBold,
    fontSize: 16,
    color: colors.amberStrong,
  },
});

export default CountdownText;
