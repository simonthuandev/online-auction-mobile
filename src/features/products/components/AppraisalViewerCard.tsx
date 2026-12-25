import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { WebView } from 'react-native-webview';
import {
  Building2,
  Calendar,
  ChevronRight,
  ExternalLink,
  Eye,
  FileCheck2,
  X,
} from 'lucide-react-native';
import type { ProductAppraisal } from '../../../api/product.api';
import { AppImage, showToast } from '../../../components';
import { formatLocalTime } from '../../../lib/time';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { resolveAppraisalPreview } from '../utils/appraisalPreview';

export interface AppraisalViewerCardProps {
  appraisal?: ProductAppraisal | null;
  compact?: boolean;
  onPressDetail?: () => void;
}

function formatIssuedDate(raw?: string | null): string | null {
  if (!raw?.trim()) return null;
  const trimmed = raw.trim();
  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    return `${dateOnlyMatch[3]}/${dateOnlyMatch[2]}/${dateOnlyMatch[1]}`;
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return trimmed;
  }
  return formatLocalTime(trimmed);
}

/**
 * Displays optional product appraisal certificate metadata with safe preview modal.
 * Returns null when the product has no valid http(s) appraisal document URL.
 */
export function AppraisalViewerCard({
  appraisal,
  compact = false,
  onPressDetail,
}: AppraisalViewerCardProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [webLoading, setWebLoading] = useState(true);

  const preview = useMemo(
    () => resolveAppraisalPreview(appraisal?.documentUrl),
    [appraisal?.documentUrl]
  );

  if (!appraisal?.documentUrl || !preview) {
    return null;
  }

  const title = appraisal.title?.trim() || 'Biên bản thẩm định hiện vật';
  const issuer = appraisal.issuer?.trim() || null;
  const issuedLabel = formatIssuedDate(appraisal.issuedAt);

  const webViewUri =
    preview.kind === 'pdf'
      ? Platform.OS === 'android' && preview.googleViewerUrl
        ? preview.googleViewerUrl
        : preview.embedUrl
      : preview.kind === 'google-drive'
        ? preview.embedUrl
        : null;

  const canPreviewInline = preview.kind === 'image' || Boolean(webViewUri);

  const handleOpenExternal = async () => {
    try {
      await WebBrowser.openBrowserAsync(preview.originalUrl);
    } catch {
      showToast({
        type: 'error',
        title: 'Không thể mở liên kết',
        message: 'Vui lòng kiểm tra kết nối mạng và thử lại.',
      });
    }
  };

  if (compact) {
    return (
      <View style={styles.compactCard}>
        <View style={styles.compactLeft}>
          <View style={styles.compactIconBox}>
            <FileCheck2 size={18} color={colors.emeraldStrong} strokeWidth={1.8} />
          </View>
          <View style={styles.compactTextCol}>
            <Text style={styles.compactTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.compactMeta} numberOfLines={1}>
              {issuer ? `${issuer} · ${preview.hostLabel}` : preview.hostLabel}
            </Text>
          </View>
        </View>

        {onPressDetail ? (
          <TouchableOpacity
            style={styles.compactAction}
            onPress={onPressDetail}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Text style={styles.compactActionText}>Xem biên bản</Text>
            <ChevronRight size={14} color={colors.emeraldStrong} strokeWidth={2} />
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <FileCheck2 size={20} color={colors.emeraldStrong} strokeWidth={1.8} />
        </View>
        <View style={styles.headerTextCol}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.hostBadge}>
            <Text style={styles.hostBadgeText}>{preview.hostLabel}</Text>
          </View>
        </View>
      </View>

      {issuer || issuedLabel ? (
        <View style={styles.metaList}>
          {issuer ? (
            <View style={styles.metaRow}>
              <Building2 size={15} color={colors.subtle} strokeWidth={1.6} />
              <Text style={styles.metaLabel}>Đơn vị thẩm định:</Text>
              <Text style={styles.metaValue} numberOfLines={2}>
                {issuer}
              </Text>
            </View>
          ) : null}
          {issuedLabel ? (
            <View style={styles.metaRow}>
              <Calendar size={15} color={colors.subtle} strokeWidth={1.6} />
              <Text style={styles.metaLabel}>Ngày cấp:</Text>
              <Text style={styles.metaValue}>{issuedLabel}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {preview.kind === 'image' ? (
        <TouchableOpacity
          style={styles.imagePreviewWrap}
          onPress={() => setPreviewOpen(true)}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel="Phóng to ảnh biên bản thẩm định"
        >
          <AppImage
            key={preview.originalUrl}
            uri={preview.originalUrl}
            style={styles.imagePreview}
            contentFit="cover"
            placeholderIconSize={28}
          />
        </TouchableOpacity>
      ) : null}

      <View style={styles.actionsRow}>
        {canPreviewInline ? (
          <TouchableOpacity
            style={styles.primaryActionBtn}
            onPress={() => {
              setWebLoading(true);
              setPreviewOpen(true);
            }}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Eye size={16} color={colors.white} strokeWidth={1.8} />
            <Text style={styles.primaryActionText}>Xem trước tài liệu</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[styles.secondaryActionBtn, !canPreviewInline && styles.flexFull]}
          onPress={() => {
            void handleOpenExternal();
          }}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <ExternalLink size={15} color={colors.ink} strokeWidth={1.8} />
          <Text style={styles.secondaryActionText}>Mở liên kết gốc</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={previewOpen}
        animationType="slide"
        onRequestClose={() => setPreviewOpen(false)}
      >
        <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleCol}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {title}
              </Text>
              <Text style={styles.modalSubtitle} numberOfLines={1}>
                {preview.hostLabel}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.modalExternalBtn}
              onPress={() => {
                void handleOpenExternal();
              }}
              activeOpacity={0.8}
              accessibilityLabel="Mở liên kết gốc"
            >
              <ExternalLink size={18} color={colors.primary} strokeWidth={1.8} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setPreviewOpen(false)}
              activeOpacity={0.8}
              accessibilityLabel="Đóng xem trước"
            >
              <X size={20} color={colors.ink} strokeWidth={1.8} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalBody}>
            {preview.kind === 'image' ? (
              <AppImage
                key={`modal-${preview.originalUrl}`}
                uri={preview.originalUrl}
                style={styles.modalImage}
                contentFit="contain"
                placeholderIconSize={40}
              />
            ) : webViewUri ? (
              <>
                <WebView
                  source={{ uri: webViewUri }}
                  style={styles.webView}
                  onLoadStart={() => setWebLoading(true)}
                  onLoadEnd={() => setWebLoading(false)}
                  onError={() => {
                    setWebLoading(false);
                    showToast({
                      type: 'info',
                      title: 'Không thể xem trước trực tiếp',
                      message: 'Bạn hãy nhấn biểu tượng góc phải để mở liên kết gốc.',
                    });
                  }}
                  startInLoadingState={false}
                />
                {webLoading ? (
                  <View style={styles.webLoadingOverlay}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.webLoadingText}>Đang tải tài liệu thẩm định...</Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerTextCol: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  hostBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
  },
  hostBadgeText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    color: colors.emeraldStrong,
  },
  metaList: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    padding: spacing.md,
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaLabel: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  metaValue: {
    flex: 1,
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
    textAlign: 'right',
  },
  imagePreviewWrap: {
    width: '100%',
    height: 180,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    backgroundColor: colors.surface,
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryActionBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
  primaryActionText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.white,
  },
  secondaryActionBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.outline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
  flexFull: {
    flex: 1,
  },
  secondaryActionText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  compactCard: {
    backgroundColor: colors.emeraldSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  compactLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  compactIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.emeraldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  compactTextCol: {
    flex: 1,
    gap: 2,
  },
  compactTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  compactMeta: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.emeraldStrong,
  },
  compactAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 6,
    paddingLeft: spacing.xs,
    flexShrink: 0,
  },
  compactActionText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 12,
    color: colors.emeraldStrong,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    gap: spacing.sm,
  },
  modalTitleCol: {
    flex: 1,
    gap: 2,
  },
  modalTitle: {
    fontFamily: fontFamily.sansBold,
    fontSize: 15,
    color: colors.ink,
  },
  modalSubtitle: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  modalExternalBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    flex: 1,
    backgroundColor: colors.canvas,
    position: 'relative',
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  webView: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  webLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  webLoadingText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    color: colors.muted,
  },
});

export default AppraisalViewerCard;
