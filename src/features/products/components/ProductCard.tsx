import React from 'react';
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import type { Category, Product } from '../../../api/product.api';
import { AppImage, StatusBadge } from '../../../components';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import {
  getPrimaryProductImage,
  resolveProductCategoryName,
} from '../utils/productHelper';

export interface ProductCardProps {
  product: Product;
  categoryMap?: Record<string, Category>;
  onPress: (product: Product) => void;
  style?: StyleProp<ViewStyle>;
}

export function ProductCard({ product, categoryMap, onPress, style }: ProductCardProps) {
  const imageUri = getPrimaryProductImage(product);
  const categoryName = resolveProductCategoryName(product, categoryMap);
  const hasAppraisal = Boolean(product?.appraisal?.documentUrl?.trim());

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      onPress={() => onPress(product)}
      activeOpacity={0.88}
      accessibilityRole="button"
      accessibilityLabel={product?.title ?? 'Sản phẩm'}
    >
      <View style={styles.imageWrap}>
        <AppImage
          key={imageUri ?? `no-img-${product?.id ?? 'unknown'}`}
          uri={imageUri}
          style={styles.image}
          placeholderIconSize={24}
        />

        <View style={styles.topLeftBadge}>
          <StatusBadge domain="product" value={product?.status} variant="solid" />
        </View>

        {hasAppraisal ? (
          <View style={styles.appraisalBadge}>
            <ShieldCheck size={12} color={colors.white} strokeWidth={2.2} />
            <Text style={styles.appraisalBadgeText} numberOfLines={1}>
              Thẩm định
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.topContent}>
          <Text style={styles.metaCategory} numberOfLines={1}>
            {categoryName}
          </Text>
          <Text style={styles.title} numberOfLines={2}>
            {product?.title ?? 'Chưa có tiêu đề'}
          </Text>
        </View>

        <View style={styles.footer}>
          <StatusBadge domain="condition" value={product?.condition} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.surfaceLow,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  topLeftBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    maxWidth: '68%',
  },
  appraisalBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.emeraldStrong,
  },
  appraisalBadgeText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.white,
  },
  body: {
    flex: 1,
    padding: spacing.md,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topContent: {
    gap: 4,
  },
  metaCategory: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.subtle,
  },
  title: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  footer: {
    paddingTop: spacing.sm,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});

export default ProductCard;
