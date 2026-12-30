import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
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
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import * as ImagePicker from 'expo-image-picker';
import {
  AlertCircle,
  BadgeCheck,
  Clock,
  FileImage,
  ImagePlus,
  Store,
  User,
  XCircle,
} from 'lucide-react-native';
import type { SellerApplication } from '../../../api/auth.api';
import { mapUploadErrorMessage, uploadImageToCloudinary } from '../../../api/upload.api';
import {
  AppImage,
  CardSkeleton,
  EmptyState,
  ErrorBoundary,
  ErrorState,
  StatusBadge,
  showToast,
} from '../../../components';
import { formatLocalTime } from '../../../lib/time';
import type { AppNavigationProp } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import {
  useCreateSellerApplicationMutation,
  useMySellerApplicationQuery,
} from '../hooks/useSellerApplication';

const sellerApplicationSchema = z.object({
  shopName: z
    .string()
    .trim()
    .min(2, 'Tên gian hàng tối thiểu 2 ký tự')
    .max(120, 'Tên gian hàng tối đa 120 ký tự'),
  businessDescription: z
    .string()
    .trim()
    .min(10, 'Mô tả kinh doanh tối thiểu 10 ký tự')
    .max(2000, 'Mô tả kinh doanh tối đa 2000 ký tự'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?84|0)[0-9]{8,10}$/, 'Số điện thoại không hợp lệ'),
  address: z
    .string()
    .trim()
    .min(5, 'Địa chỉ tối thiểu 5 ký tự')
    .max(500, 'Địa chỉ tối đa 500 ký tự'),
});

type SellerApplicationFormValues = z.infer<typeof sellerApplicationSchema>;

type FieldName = keyof SellerApplicationFormValues;

const FIELD_CONFIG: {
  name: FieldName;
  label: string;
  placeholder: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'phone-pad';
}[] = [
  { name: 'shopName', label: 'Tên gian hàng', placeholder: 'VD: Đồ cổ Sài Gòn' },
  {
    name: 'businessDescription',
    label: 'Mô tả kinh doanh',
    placeholder: 'Mặt hàng kinh doanh, kinh nghiệm, cam kết chất lượng...',
    multiline: true,
  },
  {
    name: 'phone',
    label: 'Số điện thoại liên hệ',
    placeholder: '0901234567',
    keyboardType: 'phone-pad',
  },
  {
    name: 'address',
    label: 'Địa chỉ kinh doanh',
    placeholder: 'Số nhà, đường, phường/xã, tỉnh/thành',
    multiline: true,
  },
];

function SubmittedInfo({ application }: { application: SellerApplication }) {
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Thông tin đã nộp</Text>
      <InfoRow label="Tên gian hàng" value={application.shopName} />
      <InfoRow label="Mô tả kinh doanh" value={application.businessDescription} />
      <InfoRow label="Số điện thoại" value={application.phone} />
      <InfoRow label="Địa chỉ" value={application.address} />
      <InfoRow
        label="Ngày nộp"
        value={application.createdAt ? formatLocalTime(application.createdAt) : 'Chưa cập nhật'}
      />
      <Text style={styles.infoLabel}>Giấy phép kinh doanh</Text>
      <AppImage uri={application.businessLicenseUrl} style={styles.licensePreview} />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value?.trim() || 'Chưa cập nhật'}</Text>
    </View>
  );
}

