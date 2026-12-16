import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react-native';
import type { AuthStackParamList } from '../../../navigation/types';
import { resetToMainTabs } from '../../../navigation/navigationRef';
import { ErrorBoundary, showToast } from '../../../components';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { AuthShell } from '../components/AuthShell';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { PasswordInput } from '../components/PasswordInput';
import { useLoginMutation } from '../hooks/useAuth';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { loginSchema, type LoginFormValues } from '../schemas/auth.schema';
import { mapAuthErrorMessage } from '../utils/googleAuthHelper';

function LoginScreenContent() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList, 'Login'>>();
  const route = useRoute<RouteProp<AuthStackParamList, 'Login'>>();
  const [emailFocused, setEmailFocused] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const loginMutation = useLoginMutation();
  const { signInWithGoogle, isLoading: isGoogleLoading } = useGoogleAuth({
    onError: setApiError,
  });
  const isSubmitting = loginMutation.isPending || isGoogleLoading;

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: route.params?.email ?? '',
      password: '',
    },
  });

  useEffect(() => {
    if (route.params?.email) {
      setValue('email', route.params.email);
    }
  }, [route.params?.email, setValue]);

  const onSubmit = async (values: LoginFormValues) => {
    setApiError(null);
    try {
      const user = await loginMutation.mutateAsync({
        email: values.email.trim(),
        password: values.password,
      });

      showToast({
        type: 'success',
        title: 'Đăng nhập thành công',
        message: `Chào mừng ${user?.name ?? 'bạn'} quay trở lại AuctionHub.`,
      });
      resetToMainTabs();
    } catch (err) {
      setApiError(mapAuthErrorMessage(err, 'login'));
    }
  };

  return (
    <AuthShell
      mode="login"
      onSelectMode={(next) => {
        if (next === 'register') {
          navigation.replace('Register');
        }
      }}
      onContinueAsGuest={resetToMainTabs}
      canGoBack={navigation.canGoBack()}
      onGoBack={() => navigation.goBack()}
    >
      <View style={styles.form}>
        <View style={styles.headingGroup}>
          <Text style={styles.heading}>Chào mừng trở lại</Text>
          <Text style={styles.subheading}>
            Nhập email và mật khẩu để tham gia đấu giá.
          </Text>
        </View>

        {apiError ? (
          <View style={styles.errorBanner}>
            <AlertCircle size={16} color={colors.vermilion} strokeWidth={1.5} />
            <Text style={styles.errorBannerText}>{apiError}</Text>
          </View>
        ) : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                value={value}
                onChangeText={(text) => {
                  if (apiError) setApiError(null);
                  onChange(text);
                }}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => {
                  setEmailFocused(false);
                  onBlur();
                }}
                placeholder="nguyenvana@example.com"
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                style={[
                  styles.input,
                  emailFocused && styles.inputFocused,
                  Boolean(errors.email) && styles.inputError,
                ]}
              />
              {errors.email?.message ? (
                <Text style={styles.errorText}>{errors.email.message}</Text>
              ) : null}
            </View>
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <PasswordInput
              label="Mật khẩu"
              value={value}
              onChangeText={(text) => {
                if (apiError) setApiError(null);
                onChange(text);
              }}
              onBlur={onBlur}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={() => {
                void handleSubmit(onSubmit)();
              }}
              error={errors.password?.message}
            />
          )}
        />

        <TouchableOpacity
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={() => {
            void handleSubmit(onSubmit)();
          }}
          disabled={isSubmitting}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {loginMutation.isPending ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Text style={styles.submitButtonText}>Đăng nhập</Text>
          )}
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>Hoặc</Text>
          <View style={styles.dividerLine} />
        </View>

        <GoogleSignInButton
          onPress={() => {
            setApiError(null);
            void signInWithGoogle();
          }}
          loading={isGoogleLoading}
          disabled={loginMutation.isPending}
        />
      </View>
    </AuthShell>
  );
}

export default function LoginScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị màn hình Đăng nhập">
      <LoginScreenContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  headingGroup: {
    gap: spacing.xs,
  },
  heading: {
    fontFamily: fontFamily.sansBold,
    fontSize: 18,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  subheading: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.vermilionSoft,
    borderWidth: layout.borderWidth,
    borderColor: 'rgba(217, 56, 30, 0.25)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.vermilion,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  input: {
    height: 48,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.canvas,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    color: colors.ink,
  },
  inputFocused: {
    backgroundColor: colors.surface,
    borderColor: colors.ink,
  },
  inputError: {
    borderColor: colors.vermilion,
  },
  errorText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.vermilion,
  },
  submitButton: {
    height: 48,
    marginTop: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.vermilion,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.65,
  },
  submitButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: layout.borderWidth,
    backgroundColor: colors.hairline,
  },
  dividerText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
});
