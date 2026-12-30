import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import {
  AlertCircle,
  BadgeCheck,
  Camera,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  ImagePlus,
  Lock,
  LogOut,
  Store,
  User,
  Wallet,
  X,
} from 'lucide-react-native';
import type { UpdateProfilePayload } from '../../../api/auth.api';
import { mapUploadErrorMessage, uploadImageToCloudinary } from '../../../api/upload.api';
import {
  AppImage,
  EmptyState,
  ErrorBoundary,
  ErrorState,
  Skeleton,
  StatusBadge,
  showToast,
} from '../../../components';
import { resetToAuthLogin } from '../../../navigation/navigationRef';
import type { AppNavigationProp } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import {
  useLogoutMutation,
  useMeQuery,
  useUpdateProfileMutation,
} from '../hooks/useAuth';
import { syncSessionRoleIfChanged } from '../hooks/useSellerApplication';
import { profileSchema, type ProfileFormValues } from '../schemas/auth.schema';

const HTTP_URL_REGEX = /^https?:\/\/.+/i;

function ProfileSkeleton() {
  return (
    <View style={styles.skeletonContainer}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Skeleton width={64} height={64} borderRadius={radius.full} />
          <View style={styles.headerInfoSkeleton}>
            <Skeleton width="60%" height={18} />
            <Skeleton width="35%" height={20} />
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Skeleton width="45%" height={16} />
        <Skeleton width="100%" height={48} borderRadius={radius.md} />
        <Skeleton width="100%" height={48} borderRadius={radius.md} />
        <Skeleton width="100%" height={48} borderRadius={radius.md} />
        <Skeleton width="100%" height={48} borderRadius={radius.md} />
      </View>
    </View>
  );
}

interface ProfileEntryCardProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
}

function ProfileEntryCard({ icon, title, subtitle, onPress }: ProfileEntryCardProps) {
  return (
    <TouchableOpacity
      style={styles.sellerEntryCard}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.sellerEntryIconWrap}>{icon}</View>
      <View style={styles.sellerEntryMeta}>
        <Text style={styles.sellerEntryTitle}>{title}</Text>
        <Text style={styles.sellerEntrySubtitle}>{subtitle}</Text>
      </View>
      <ChevronRight size={18} color={colors.muted} strokeWidth={1.5} />
    </TouchableOpacity>
  );
}

