import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Gavel } from 'lucide-react-native';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';

export type AuthTabMode = 'login' | 'register';

export interface AuthShellProps {
  mode: AuthTabMode;
  onSelectMode: (mode: AuthTabMode) => void;
  onContinueAsGuest: () => void;
  canGoBack?: boolean;
  onGoBack?: () => void;
  children: React.ReactNode;
}

export function AuthShell({
  mode,
  onSelectMode,
  onContinueAsGuest,
  canGoBack = false,
  onGoBack,
  children,
}: AuthShellProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Obsidian Ink Hero Header */}
          <View style={styles.hero}>
            <View style={styles.heroTopRow}>
              <View style={styles.brandRow}>
                {canGoBack && onGoBack ? (
                  <TouchableOpacity
                    accessibilityLabel="Quay lại"
                    onPress={onGoBack}
                    style={styles.backButton}
                    activeOpacity={0.75}
                  >
                    <ArrowLeft size={20} color={colors.white} strokeWidth={1.5} />
                  </TouchableOpacity>
                ) : null}
                <Text style={styles.brandText}>AuctionHub</Text>
                <View style={styles.brandDot} />
              </View>
              <View style={styles.heroIconBadge}>
                <Gavel size={18} color={colors.white} strokeWidth={1.75} />
              </View>
            </View>

            <Text style={styles.heroTitle}>
              Đấu giá minh bạch theo thời gian thực.
            </Text>
            <Text style={styles.heroSubtitle}>
              Theo dõi phiên đấu giá, đặt giá trực tiếp và quản lý đơn hàng gọn nhẹ.
            </Text>
          </View>

          {/* Main Form Card */}
          <View style={styles.main}>
            <View style={styles.card}>
              {/* Segmented Tab Switcher */}
              <View style={styles.tabBar} accessibilityRole="tablist">
                <TouchableOpacity
                  style={[styles.tabButton, mode === 'login' && styles.tabButtonActive]}
                  onPress={() => onSelectMode('login')}
                  activeOpacity={0.85}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: mode === 'login' }}
                >
                  <Text
                    style={[
                      styles.tabButtonText,
                      mode === 'login' && styles.tabButtonTextActive,
                    ]}
                  >
                    Đăng nhập
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.tabButton, mode === 'register' && styles.tabButtonActive]}
                  onPress={() => onSelectMode('register')}
                  activeOpacity={0.85}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: mode === 'register' }}
                >
                  <Text
                    style={[
                      styles.tabButtonText,
                      mode === 'register' && styles.tabButtonTextActive,
                    ]}
                  >
                    Đăng ký
                  </Text>
                </TouchableOpacity>
              </View>

              {children}
            </View>

            <TouchableOpacity
              style={styles.guestButton}
              onPress={onContinueAsGuest}
              activeOpacity={0.75}
            >
              <Text style={styles.guestButtonText}>Tiếp tục khám phá với tư cách khách</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.canvas,
  },
  hero: {
    backgroundColor: colors.ink,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl + spacing.md,
    gap: spacing.sm,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.sm,
    marginRight: spacing.xs,
  },
  brandText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 22,
    letterSpacing: -0.4,
    color: colors.white,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    marginLeft: spacing.xs,
    marginTop: 4,
  },
  heroIconBadge: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 20,
    lineHeight: 27,
    letterSpacing: -0.3,
    color: colors.white,
    marginTop: spacing.xs,
  },
  heroSubtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(226, 232, 240, 0.85)',
  },
  main: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    marginTop: -spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceLow,
    padding: spacing.xs,
    borderRadius: radius.md,
    marginBottom: spacing.xl,
    gap: spacing.xs,
  },
  tabButton: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: layout.borderWidth,
    borderColor: 'transparent',
  },
  tabButtonActive: {
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
  },
  tabButtonText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 15,
    color: colors.muted,
  },
  tabButtonTextActive: {
    fontFamily: fontFamily.sansBold,
    color: colors.primary,
  },
  guestButton: {
    marginTop: spacing.lg,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  guestButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
});

export default AuthShell;

