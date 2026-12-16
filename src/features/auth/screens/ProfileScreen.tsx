import React, { useEffect, useMemo, useState } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as ImagePicker from 'expo-image-picker';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronRight,
  ImagePlus,
  Lock,
  LogOut,
  Store,
  User,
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
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import {
  useLogoutMutation,
  useMeQuery,
  useUpdateProfileMutation,
} from '../hooks/useAuth';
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

function ProfileScreenContent() {
  const navigation = useNavigation<AppNavigationProp>();
  const { isAuthenticated, user: storeUser } = useAppSelector((state) => state.auth);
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
      quality: 0.85,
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
            tintColor={colors.vermilion}
            colors={[colors.vermilion]}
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
                placeholderIconSize={24}
              />
              {isUploadingAvatar ? (
                <View style={styles.avatarUploadingOverlay}>
                  <ActivityIndicator size="small" color={colors.white} />
                </View>
              ) : (
                <View style={styles.avatarCameraBadge}>
                  <Camera size={12} color={colors.white} strokeWidth={1.5} />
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

        {/* Seller Overview Entry Card (SELLER role only) */}
        {profileUser?.role === 'SELLER' ? (
          <TouchableOpacity
            style={styles.sellerEntryCard}
            onPress={() => navigation.navigate('SellerOverview')}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Kênh người bán"
          >
            <View style={styles.sellerEntryIconWrap}>
              <Store size={20} color={colors.vermilion} strokeWidth={1.5} />
            </View>
            <View style={styles.sellerEntryMeta}>
              <Text style={styles.sellerEntryTitle}>Kênh người bán</Text>
              <Text style={styles.sellerEntrySubtitle}>
                Xem sản phẩm và phiên đấu giá của bạn
              </Text>
            </View>
            <ChevronRight size={18} color={colors.muted} strokeWidth={1.5} />
          </TouchableOpacity>
        ) : null}

        {/* Edit Profile Form Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Thông tin cá nhân</Text>

          {apiError ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color={colors.vermilion} strokeWidth={1.5} />
              <Text style={styles.errorBannerText}>{apiError}</Text>
            </View>
          ) : null}

          {savedNotice ? (
            <View style={styles.successBanner}>
              <CheckCircle2 size={16} color={colors.emerald} strokeWidth={1.5} />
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
                  placeholderTextColor={colors.muted}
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

          {/* Email (Read-only per OpenAPI contract) */}
          <View style={styles.field}>
            <View style={styles.readOnlyLabelRow}>
              <Text style={styles.label}>Email</Text>
              <View style={styles.readOnlyPill}>
                <Lock size={11} color={colors.muted} strokeWidth={1.5} />
                <Text style={styles.readOnlyPillText}>Chỉ đọc</Text>
              </View>
            </View>
            <TextInput
              value={profileUser?.email ?? ''}
              editable={false}
              selectTextOnFocus={false}
              style={[styles.input, styles.inputReadOnly]}
            />
          </View>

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
                    <ImagePlus size={16} color={colors.ink} strokeWidth={1.5} />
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
                    <Camera size={16} color={colors.ink} strokeWidth={1.5} />
                    <Text style={styles.avatarPickerBtnText}>Chụp ảnh</Text>
                  </TouchableOpacity>
                </View>

                {isUploadingAvatar ? (
                  <View style={styles.uploadStatusRow}>
                    <ActivityIndicator size="small" color={colors.vermilion} />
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
                    placeholderTextColor={colors.muted}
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

          <TouchableOpacity
            style={[styles.saveButton, canSave ? styles.saveButtonActive : styles.saveButtonDisabled]}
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

        {/* Logout Card */}
        <TouchableOpacity
          style={[styles.logoutButton, logoutMutation.isPending && styles.logoutButtonDisabled]}
          onPress={confirmLogout}
          disabled={logoutMutation.isPending}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          {logoutMutation.isPending ? (
            <ActivityIndicator size="small" color={colors.vermilion} />
          ) : (
            <>
              <LogOut size={16} color={colors.vermilion} strokeWidth={1.5} />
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
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.lg,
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
    width: 64,
    height: 64,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.stone,
  },
  avatarUploadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.full,
    backgroundColor: 'rgba(20, 20, 19, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: colors.ink,
    borderWidth: 2,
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
    fontSize: 16,
    color: colors.ink,
  },
  displayEmail: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  roleBadge: {
    marginTop: 2,
  },
  sellerEntryCard: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sellerEntryIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.vermilionSoft,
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
    fontSize: 14,
    color: colors.ink,
  },
  sellerEntrySubtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  sectionTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.ink,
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
    color: colors.vermilion,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: 'rgba(21, 128, 61, 0.25)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  successBannerText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.emerald,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.ink,
  },
  readOnlyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readOnlyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.stone,
  },
  readOnlyPillText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 11,
    color: colors.muted,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
    color: colors.ink,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    paddingLeft: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
  },
  inputInner: {
    flex: 1,
    minHeight: 44,
    fontFamily: fontFamily.sansRegular,
    fontSize: 14,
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
    backgroundColor: colors.canvas,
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
    fontSize: 12,
    color: colors.vermilion,
  },
  inputFocused: {
    borderColor: colors.ink,
  },
  inputError: {
    borderColor: colors.vermilion,
  },
  inputReadOnly: {
    backgroundColor: colors.stone,
    color: colors.muted,
  },
  helperText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  errorText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.vermilion,
  },
  saveButton: {
    minHeight: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonActive: {
    backgroundColor: colors.vermilion,
  },
  saveButtonDisabled: {
    backgroundColor: colors.stone,
  },
  saveButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
  },
  saveButtonTextActive: {
    color: colors.white,
  },
  saveButtonTextDisabled: {
    color: colors.muted,
  },
  logoutButton: {
    minHeight: 48,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  logoutButtonDisabled: {
    opacity: 0.65,
  },
  logoutButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.vermilion,
  },
});
