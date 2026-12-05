import type { AuthUser } from '../../../api/auth.api';

/**
 * Mock user fixtures matching contracts/openapi/auth.json
 * for isolated UI preview and defensive testing.
 */
export const MOCK_AUTH_USER: AuthUser = {
  id: '22222222-2222-4222-8222-222222222201',
  email: 'bidder@auction.test',
  name: 'Nguyễn Văn A',
  role: 'USER',
  avatarUrl: null,
  isActive: true,
};

export const MOCK_SELLER_USER: AuthUser = {
  id: '22222222-2222-4222-8222-222222222202',
  email: 'seller@auction.test',
  name: 'Trần Thị B',
  role: 'SELLER',
  avatarUrl: null,
  isActive: true,
};

