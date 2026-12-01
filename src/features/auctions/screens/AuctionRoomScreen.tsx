import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';

export default function AuctionRoomScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'AuctionRoom'>>();
  const auctionId = route.params?.auctionId;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>MOB-AUC-01</Text>
        <Text style={styles.title}>Phòng đấu giá trực tiếp</Text>
        <Text style={styles.paramText}>#{auctionId ?? 'N/A'}</Text>
        <Text style={styles.subtitle}>
          Cập nhật giá thời gian thực qua socket (auction:bid_updated, auction:status_changed) có
          lọc version, Haptics và sticky bidding bar.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.xxl,
    alignItems: 'center',
  },
  badge: {
    backgroundColor: colors.vermilionSoft,
    color: colors.vermilion,
    fontFamily: fontFamily.monoSemiBold,
    fontSize: 11,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 20,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  paramText: {
    ...typography.mono,
    color: colors.vermilion,
    backgroundColor: colors.vermilionSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
  },
  subtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
  },
});
