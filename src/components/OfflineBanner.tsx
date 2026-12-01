import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff } from 'lucide-react-native';
import { useAppSelector } from '../store';
import { colors, fontFamily, layout, spacing } from '../theme';

/**
 * Displays a compact top banner whenever Redux ui.isOffline is true.
 */
export function OfflineBanner() {
  const isOffline = useAppSelector((state) => state.ui.isOffline);
  const insets = useSafeAreaInsets();

  if (!isOffline) {
    return null;
  }

  return (
    <View style={[styles.banner, { paddingTop: Math.max(insets.top, spacing.xs) }]}>
      <WifiOff size={14} color={colors.white} strokeWidth={1.5} />
      <Text style={styles.text} numberOfLines={1}>
        Mất kết nối mạng — đang thử kết nối lại...
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.ink,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  text: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.white,
  },
});

export default OfflineBanner;
