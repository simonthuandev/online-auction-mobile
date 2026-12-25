import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, Check, X } from 'lucide-react-native';
import type { AuctionSort } from '../../../api/auction.api';
import type { Category } from '../../../api/product.api';
import { compareVnd, formatVnd, isValidVnd } from '../../../lib/money';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { sanitizeVndDigits } from '../utils/auctionHelper';

export interface AuctionFilterValues {
  categoryId?: string;
  minPrice: string;
  maxPrice: string;
  sort: NonNullable<AuctionSort>;
}

export interface AuctionFilterModalProps {
  visible: boolean;
  categories: Category[];
  values: AuctionFilterValues;
  onClose: () => void;
  onApply: (next: AuctionFilterValues) => void;
}

const SORT_OPTIONS: { value: NonNullable<AuctionSort>; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'ending_soon', label: 'Sắp kết thúc' },
  { value: 'starting_soon', label: 'Sắp mở bán' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
];

export const DEFAULT_AUCTION_FILTER_VALUES: AuctionFilterValues = {
  categoryId: undefined,
  minPrice: '',
  maxPrice: '',
  sort: 'newest',
};

export function AuctionFilterModal({
  visible,
  categories,
  values,
  onClose,
  onApply,
}: AuctionFilterModalProps) {
  const [draft, setDraft] = useState<AuctionFilterValues>(values);
  const [prevVisible, setPrevVisible] = useState(false);

  if (visible && !prevVisible) {
    setPrevVisible(true);
    setDraft({
      categoryId: values.categoryId,
      minPrice: values.minPrice,
      maxPrice: values.maxPrice,
      sort: values.sort,
    });
  } else if (!visible && prevVisible) {
    setPrevVisible(false);
  }

  const priceRangeError = useMemo(() => {
    const min = draft.minPrice.trim();
    const max = draft.maxPrice.trim();
    if (min && !isValidVnd(min)) {
      return 'Giá tối thiểu không hợp lệ.';
    }
    if (max && !isValidVnd(max)) {
      return 'Giá tối đa không hợp lệ.';
    }
    if (min && max && compareVnd(min, max) > 0) {
      return 'Giá tối thiểu không được lớn hơn giá tối đa.';
    }
    return null;
  }, [draft.minPrice, draft.maxPrice]);

  const handleReset = () => {
    setDraft(DEFAULT_AUCTION_FILTER_VALUES);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropDismiss} onPress={onClose} />

        <SafeAreaView style={styles.sheet} edges={['bottom']}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title}>Bộ lọc phiên đấu giá</Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              activeOpacity={0.8}
              accessibilityLabel="Đóng bộ lọc"
            >
              <X size={20} color={colors.ink} strokeWidth={1.8} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Sort */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Sắp xếp theo</Text>
              <View style={styles.chipWrap}>
                {SORT_OPTIONS.map((option) => {
                  const active = draft.sort === option.value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() =>
                        setDraft((prev) => ({ ...prev, sort: option.value }))
                      }
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Price Range */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Khoảng giá hiện tại (VND)</Text>
              <View style={styles.priceRow}>
                <View style={styles.priceField}>
                  <Text style={styles.priceFieldLabel}>Tối thiểu</Text>
                  <TextInput
                    value={draft.minPrice}
                    onChangeText={(raw) =>
                      setDraft((prev) => ({
                        ...prev,
                        minPrice: sanitizeVndDigits(raw),
                      }))
                    }
                    placeholder="VD: 100000"
                    placeholderTextColor={colors.subtle}
                    keyboardType="number-pad"
                    style={[
                      styles.priceInput,
                      priceRangeError && draft.minPrice ? styles.priceInputError : null,
                    ]}
                  />
                  {draft.minPrice && isValidVnd(draft.minPrice) ? (
                    <Text style={styles.pricePreview}>{formatVnd(draft.minPrice)}</Text>
                  ) : null}
                </View>

                <Text style={styles.priceDash}>—</Text>

                <View style={styles.priceField}>
                  <Text style={styles.priceFieldLabel}>Tối đa</Text>
                  <TextInput
                    value={draft.maxPrice}
                    onChangeText={(raw) =>
                      setDraft((prev) => ({
                        ...prev,
                        maxPrice: sanitizeVndDigits(raw),
                      }))
                    }
                    placeholder="VD: 5000000"
                    placeholderTextColor={colors.subtle}
                    keyboardType="number-pad"
                    style={[
                      styles.priceInput,
                      priceRangeError && draft.maxPrice ? styles.priceInputError : null,
                    ]}
                  />
                  {draft.maxPrice && isValidVnd(draft.maxPrice) ? (
                    <Text style={styles.pricePreview}>{formatVnd(draft.maxPrice)}</Text>
                  ) : null}
                </View>
              </View>

              {priceRangeError ? (
                <View style={styles.errorBanner}>
                  <AlertCircle size={15} color={colors.dangerStrong} strokeWidth={1.8} />
                  <Text style={styles.errorText}>{priceRangeError}</Text>
                </View>
              ) : null}
            </View>

            {/* Categories */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Danh mục</Text>
              <View style={styles.categoryList}>
                <TouchableOpacity
                  style={[
                    styles.categoryRow,
                    !draft.categoryId && styles.categoryRowActive,
                  ]}
                  onPress={() =>
                    setDraft((prev) => ({ ...prev, categoryId: undefined }))
                  }
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      !draft.categoryId && styles.categoryTextActive,
                    ]}
                  >
                    Tất cả danh mục
                  </Text>
                  {!draft.categoryId ? (
                    <Check size={16} color={colors.primary} strokeWidth={2.2} />
                  ) : null}
                </TouchableOpacity>

                {categories.map((cat) => {
                  const active = draft.categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.categoryRow,
                        active && styles.categoryRowActive,
                      ]}
                      onPress={() =>
                        setDraft((prev) => ({ ...prev, categoryId: cat.id }))
                      }
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.categoryText,
                          active && styles.categoryTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {cat.name}
                      </Text>
                      {active ? (
                        <Check size={16} color={colors.primary} strokeWidth={2.2} />
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.resetBtn}
              onPress={handleReset}
              activeOpacity={0.85}
            >
              <Text style={styles.resetBtnText}>Đặt lại</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.applyBtn,
                Boolean(priceRangeError) && styles.applyBtnDisabled,
              ]}
              onPress={() => {
                if (priceRangeError) return;
                onApply(draft);
                onClose();
              }}
              disabled={Boolean(priceRangeError)}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.applyBtnText,
                  Boolean(priceRangeError) && styles.applyBtnTextDisabled,
                ]}
              >
                Áp dụng bộ lọc
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '85%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.outline,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  title: {
    fontFamily: fontFamily.sansBold,
    fontSize: 18,
    color: colors.ink,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.sm + 2,
  },
  sectionTitle: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 13,
    color: colors.ink,
  },
  chipTextActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.white,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  priceField: {
    flex: 1,
    gap: 4,
  },
  priceFieldLabel: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
  },
  priceInput: {
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.monoMedium,
    fontSize: 14,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  priceInputError: {
    borderColor: colors.dangerStrong,
    backgroundColor: colors.dangerSoft,
  },
  pricePreview: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 11,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  priceDash: {
    fontFamily: fontFamily.sansBold,
    fontSize: 16,
    color: colors.subtle,
    marginTop: 32,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.dangerSoft,
    borderWidth: layout.borderWidth,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.dangerStrong,
  },
  categoryList: {
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  categoryRow: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  categoryRowActive: {
    backgroundColor: colors.surfaceLow,
  },
  categoryText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    color: colors.ink,
  },
  categoryTextActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.primary,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  resetBtn: {
    minHeight: 48,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  applyBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnDisabled: {
    backgroundColor: colors.surfaceContainer,
  },
  applyBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
  applyBtnTextDisabled: {
    color: colors.muted,
  },
});

export default AuctionFilterModal;
