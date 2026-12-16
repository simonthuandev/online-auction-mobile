import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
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
import { useRegisterMutation } from '../hooks/useAuth';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { registerSchema, type RegisterFormValues } from '../schemas/auth.schema';
import { mapAuthErrorMessage } from '../utils/googleAuthHelper';

function RegisterScreenContent() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList, 'Register'>>();
  const [focusedField, setFocusedField] = useState<'name' | 'email' | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const registerMutation = useRegisterMutation();
  const { signInWithGoogle, isLoading: isGoogleLoading } = useGoogleAuth({
    onError: setApiError,
  });
  const isSubmitting = registerMutation.isPending || isGoogleLoading;

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setApiError(null);
    const trimmedEmail = values.email.trim();
    const trimmedName = values.name.trim();

    try {
      await registerMutation.mutateAsync({
        name: trimmedName,
        email: trimmedEmail,
        password: values.password,
      });

      showToast({
        type: 'success',
        title: 'Đăng ký thành công',
        message: 'Tài khoản đã được tạo. Vui lòng đăng nhập để bắt đầu.',
      });
      navigation.replace('Login', { email: trimmedEmail });
    } catch (err) {
      setApiError(mapAuthErrorMessage(err, 'register'));
    }
  };

  return (
    <AuthShell
      mode="register"
      onSelectMode={(next) => {
        if (next === 'login') {
          navigation.replace('Login');
        }
      }}
      onContinueAsGuest={resetToMainTabs}
      canGoBack={navigation.canGoBack()}
      onGoBack={() => navigation.goBack()}
    >
      <View style={styles.form}>
        <View style={styles.headingGroup}>
          <Text style={styles.heading}>Tạo tài khoản mới</Text>
          <Text style={styles.subheading}>
            Đăng ký để đặt giá và quản lý đơn hàng của bạn.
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
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <View style={styles.field}>
              <Text style={styles.label}>Họ và tên</Text>
              <TextInput
                value={value}
                onChangeText={(text) => {
                  if (apiError) setApiError(null);
                  onChange(text);
                }}
                onFocus={() => setFocusedField('name')}
                onBlur={() => {
                  setFocusedField(null);
                  onBlur();
                }}
                placeholder="Nguyễn Văn A"
                placeholderTextColor={colors.muted}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                style={[
                  styles.input,
                  focusedField === 'name' && styles.inputFocused,
                  Boolean(errors.name) && styles.inputError,
                ]}
              />
              {errors.name?.message ? (
                <Text style={styles.errorText}>{errors.name.message}</Text>
              ) : null}
            </View>
          )}
        />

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
                onFocus={() => setFocusedField('email')}
                onBlur={() => {
                  setFocusedField(null);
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
                  focusedField === 'email' && styles.inputFocused,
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
              placeholder="Tối thiểu 8 ký tự"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={() => {
                void handleSubmit(onSubmit)();
              }}
              error={errors.password?.message}
            />
          )}
        />

        <TouchableOpacity
          style={[
            styles.submitButton,
            isSubmitting && styles.submitButtonDisabled,
          ]}
          onPress={() => {
            void handleSubmit(onSubmit)();
          }}
          disabled={isSubmitting}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {registerMutation.isPending ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Text style={styles.submitButtonText}>Đăng ký</Text>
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
          disabled={registerMutation.isPending}
        />
      </View>
    </AuthShell>
  );
}

export default function RegisterScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị màn hình Đăng ký">
      <RegisterScreenContent />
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
