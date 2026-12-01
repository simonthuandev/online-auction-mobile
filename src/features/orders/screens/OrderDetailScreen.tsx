import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';

export default function OrderDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'OrderDetail'>>();
  const orderId = route.params?.orderId;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>MOB-ORD-01</Text>
        <Text style={styles.title}>Chi tiết đơn hàng</Text>
        <Text style={styles.paramText}>#{orderId ?? 'N/A'}</Text>
        <Text style={styles.subtitle}>
          Theo dõi trạng thái đơn hàng (Chờ thanh toán, Đã thanh toán, Đã hủy, Hoàn tất) và tạo yêu
          cầu thanh toán COD toàn bộ totalAmount.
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
    backgroundColor: colors.emeraldSoft,
    color: colors.emerald,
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
    color: colors.emerald,
    backgroundColor: colors.emeraldSoft,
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
