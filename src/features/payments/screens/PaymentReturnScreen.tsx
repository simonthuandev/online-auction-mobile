import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { RootStackParamList, AppNavigationProp } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing, typography } from '../../../theme';

export default function PaymentReturnScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'PaymentReturn'>>();
  const navigation = useNavigation<AppNavigationProp>();
  const params = route.params;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>VNPay Deep Link</Text>
        <Text style={styles.title}>Kết quả thanh toán</Text>
        <Text style={styles.subtitle}>
          Màn hình hứng callback từ VNPay Gateway (auctionapp://payment-return)
        </Text>

        {params?.orderId ? <Text style={styles.paramText}>Order ID: {params.orderId}</Text> : null}
        {params?.status ? <Text style={styles.paramText}>Status: {params.status}</Text> : null}

        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('MainTabs', { screen: 'Orders' })}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Quay lại danh sách Đơn hàng</Text>
        </TouchableOpacity>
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
    backgroundColor: colors.amberSoft,
    color: colors.amber,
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
  subtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  paramText: {
    ...typography.mono,
    color: colors.ink,
    backgroundColor: colors.stone,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    marginBottom: spacing.sm,
  },
  button: {
    minHeight: layout.minTouchTarget,
    backgroundColor: colors.ink,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    marginTop: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.white,
    fontSize: 14,
  },
});
