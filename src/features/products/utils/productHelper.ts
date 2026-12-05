import type {
  Category,
  Product,
  ProductCondition,
  ProductImage,
  ProductStatus,
} from '../../../api/product.api';

/**
 * Returns the primary product image URL, falling back to the first valid image or null.
 */
export function getPrimaryProductImage(
  product: Pick<Product, 'images'> | null | undefined
): string | null {
  const images = Array.isArray(product?.images) ? product.images : [];
  if (images.length === 0) {
    return null;
  }

  const primary = images.find((img) => img?.isPrimary && typeof img.url === 'string' && img.url.trim());
  if (primary) {
    return primary.url.trim();
  }

  const firstValid = images.find((img) => typeof img?.url === 'string' && img.url.trim());
  return firstValid ? firstValid.url.trim() : null;
}

/**
 * Returns valid product images with the primary image placed first for carousel display.
 */
export function getOrderedProductImages(
  product: Pick<Product, 'images'> | null | undefined
): ProductImage[] {
  const images = Array.isArray(product?.images) ? product.images : [];
  const valid = images.filter((img) => typeof img?.url === 'string' && img.url.trim().length > 0);

  const primary = valid.filter((img) => img.isPrimary);
  const others = valid.filter((img) => !img.isPrimary);
  return [...primary, ...others];
}

const CONDITION_LABELS: Record<ProductCondition, string> = {
  NEW: 'Mới',
  LIKE_NEW: 'Như mới',
  USED: 'Đã dùng',
};

export function getConditionLabel(condition: string | null | undefined): string {
  if (condition && condition in CONDITION_LABELS) {
    return CONDITION_LABELS[condition as ProductCondition];
  }
  return 'Chưa cập nhật';
}

const STATUS_DESCRIPTIONS: Record<ProductStatus, string> = {
  READY: 'Chưa mở phiên đấu giá',
  RESERVED: 'Đang chuẩn bị mở phiên đấu giá',
  IN_AUCTION: 'Đang có phiên đấu giá trực tiếp',
  SOLD: 'Sản phẩm đã được đấu giá thành công',
  DRAFT: 'Sản phẩm đang ở trạng thái bản nháp',
};

export function getProductStatusDescription(status: string | null | undefined): string {
  if (status && status in STATUS_DESCRIPTIONS) {
    return STATUS_DESCRIPTIONS[status as ProductStatus];
  }
  return 'Đang cập nhật trạng thái';
}

export function resolveProductCategoryName(
  product: Pick<Product, 'category' | 'categoryId'> | null | undefined,
  categoryMap?: Record<string, Category>
): string {
  const directName = product?.category?.name?.trim();
  if (directName) {
    return directName;
  }
  const mappedName = product?.categoryId ? categoryMap?.[product.categoryId]?.name?.trim() : undefined;
  if (mappedName) {
    return mappedName;
  }
  return 'Chưa phân loại';
}

export function formatShortProductId(id: string | null | undefined): string {
  if (!id || typeof id !== 'string') {
    return '#N/A';
  }
  const trimmed = id.trim();
  if (trimmed.length <= 12) {
    return `#${trimmed.toUpperCase()}`;
  }
  return `#${trimmed.slice(0, 8).toUpperCase()}`;
}