function ProfileScreenContent() {
  const navigation = useNavigation<AppNavigationProp>();
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const { isAuthenticated, user: storeUser } = useAppSelector((state) => state.auth);

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        void syncSessionRoleIfChanged(queryClient, dispatch);
      }
    }, [dispatch, isAuthenticated, queryClient])
  );
  const [focusedField, setFocusedField] = useState<'name' | 'avatarUrl' | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const meQuery = useMeQuery(isAuthenticated);
  const updateProfileMutation = useUpdateProfileMutation();
  const logoutMutation = useLogoutMutation();

  const profileUser = meQuery.data ?? storeUser;

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: profileUser?.name ?? '',
      avatarUrl: profileUser?.avatarUrl ?? '',
    },
  });

  useEffect(() => {
    if (profileUser) {
      reset({
        name: profileUser.name ?? '',
        avatarUrl: profileUser.avatarUrl ?? '',
      });
    }
  }, [profileUser, reset]);

  const watchedName = useWatch({ control, name: 'name' });
  const watchedAvatarUrl = useWatch({ control, name: 'avatarUrl' });

  const trimmedWatchedName = (watchedName ?? '').trim();
  const trimmedWatchedAvatar = (watchedAvatarUrl ?? '').trim();
  const normalizedWatchedAvatar = trimmedWatchedAvatar === '' ? null : trimmedWatchedAvatar;

  const baseName = (profileUser?.name ?? '').trim();
  const baseAvatar = profileUser?.avatarUrl ?? null;

  const hasChanges = useMemo(() => {
    if (!profileUser) {
      return false;
    }
    return trimmedWatchedName !== baseName || normalizedWatchedAvatar !== baseAvatar;
  }, [baseAvatar, baseName, normalizedWatchedAvatar, profileUser, trimmedWatchedName]);

  const previewAvatarUri = useMemo(() => {
    if (trimmedWatchedAvatar === '') {
      return null;
    }
    if (HTTP_URL_REGEX.test(trimmedWatchedAvatar)) {
      return trimmedWatchedAvatar;
    }
    return baseAvatar;
  }, [baseAvatar, trimmedWatchedAvatar]);

  const onSubmit = async (values: ProfileFormValues) => {
    if (!profileUser) {
      return;
    }

    setApiError(null);
    setSavedNotice(false);

    const nextName = values.name.trim();
    const nextAvatar = values.avatarUrl.trim() === '' ? null : values.avatarUrl.trim();

    const payload: UpdateProfilePayload = {};
    if (nextName !== baseName) {
      payload.name = nextName;
    }
    if (nextAvatar !== baseAvatar) {
      payload.avatarUrl = nextAvatar;
    }

    if (Object.keys(payload).length === 0) {
      return;
    }

    try {
      const updated = await updateProfileMutation.mutateAsync(payload);
      reset({
        name: updated.name ?? '',
        avatarUrl: updated.avatarUrl ?? '',
      });
      setSavedNotice(true);
      showToast({
        type: 'success',
        title: 'Đã cập nhật hồ sơ',
        message: 'Thông tin tài khoản của bạn đã được lưu.',
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Không thể cập nhật hồ sơ. Vui lòng thử lại.';
      setApiError(message);
    }
  };

  const handlePickAndUploadAvatar = async (source: 'library' | 'camera') => {
    if (isUploadingAvatar) {
      return;
    }

    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      showToast({
        type: 'warning',
        title:
          source === 'camera'
            ? 'Cần quyền truy cập máy ảnh'
            : 'Cần quyền truy cập thư viện ảnh',
        message: 'Vui lòng cấp quyền trong cài đặt thiết bị để cập nhật ảnh đại diện.',
      });
      return;
    }

    const pickerOptions: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
      base64: true,
    };

    const pickerResult =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(pickerOptions)
        : await ImagePicker.launchImageLibraryAsync(pickerOptions);

    if (pickerResult.canceled || !pickerResult.assets?.length) {
      return;
    }

    const asset = pickerResult.assets[0];
    setApiError(null);
    setSavedNotice(false);
    setIsUploadingAvatar(true);

    try {
      const secureUrl = await uploadImageToCloudinary('avatar', {
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
        base64: asset.base64,
      });

      setValue('avatarUrl', secureUrl, { shouldDirty: true, shouldValidate: true });
      showToast({
        type: 'success',
        title: 'Tải ảnh lên thành công',
        message: 'Bấm "Lưu thay đổi" để cập nhật ảnh đại diện của bạn.',
      });
    } catch (err) {
      const message = mapUploadErrorMessage(err);
      setApiError(message);
      showToast({
        type: 'error',
        title: 'Không thể tải ảnh đại diện',
        message,
      });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const openAvatarSourceChooser = () => {
    if (isUploadingAvatar) {
      return;
    }
    Alert.alert('Cập nhật ảnh đại diện', 'Chọn nguồn ảnh đại diện của bạn', [
      {
        text: 'Chọn từ thư viện',
        onPress: () => {
          void handlePickAndUploadAvatar('library');
        },
      },
      {
        text: 'Chụp ảnh mới',
        onPress: () => {
          void handlePickAndUploadAvatar('camera');
        },
      },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const confirmLogout = () => {
    Alert.alert(
      'Đăng xuất',
      'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản AuctionHub?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: () => {
            void logoutMutation.mutateAsync().then(() => {
              showToast({
                type: 'info',
                title: 'Đã đăng xuất',
                message: 'Hẹn gặp lại bạn tại AuctionHub.',
              });
              resetToAuthLogin();
            });
          },
        },
      ]
    );
  };

  // Guest / unauthenticated state
  if (!isAuthenticated) {
    return (
      <View style={styles.guestContainer}>
        <EmptyState
          icon={<User size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Bạn chưa đăng nhập"
          description="Đăng nhập để quản lý hồ sơ cá nhân, tham gia đặt giá trực tiếp và theo dõi đơn hàng."
          actionLabel="Đăng nhập ngay"
          onAction={() => navigation.navigate('Auth', { screen: 'Login' })}
        />
      </View>
    );
  }

  // Initial loading state
  if (meQuery.isLoading && !profileUser) {
    return (
      <View style={styles.container}>
        <ProfileSkeleton />
      </View>
    );
  }

  // Initial error state
  if (meQuery.isError && !profileUser) {
    return (
      <View style={styles.guestContainer}>
        <ErrorState
          title="Không thể tải thông tin hồ sơ"
          message={meQuery.error?.message}
          onRetry={() => {
            void meQuery.refetch();
          }}
        />
      </View>
    );
  }

  const canSave = hasChanges && !updateProfileMutation.isPending && !isUploadingAvatar;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={meQuery.isRefetching}
            onRefresh={() => {
              void meQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* User Summary Card */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.avatarTouch}
              onPress={openAvatarSourceChooser}
              disabled={isUploadingAvatar}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Đổi ảnh đại diện"
            >
              <AppImage
                key={previewAvatarUri ?? 'no-avatar'}
                uri={previewAvatarUri}
                style={styles.avatar}
                placeholderIconSize={26}
              />
              {isUploadingAvatar ? (
                <View style={styles.avatarUploadingOverlay}>
                  <ActivityIndicator size="small" color={colors.white} />
                </View>
              ) : (
                <View style={styles.avatarCameraBadge}>
                  <Camera size={14} color={colors.white} strokeWidth={1.75} />
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.headerMeta}>
              <Text style={styles.displayName} numberOfLines={1}>
                {profileUser?.name ?? 'Người dùng'}
              </Text>
              <Text style={styles.displayEmail} numberOfLines={1}>
                {profileUser?.email ?? 'Chưa cập nhật email'}
              </Text>
              <StatusBadge domain="role" value={profileUser?.role} style={styles.roleBadge} />
            </View>
          </View>
        </View>

        {/* Fixed System Info Card */}
        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Thông tin hệ thống cố định</Text>
            <View style={styles.readOnlyPill}>
              <Lock size={11} color={colors.muted} strokeWidth={1.5} />
              <Text style={styles.readOnlyPillText}>Chỉ đọc</Text>
            </View>
          </View>

          <View style={styles.systemTile}>
            <Text style={styles.systemTileLabel}>Mã người dùng (UUID)</Text>
            <Text style={styles.systemUuidValue} selectable>
              {profileUser?.id ?? 'Chưa cập nhật'}
            </Text>
          </View>

          <View style={styles.systemTile}>
            <Text style={styles.systemTileLabel}>Địa chỉ Email</Text>
            <Text style={styles.systemTileValue} selectable numberOfLines={1}>
              {profileUser?.email ?? 'Chưa cập nhật'}
            </Text>
          </View>

          <View style={styles.systemTileRow}>
            <Text style={styles.systemTileLabel}>Vai trò tài khoản</Text>
            <StatusBadge domain="role" value={profileUser?.role} />
          </View>
        </View>

        {/* Seller Overview Entry Card (SELLER role only) */}
        {profileUser?.role === 'SELLER' ? (
          <ProfileEntryCard
            icon={<Store size={20} color={colors.primary} strokeWidth={1.75} />}
            title="Kênh người bán"
            subtitle="Xem sản phẩm và phiên đấu giá của bạn"
            onPress={() => navigation.navigate('SellerOverview')}
          />
        ) : null}

        {/* Seller registration entry (USER role only) */}
        {profileUser?.role === 'USER' ? (
          <ProfileEntryCard
            icon={<BadgeCheck size={20} color={colors.primary} strokeWidth={1.75} />}
            title="Đăng ký trở thành Người bán"
            subtitle="Nộp Giấy phép kinh doanh để mở gian hàng"
            onPress={() => navigation.navigate('SellerApplication')}
          />
        ) : null}

        {/* Payment methods & deposit history (USER / SELLER) */}
        {profileUser?.role === 'USER' || profileUser?.role === 'SELLER' ? (
          <>
            <ProfileEntryCard
              icon={<CreditCard size={20} color={colors.primary} strokeWidth={1.75} />}
              title="Phương thức thanh toán"
              subtitle="Quản lý thẻ đã lưu để nộp cọc và thanh toán"
              onPress={() => navigation.navigate('PaymentMethods')}
            />
            <ProfileEntryCard
              icon={<Wallet size={20} color={colors.primary} strokeWidth={1.75} />}
              title="Lịch sử đặt cọc"
              subtitle="Theo dõi tiền cọc đang giữ, đã khấu trừ hoặc hoàn trả"
              onPress={() => navigation.navigate('DepositHistory')}
            />
          </>
        ) : null}

        {/* Edit Profile Form Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Thông tin hồ sơ hiển thị</Text>

          {apiError ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color={colors.dangerStrong} strokeWidth={1.75} />
              <Text style={styles.errorBannerText}>{apiError}</Text>
            </View>
          ) : null}

          {savedNotice ? (
            <View style={styles.successBanner}>
              <CheckCircle2 size={16} color={colors.emeraldStrong} strokeWidth={1.75} />
              <Text style={styles.successBannerText}>Đã lưu thay đổi hồ sơ.</Text>
            </View>
          ) : null}

          {/* Name (Editable) */}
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
                    if (savedNotice) setSavedNotice(false);
                    onChange(text);
                  }}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => {
                    setFocusedField(null);
                    onBlur();
                  }}
                  placeholder="Nhập họ và tên"
                  placeholderTextColor={colors.subtle}
                  autoCapitalize="words"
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

          {/* Avatar Upload & Manual URL Fallback */}
          <Controller
            control={control}
            name="avatarUrl"
            render={({ field: { onChange, onBlur, value } }) => (
              <View style={styles.field}>
                <Text style={styles.label}>Ảnh đại diện</Text>

                <View style={styles.avatarPickerRow}>
                  <TouchableOpacity
                    style={[
                      styles.avatarPickerBtn,
                      isUploadingAvatar && styles.avatarPickerBtnDisabled,
                    ]}
                    onPress={() => {
                      void handlePickAndUploadAvatar('library');
                    }}
                    disabled={isUploadingAvatar}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <ImagePlus size={16} color={colors.primary} strokeWidth={1.75} />
                    <Text style={styles.avatarPickerBtnText}>Chọn từ thư viện</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.avatarPickerBtn,
                      isUploadingAvatar && styles.avatarPickerBtnDisabled,
                    ]}
                    onPress={() => {
                      void handlePickAndUploadAvatar('camera');
                    }}
                    disabled={isUploadingAvatar}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <Camera size={16} color={colors.primary} strokeWidth={1.75} />
                    <Text style={styles.avatarPickerBtnText}>Chụp ảnh</Text>
                  </TouchableOpacity>
                </View>

                {isUploadingAvatar ? (
                  <View style={styles.uploadStatusRow}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.uploadStatusText}>
                      Đang tải ảnh lên Cloudinary...
                    </Text>
                  </View>
                ) : null}

                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'avatarUrl' && styles.inputFocused,
                    Boolean(errors.avatarUrl) && styles.inputError,
                  ]}
                >
                  <TextInput
                    value={value}
                    onChangeText={(text) => {
                      if (apiError) setApiError(null);
                      if (savedNotice) setSavedNotice(false);
                      onChange(text);
                    }}
                    onFocus={() => setFocusedField('avatarUrl')}
                    onBlur={() => {
                      setFocusedField(null);
                      onBlur();
                    }}
                    editable={!isUploadingAvatar}
                    placeholder="https://example.com/avatar.jpg"
                    placeholderTextColor={colors.subtle}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    style={styles.inputInner}
                  />
                  {value ? (
                    <TouchableOpacity
                      accessibilityLabel="Xóa URL ảnh"
                      style={styles.clearButton}
                      disabled={isUploadingAvatar}
                      onPress={() => {
                        if (apiError) setApiError(null);
                        if (savedNotice) setSavedNotice(false);
                        onChange('');
                      }}
                      activeOpacity={0.75}
                    >
                      <X size={16} color={colors.muted} strokeWidth={1.5} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                {errors.avatarUrl?.message ? (
                  <Text style={styles.errorText}>{errors.avatarUrl.message}</Text>
                ) : (
                  <Text style={styles.helperText}>
                    Chọn ảnh từ thiết bị hoặc dán đường dẫn ảnh http(s):// trực tiếp (để trống để xóa ảnh).
                  </Text>
                )}
              </View>
            )}
          />

          <View style={styles.formActionRow}>
            {hasChanges ? (
              <TouchableOpacity
                style={styles.cancelChangesButton}
                disabled={updateProfileMutation.isPending || isUploadingAvatar}
                onPress={() => {
                  setApiError(null);
                  setSavedNotice(false);
                  reset({
                    name: profileUser?.name ?? '',
                    avatarUrl: profileUser?.avatarUrl ?? '',
                  });
                }}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.cancelChangesText}>Hủy thay đổi</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[
                styles.saveButton,
                hasChanges && styles.saveButtonFlex,
                canSave ? styles.saveButtonActive : styles.saveButtonDisabled,
              ]}
              disabled={!canSave}
              onPress={() => {
                void handleSubmit(onSubmit)();
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {updateProfileMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text
                  style={[
                    styles.saveButtonText,
                    canSave ? styles.saveButtonTextActive : styles.saveButtonTextDisabled,
                  ]}
                >
                  Lưu thay đổi
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Logout Card */}
        <TouchableOpacity
          style={[styles.logoutButton, logoutMutation.isPending && styles.logoutButtonDisabled]}
          onPress={confirmLogout}
          disabled={logoutMutation.isPending}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {logoutMutation.isPending ? (
            <ActivityIndicator size="small" color={colors.dangerStrong} />
          ) : (
            <>
              <LogOut size={17} color={colors.dangerStrong} strokeWidth={1.75} />
              <Text style={styles.logoutButtonText}>Đăng xuất</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function ProfileScreen() {
  return (
    <ErrorBoundary fallbackTitle="Không thể hiển thị Hồ sơ cá nhân">
      <ProfileScreenContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  guestContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  skeletonContainer: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  headerInfoSkeleton: {
    flex: 1,
    gap: spacing.sm,
  },
  avatarTouch: {
    position: 'relative',
    width: 88,
    height: 88,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.primaryContainer,
    backgroundColor: colors.surfaceLow,
  },
  avatarUploadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.full,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    borderWidth: 2.5,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  displayName: {
    fontFamily: fontFamily.sansBold,
    fontSize: 19,
    color: colors.ink,
  },
  displayEmail: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    color: colors.muted,
  },
  roleBadge: {
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  systemTile: {
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: 4,
  },
  systemTileRow: {
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  systemTileLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  systemTileValue: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  systemUuidValue: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    lineHeight: 18,
    color: colors.ink,
  },
  sellerEntryCard: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sellerEntryIconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sellerEntryMeta: {
    flex: 1,
    gap: 2,
  },
  sellerEntryTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.ink,
  },
  sellerEntrySubtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  sectionTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    color: colors.ink,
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
    color: colors.dangerStrong,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  successBannerText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    color: colors.emeraldStrong,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  readOnlyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceLow,
  },
  readOnlyPillText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  input: {
    minHeight: 50,
    paddingHorizontal: spacing.md + 2,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    fontFamily: fontFamily.sansRegular,
    fontSize: 15,
    color: colors.ink,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingLeft: spacing.md + 2,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
  },
  inputInner: {
    flex: 1,
    minHeight: 48,
    fontFamily: fontFamily.sansRegular,
    fontSize: 15,
    color: colors.ink,
  },
  clearButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPickerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  avatarPickerBtn: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  avatarPickerBtnDisabled: {
    opacity: 0.6,
  },
  avatarPickerBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  uploadStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  uploadStatusText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.primary,
  },
  inputFocused: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
  },
  inputError: {
    borderColor: colors.dangerStrong,
  },
  helperText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  errorText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.dangerStrong,
  },
  formActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cancelChangesButton: {
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelChangesText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  saveButton: {
    flex: 1,
    minHeight: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonFlex: {
    flex: 1,
  },
  saveButtonActive: {
    backgroundColor: colors.primary,
  },
  saveButtonDisabled: {
    backgroundColor: colors.surfaceContainer,
  },
  saveButtonText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
  },
  saveButtonTextActive: {
    color: colors.white,
  },
  saveButtonTextDisabled: {
    color: colors.subtle,
  },
  logoutButton: {
    minHeight: 50,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  logoutButtonDisabled: {
    opacity: 0.65,
  },
  logoutButtonText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.dangerStrong,
  },
});
