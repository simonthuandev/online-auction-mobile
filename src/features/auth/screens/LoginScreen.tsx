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
            Đăng nhập để tham gia đấu giá và quản lý đơn hàng.
          </Text>
        </View>

        {apiError ? (
          <View style={styles.errorBanner}>
            <AlertCircle size={16} color={colors.dangerStrong} strokeWidth={1.75} />
            <Text style={styles.errorBannerText}>{apiError}</Text>
          </View>
        ) : null}

        <GoogleSignInButton
          onPress={() => {
            setApiError(null);
            void signInWithGoogle();
          }}
          loading={isGoogleLoading}
          disabled={loginMutation.isPending}
        />

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>Hoặc đăng nhập bằng Email</Text>
          <View style={styles.dividerLine} />
        </View>

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Địa chỉ Email</Text>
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
                placeholder="name@example.com"
                placeholderTextColor={colors.subtle}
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
            <Text style={styles.submitButtonText}>Đăng nhập vào tài khoản</Text>
          )}
        </TouchableOpacity>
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
    fontSize: 22,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  subheading: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    lineHeight: 19,
    color: colors.dangerStrong,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  input: {
    height: 50,
    paddingHorizontal: spacing.md + 2,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    fontFamily: fontFamily.sansRegular,
    fontSize: 15,
    color: colors.ink,
  },
  inputFocused: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
  },
  inputError: {
    borderColor: colors.dangerStrong,
  },
  errorText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.dangerStrong,
  },
  submitButton: {
    height: 50,
    marginTop: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.65,
  },
  submitButtonText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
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
    fontSize: 13,
    color: colors.muted,
  },
});
