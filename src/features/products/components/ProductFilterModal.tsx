import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ShieldCheck, X } from 'lucide-react-native';
import type {
  Category,
  ProductCondition,
  ProductSort,
} from '../../../api/product.api';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import type { PublicProductStatus } from '../hooks/useProducts';

export interface ProductFilterValues {
  categoryId?: string;
  statuses: PublicProductStatus[];
  condition?: ProductCondition;
  hasAppraisal?: boolean;
  sort: NonNullable<ProductSort>;
}

export interface ProductFilterModalProps {
  visible: boolean;
  categories: Category[];
  values: ProductFilterValues;
  onClose: () => void;
  onApply: (next: ProductFilterValues) => void;
}

const SORT_OPTIONS: { value: NonNullable<ProductSort>; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'title_asc', label: 'Tên A → Z' },
  { value: 'title_desc', label: 'Tên Z → A' },
];

const STATUS_OPTIONS: { value: PublicProductStatus; label: string }[] = [
  { value: 'READY', label: 'Sẵn sàng' },
  { value: 'RESERVED', label: 'Đang giữ chỗ' },
  { value: 'IN_AUCTION', label: 'Đang đấu giá' },
  { value: 'SOLD', label: 'Đã bán' },
];

const CONDITION_OPTIONS: { value: ProductCondition | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'NEW', label: 'Mới 100%' },
  { value: 'LIKE_NEW', label: 'Như mới' },
  { value: 'USED', label: 'Đã qua sử dụng' },
];

export const DEFAULT_PRODUCT_FILTER_VALUES: ProductFilterValues = {
  categoryId: undefined,
  statuses: [],
  condition: undefined,
  hasAppraisal: undefined,
  sort: 'newest',
};

export function ProductFilterModal({
  visible,
  categories,
  values,
  onClose,
  onApply,
}: ProductFilterModalProps) {
  const [draft, setDraft] = useState<ProductFilterValues>(values);
  const [prevVisible, setPrevVisible] = useState(false);

  if (visible && !prevVisible) {
    setPrevVisible(true);
    setDraft({
      categoryId: values.categoryId,
      statuses: [...values.statuses],
      condition: values.condition,
      hasAppraisal: values.hasAppraisal,
      sort: values.sort,
    });
  } else if (!visible && prevVisible) {
    setPrevVisible(false);
  }

  const toggleStatus = (status: PublicProductStatus) => {
    setDraft((prev) => {
      const exists = prev.statuses.includes(status);
      return {
        ...prev,
        statuses: exists
          ? prev.statuses.filter((s) => s !== status)
          : [...prev.statuses, status],
      };
    });
  };

  const handleReset = () => {
    setDraft({
      categoryId: undefined,
      statuses: [],
      condition: undefined,
      hasAppraisal: undefined,
      sort: 'newest',
    });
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
            <Text style={styles.title}>Bộ lọc & Sắp xếp</Text>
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
                      onPress={() => setDraft((prev) => ({ ...prev, sort: option.value }))}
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

            {/* Statuses (multi-select, excluding DRAFT) */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Trạng thái giao dịch (chọn nhiều)</Text>
              <View style={styles.chipWrap}>
                {STATUS_OPTIONS.map((option) => {
                  const active = draft.statuses.includes(option.value);
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[styles.chip, active && styles.chipActiveSoft]}
                      onPress={() => toggleStatus(option.value)}
                      activeOpacity={0.85}
                    >
                      {active ? (
                        <Check size={14} color={colors.primary} strokeWidth={2.2} />
                      ) : null}
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActiveSoft,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Condition */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Tình trạng hiện vật</Text>
              <View style={styles.chipWrap}>
                {CONDITION_OPTIONS.map((option) => {
                  const active =
                    option.value === 'ALL'
                      ? !draft.condition
                      : draft.condition === option.value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() =>
                        setDraft((prev) => ({
                          ...prev,
                          condition: option.value === 'ALL' ? undefined : option.value,
                        }))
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

            {/* Appraisal toggle */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Chứng nhận thẩm định</Text>
              <TouchableOpacity
                style={[
                  styles.toggleRow,
                  draft.hasAppraisal === true && styles.toggleRowActive,
                ]}
                onPress={() =>
                  setDraft((prev) => ({
                    ...prev,
                    hasAppraisal: prev.hasAppraisal === true ? undefined : true,
                  }))
                }
                activeOpacity={0.85}
              >
                <View style={styles.toggleLeft}>
                  <ShieldCheck
                    size={18}
                    color={
                      draft.hasAppraisal === true
                        ? colors.emeraldStrong
                        : colors.muted
                    }
                    strokeWidth={1.8}
                  />
                  <Text
                    style={[
                      styles.toggleText,
                      draft.hasAppraisal === true && styles.toggleTextActive,
                    ]}
                  >
                    Chỉ hiện sản phẩm có biên bản thẩm định
                  </Text>
                </View>
                <View
                  style={[
                    styles.checkCircle,
                    draft.hasAppraisal === true && styles.checkCircleActive,
                  ]}
                >
                  {draft.hasAppraisal === true ? (
                    <Check size={13} color={colors.white} strokeWidth={2.4} />
                  ) : null}
                </View>
              </TouchableOpacity>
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
                  onPress={() => setDraft((prev) => ({ ...prev, categoryId: undefined }))}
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
                      style={[styles.categoryRow, active && styles.categoryRowActive]}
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
              style={styles.applyBtn}
              onPress={() => {
                onApply(draft);
                onClose();
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.applyBtnText}>Áp dụng bộ lọc</Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipActiveSoft: {
    backgroundColor: colors.primaryContainer,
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
  chipTextActiveSoft: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.onPrimaryContainer,
  },
  toggleRow: {
    minHeight: 50,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  toggleRowActive: {
    backgroundColor: colors.emeraldSoft,
    borderColor: colors.emeraldBorder,
  },
  toggleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  toggleText: {
    flex: 1,
    fontFamily: fontFamily.sansMedium,
    fontSize: 14,
    color: colors.ink,
  },
  toggleTextActive: {
    fontFamily: fontFamily.sansSemiBold,
    color: colors.emeraldStrong,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    borderColor: colors.emeraldStrong,
    backgroundColor: colors.emeraldStrong,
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
  applyBtnText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    color: colors.white,
  },
});

export default ProductFilterModal;
