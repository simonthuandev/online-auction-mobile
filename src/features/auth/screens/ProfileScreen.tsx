import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { AppNavigationProp } from '../../../navigation/types';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';

export default function ProfileScreen() {
  const navigation = useNavigation<AppNavigationProp>();

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>MOB-AUTH-01</Text>
        <Text style={styles.title}>Hồ sơ cá nhân</Text>
        <Text style={styles.subtitle}>
          Xem và cập nhật thông tin tài khoản (GET / PATCH /api/auth/me), đăng nhập / đăng xuất.
        </Text>

        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('Auth', { screen: 'Login' })}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Đi tới màn hình Đăng nhập</Text>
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
    backgroundColor: colors.stone,
    color: colors.muted,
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
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  button: {
    minHeight: layout.minTouchTarget,
    backgroundColor: colors.ink,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.white,
    fontSize: 14,
  },
});
