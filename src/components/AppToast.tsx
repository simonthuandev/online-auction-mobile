import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Toast, { ToastConfig, ToastConfigParams } from 'react-native-toast-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react-native';
import { colors, fontFamily, layout, radius, spacing } from '../theme';

interface HairlineToastProps {
  accentColor: string;
  icon: React.ReactNode;
  text1?: string;
  text2?: string;
  onPress?: () => void;
}

function HairlineToast({ accentColor, icon, text1, text2, onPress }: HairlineToastProps) {
  const content = (
    <View style={[styles.toastContainer, { borderLeftColor: accentColor }]}>
      <View style={styles.iconWrap}>{icon}</View>
      <View style={styles.textWrap}>
        {text1 ? (
          <Text style={styles.title} numberOfLines={1}>
            {text1}
          </Text>
        ) : null}
        {text2 ? (
          <Text style={styles.message} numberOfLines={2}>
            {text2}
          </Text>
        ) : null}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.touchWrapper}>
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={styles.touchWrapper}>{content}</View>;
}

const toastConfig: ToastConfig = {
  success: ({ text1, text2, onPress }: ToastConfigParams<unknown>) => (
    <HairlineToast
      accentColor={colors.emeraldStrong}
      icon={<CheckCircle2 size={18} color={colors.emeraldStrong} strokeWidth={1.75} />}
      text1={text1}
      text2={text2}
      onPress={onPress}
    />
  ),
  warning: ({ text1, text2, onPress }: ToastConfigParams<unknown>) => (
    <HairlineToast
      accentColor={colors.amberStrong}
      icon={<AlertTriangle size={18} color={colors.amberStrong} strokeWidth={1.75} />}
      text1={text1}
      text2={text2}
      onPress={onPress}
    />
  ),
  error: ({ text1, text2, onPress }: ToastConfigParams<unknown>) => (
    <HairlineToast
      accentColor={colors.dangerStrong}
      icon={<XCircle size={18} color={colors.dangerStrong} strokeWidth={1.75} />}
      text1={text1}
      text2={text2}
      onPress={onPress}
    />
  ),
  info: ({ text1, text2, onPress }: ToastConfigParams<unknown>) => (
    <HairlineToast
      accentColor={colors.primary}
      icon={<Bell size={18} color={colors.primary} strokeWidth={1.75} />}
      text1={text1}
      text2={text2}
      onPress={onPress}
    />
  ),
  notification: ({ text1, text2, onPress }: ToastConfigParams<unknown>) => (
    <HairlineToast
      accentColor={colors.primary}
      icon={<Bell size={18} color={colors.primary} strokeWidth={1.75} />}
      text1={text1}
      text2={text2}
      onPress={onPress}
    />
  ),
};

export type AppToastVariant = 'success' | 'warning' | 'error' | 'info' | 'notification';

export interface ShowToastOptions {
  type?: AppToastVariant;
  title: string;
  message?: string;
  visibilityTime?: number;
  onPress?: () => void;
}

export function showToast({
  type = 'info',
  title,
  message,
  visibilityTime = 3500,
  onPress,
}: ShowToastOptions): void {
  Toast.show({
    type,
    text1: title,
    text2: message,
    position: 'top',
    visibilityTime,
    onPress: () => {
      Toast.hide();
      onPress?.();
    },
  });
}

export function AppToast() {
  const insets = useSafeAreaInsets();
  return <Toast config={toastConfig} topOffset={Math.max(insets.top + 8, 44)} />;
}

const styles = StyleSheet.create({
  touchWrapper: {
    width: '92%',
    maxWidth: 420,
  },
  toastContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderLeftWidth: 4,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  iconWrap: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  message: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
});

export default AppToast;
