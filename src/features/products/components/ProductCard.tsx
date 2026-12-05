import React from 'react';
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import type { Category, Product } from '../../../api/product.api';
import { AppImage, StatusBadge } from '../../../components';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import {
  getConditionLabel,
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
  const conditionLabel = getConditionLabel(product?.condition);

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      onPress={() => onPress(product)}
      activeOpacity={0.85}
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
      </View>

      <View style={styles.body}>
        <View style={styles.topContent}>
          <StatusBadge domain="product" value={product?.status} />
          <Text style={styles.title} numberOfLines={2}>
            {product?.title ?? 'Chưa có tiêu đề'}
          </Text>
        </View>

        <View style={styles.footer}>
          <Text style={styles.metaCategory} numberOfLines={1}>
            {categoryName}
          </Text>
          <Text style={styles.metaCondition} numberOfLines={1}>
            {conditionLabel}
          </Text>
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
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.stone,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  body: {
    flex: 1,
    padding: spacing.md,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topContent: {
    gap: 6,
  },
  title: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
  },
  footer: {
    paddingTop: spacing.sm,
    borderTopWidth: layout.borderWidth,
    borderTopColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  metaCategory: {
    flex: 1,
    fontFamily: fontFamily.sansRegular,
    fontSize: 12,
    color: colors.muted,
  },
  metaCondition: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    color: colors.muted,
    flexShrink: 0,
  },
});

export default ProductCard;

