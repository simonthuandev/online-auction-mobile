import type { Category, Product } from '../../../api/product.api';

/**
 * Mock fixtures strictly aligned with contracts/openapi/product.json
 * for isolated UI preview and defensive testing when backend is offline.
 */
export const MOCK_CATEGORIES: Category[] = [
  {
    id: 'cat-11111111-1111-4111-8111-111111111101',
    name: 'Đồng hồ cổ',
    description: 'Đồng hồ cơ sưu tầm và cao cấp',
  },
  {
    id: 'cat-11111111-1111-4111-8111-111111111102',
    name: 'Máy ảnh cơ',
    description: 'Máy ảnh film và ống kính cổ điển',
  },
  {
    id: 'cat-11111111-1111-4111-8111-111111111103',
    name: 'Đồ gốm sứ',
    description: 'Gốm sứ mỹ nghệ và sưu tầm',
  },
  {
    id: 'cat-11111111-1111-4111-8111-111111111104',
    name: 'Nhạc cụ',
    description: 'Nhạc cụ acoustic và sưu tầm',
  },
];

export const MOCK_PRODUCTS: Product[] = [
  {
    id: 'prod-11111111-1111-4111-8111-111111111101',
    sellerId: 'seller-22222222-2222-4222-8222-222222222201',
    categoryId: MOCK_CATEGORIES[0].id,
    category: MOCK_CATEGORIES[0],
    title: 'Omega Seamaster 1968 Calibre 565 Vàng 14K',
    description:
      'Hiện vật được bảo quản trong tủ chống ẩm, mặt số nguyên bản, máy cơ tự động hoạt động ổn định.',
    status: 'IN_AUCTION',
    condition: 'LIKE_NEW',
    images: [],
  },
  {
    id: 'prod-11111111-1111-4111-8111-111111111102',
    sellerId: 'seller-22222222-2222-4222-8222-222222222201',
    categoryId: MOCK_CATEGORIES[1].id,
    category: MOCK_CATEGORIES[1],
    title: 'Máy ảnh Leica M3 kèm Lens Summicron',
    description: 'Thân máy cơ nguyên bản, ống kính trong trẻo không mốc rễ.',
    status: 'READY',
    condition: 'USED',
    images: [],
  },
  {
    id: 'prod-11111111-1111-4111-8111-111111111103',
    sellerId: 'seller-22222222-2222-4222-8222-222222222201',
    categoryId: MOCK_CATEGORIES[2].id,
    category: MOCK_CATEGORIES[2],
    title: 'Bình gốm Chu Đậu hoa lam',
    description: 'Bình gốm men rạn vẽ tay tinh xảo, bảo quản nguyên vẹn.',
    status: 'SOLD',
    condition: 'NEW',
    images: [],
  },
];