function SellerApplicationContent() {
  const navigation = useNavigation<AppNavigationProp>();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const role = user?.role;

  const applicationQuery = useMySellerApplicationQuery(isAuthenticated);
  const { refetch } = applicationQuery;
  const createMutation = useCreateSellerApplicationMutation();

  const [licenseUrl, setLicenseUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isResubmitting, setIsResubmitting] = useState(false);

  const application = applicationQuery.data ?? null;

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SellerApplicationFormValues>({
    resolver: zodResolver(sellerApplicationSchema),
    defaultValues: {
      shopName: '',
      businessDescription: '',
      phone: '',
      address: '',
    },
  });

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const startResubmit = () => {
    if (application) {
      reset({
        shopName: application.shopName ?? '',
        businessDescription: application.businessDescription ?? '',
        phone: application.phone ?? '',
        address: application.address ?? '',
      });
      setLicenseUrl(application.businessLicenseUrl ?? null);
    }
    setApiError(null);
    setIsResubmitting(true);
  };

  const pickLicense = async (source: 'library' | 'camera') => {
    if (isUploading) return;

    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast({
        type: 'warning',
        title: source === 'camera' ? 'Cần quyền máy ảnh' : 'Cần quyền thư viện ảnh',
        message: 'Vui lòng cấp quyền trong cài đặt thiết bị để tải Giấy phép kinh doanh.',
      });
      return;
    }

    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.7,
      base64: true,
    };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];
    setApiError(null);
    setIsUploading(true);
    try {
      // Base64 JSON Data URI upload (no multipart FormData) for Expo Go Android stability.
      const secureUrl = await uploadImageToCloudinary('kyc', {
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
        base64: asset.base64,
      });
      setLicenseUrl(secureUrl);
      showToast({
        type: 'success',
        title: 'Đã tải ảnh GPKD',
        message: 'Ảnh Giấy phép kinh doanh đã sẵn sàng để nộp.',
      });
    } catch (err) {
      const message = mapUploadErrorMessage(err);
      setApiError(message);
      showToast({ type: 'error', title: 'Không thể tải ảnh GPKD', message });
    } finally {
      setIsUploading(false);
    }
  };

  const onSubmit = async (values: SellerApplicationFormValues) => {
    if (!licenseUrl) {
      setApiError('Vui lòng tải lên ảnh Giấy phép kinh doanh.');
      return;
    }
    setApiError(null);
    try {
      await createMutation.mutateAsync({
        shopName: values.shopName.trim(),
        businessDescription: values.businessDescription.trim(),
        phone: values.phone.trim(),
        address: values.address.trim(),
        businessLicenseUrl: licenseUrl,
      });
      setIsResubmitting(false);
      setLicenseUrl(null);
      showToast({
        type: 'success',
        title: 'Đã nộp hồ sơ',
        message: 'Hồ sơ đang chờ Quản trị viên xét duyệt.',
      });
    } catch (err) {
      const status = err && typeof err === 'object' ? (err as { status?: number }).status : undefined;
      const message =
        status === 409
          ? 'Bạn đang có hồ sơ chờ duyệt. Vui lòng đợi kết quả.'
          : err instanceof Error && err.message
            ? err.message
            : 'Không thể nộp hồ sơ. Vui lòng thử lại.';
      setApiError(message);
      if (status === 409) {
        void refetch();
      }
    }
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          icon={<User size={24} color={colors.muted} strokeWidth={1.5} />}
          title="Bạn chưa đăng nhập"
          description="Đăng nhập để đăng ký trở thành Người bán."
          actionLabel="Đăng nhập ngay"
          onAction={() => navigation.navigate('Auth', { screen: 'Login' })}
        />
      </View>
    );
  }

  if (applicationQuery.isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.scrollContent}>
          <CardSkeleton />
          <CardSkeleton />
        </View>
      </View>
    );
  }

  if (applicationQuery.isError && applicationQuery.data === undefined) {
    return (
      <View style={styles.centerContainer}>
        <ErrorState
          title="Không thể tải hồ sơ người bán"
          message={applicationQuery.error?.message}
          onRetry={handleRefresh}
        />
      </View>
    );
  }

  const isSellerAlready = role === 'SELLER' || role === 'ADMIN';
  const showForm =
    !isSellerAlready &&
    (!application || (application.status === 'REJECTED' && isResubmitting));

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={applicationQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Status card */}
        {isSellerAlready || application?.status === 'APPROVED' ? (
          <View style={[styles.statusCard, styles.statusApproved]}>
            <BadgeCheck size={22} color={colors.emeraldStrong} strokeWidth={1.5} />
            <View style={styles.statusMeta}>
              <Text style={[styles.statusTitle, { color: colors.emeraldStrong }]}>
                Hồ sơ đã được duyệt
              </Text>
              <Text style={styles.statusText}>
                Tài khoản của bạn là Người bán. Tạo/sửa sản phẩm và phiên đấu giá trên cổng Web.
              </Text>
              {isSellerAlready ? (
                <TouchableOpacity
                  onPress={() => navigation.navigate('SellerOverview')}
                  style={styles.linkButton}
                  activeOpacity={0.8}
                >
                  <Store size={16} color={colors.primary} strokeWidth={1.5} />
                  <Text style={styles.linkButtonText}>Mở Kênh người bán</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.inlineRow}>
                  <ActivityIndicator size="small" color={colors.emeraldStrong} />
                  <Text style={styles.statusText}>Đang cập nhật quyền tài khoản...</Text>
                </View>
              )}
            </View>
          </View>
        ) : application?.status === 'PENDING' ? (
          <View style={[styles.statusCard, styles.statusPending]}>
            <Clock size={22} color={colors.amberStrong} strokeWidth={1.5} />
            <View style={styles.statusMeta}>
              <Text style={[styles.statusTitle, { color: colors.amberStrong }]}>
                Đang chờ Admin xét duyệt
              </Text>
              <Text style={styles.statusText}>
                Bạn sẽ nhận thông báo khi hồ sơ được xử lý. Kéo xuống để làm mới.
              </Text>
            </View>
          </View>
        ) : application?.status === 'REJECTED' ? (
          <View style={[styles.statusCard, styles.statusRejected]}>
            <XCircle size={22} color={colors.dangerStrong} strokeWidth={1.5} />
            <View style={styles.statusMeta}>
              <Text style={[styles.statusTitle, { color: colors.dangerStrong }]}>
                Hồ sơ bị từ chối
              </Text>
              <Text style={styles.statusText}>
                Lý do: {application.rejectionReason?.trim() || 'Không có lý do cụ thể'}
              </Text>
              {!isResubmitting ? (
                <TouchableOpacity
                  onPress={startResubmit}
                  style={styles.linkButton}
                  activeOpacity={0.8}
                >
                  <Text style={styles.linkButtonText}>Chỉnh sửa và nộp lại</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Trở thành Người bán trên AuctionHub</Text>
            <Text style={styles.helperText}>
              Chỉ cần 1 bước: điền thông tin gian hàng và tải ảnh Giấy phép kinh doanh (GPKD).
              Không cần CCCD hay xác thực OTP email.
            </Text>
          </View>
        )}

        {application && !showForm ? (
          <View style={styles.badgeRow}>
            <Text style={styles.infoLabel}>Trạng thái hồ sơ</Text>
            <StatusBadge domain="sellerApplication" value={application.status} />
          </View>
        ) : null}

        {application && !showForm ? <SubmittedInfo application={application} /> : null}

        {showForm ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Thông tin gian hàng</Text>

            {apiError ? (
              <View style={styles.errorBanner}>
                <AlertCircle size={16} color={colors.dangerStrong} strokeWidth={1.5} />
                <Text style={styles.errorBannerText}>{apiError}</Text>
              </View>
            ) : null}

            {FIELD_CONFIG.map((field) => (
              <Controller
                key={field.name}
                control={control}
                name={field.name}
                render={({ field: { value, onChange, onBlur } }) => (
                  <View style={styles.field}>
                    <Text style={styles.label}>{field.label}</Text>
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder={field.placeholder}
                      placeholderTextColor={colors.subtle}
                      multiline={field.multiline}
                      keyboardType={field.keyboardType ?? 'default'}
                      style={[
                        styles.input,
                        field.multiline && styles.inputMultiline,
                        Boolean(errors[field.name]) && styles.inputError,
                      ]}
                    />
                    {errors[field.name]?.message ? (
                      <Text style={styles.errorText}>{errors[field.name]?.message}</Text>
                    ) : null}
                  </View>
                )}
              />
            ))}

            <View style={styles.field}>
              <Text style={styles.label}>Giấy phép kinh doanh (GPKD)</Text>
              {licenseUrl ? (
                <AppImage uri={licenseUrl} style={styles.licensePreview} />
              ) : (
                <View style={styles.licensePlaceholder}>
                  <FileImage size={28} color={colors.muted} strokeWidth={1.5} />
                  <Text style={styles.helperText}>Chưa có ảnh GPKD</Text>
                </View>
              )}
              <View style={styles.pickerRow}>
                <TouchableOpacity
                  style={[styles.pickerButton, isUploading && styles.disabled]}
                  onPress={() => {
                    void pickLicense('library');
                  }}
                  disabled={isUploading}
                  activeOpacity={0.85}
                >
                  <ImagePlus size={16} color={colors.primary} strokeWidth={1.5} />
                  <Text style={styles.pickerButtonText}>
                    {licenseUrl ? 'Đổi ảnh' : 'Chọn từ thư viện'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pickerButton, isUploading && styles.disabled]}
                  onPress={() => {
                    void pickLicense('camera');
                  }}
                  disabled={isUploading}
                  activeOpacity={0.85}
                >
                  <FileImage size={16} color={colors.primary} strokeWidth={1.5} />
                  <Text style={styles.pickerButtonText}>Chụp ảnh</Text>
                </TouchableOpacity>
              </View>
              {isUploading ? (
                <View style={styles.inlineRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.helperText}>Đang tải ảnh lên Cloudinary...</Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity
              style={[
                styles.submitButton,
                (createMutation.isPending || isUploading) && styles.disabled,
              ]}
              onPress={() => {
                void handleSubmit(onSubmit)();
              }}
              disabled={createMutation.isPending || isUploading}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {createMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.submitText}>Nộp hồ sơ</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function SellerApplicationScreen() {
  return (
    <ErrorBoundary>
      <SellerApplicationContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    color: colors.ink,
  },
  helperText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderWidth: layout.borderWidth,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  statusApproved: {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emeraldBorder,
  },
  statusPending: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.amberBorder,
  },
  statusRejected: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  statusMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  statusTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
  },
  statusText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  linkButton: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
  },
  linkButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.primary,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  infoRow: {
    gap: 2,
  },
  infoLabel: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.muted,
  },
  infoValue: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  licensePreview: {
    width: '100%',
    height: 200,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
  },
  licensePlaceholder: {
    height: 140,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderStyle: 'dashed',
    borderColor: colors.outline,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.dangerStrong,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.muted,
  },
  input: {
    minHeight: layout.minTouchTarget,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fontFamily.sansMedium,
    fontSize: 15,
    color: colors.ink,
  },
  inputMultiline: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: colors.danger,
  },
  errorText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.dangerStrong,
  },
  pickerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pickerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  pickerButtonText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.primary,
  },
  submitButton: {
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.white,
  },
  disabled: {
    opacity: 0.6,
  },
});

