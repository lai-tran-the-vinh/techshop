import { QueryClient } from '@tanstack/react-query';

export const STALE_TIME = {
  PROVINCES: 30 * 60 * 1000, // 30 phút (tỉnh/thành, xã/phường gần như tĩnh)
  BRANCHES: 10 * 60 * 1000, // 10 phút (danh sách chi nhánh)
  CATALOG: 5 * 60 * 1000, // 5 phút (danh mục, banner, khuyến mãi, bảo hành)
  PRODUCTS: 3 * 60 * 1000, // 3 phút (danh sách SP, chi tiết SP, tìm kiếm, gợi ý)
  REVIEWS: 2 * 60 * 1000, // 2 phút (bình luận & thống kê sao - invalidate khi tạo mới)
  USER_DATA: 2 * 60 * 1000, // 2 phút (hồ sơ cá nhân, đơn hàng)
  ADMIN: 2 * 60 * 1000, // 2 phút (dữ liệu quản trị - invalidate ngay sau thao tác ghi)
  CART: 60 * 1000, // 1 phút (giỏ hàng - invalidate ngay khi thêm/sửa/xóa/đặt hàng)
  STOCK: 0, // Luôn kiểm tra tồn kho real-time ở nền
};

export const queryKeys = {
  // User-facing storefront keys
  branches: ['branches'],
  provinces: ['provinces'],
  communes: (provinceCode) => ['communes', provinceCode],
  homeCategories: ['home', 'categories'],
  homeProducts: ['home', 'products'],
  homeBanners: ['home', 'banners'],
  recommendations: (userId) => ['recommendations', userId || 'popular'],
  productRecommendations: (productId) => [
    'recommendations',
    'product',
    productId,
  ],
  category: (id) => ['category', id],
  categoryProducts: (id, page, brandKey) => [
    'category-products',
    id,
    page,
    brandKey,
  ],
  search: (query) => ['search', (query || '').trim().toLowerCase()],
  product: (id) => ['product', id],
  productStats: (id) => ['product', 'stats', id],
  productReviewsPrefix: (id) => ['product', 'reviews', id],
  productReviews: (id, page, pageSize) => [
    'product',
    'reviews',
    id,
    page,
    pageSize,
  ],
  promotions: (categoryId) => ['promotions', categoryId],
  warranties: (categoryId) => ['warranties', categoryId],
  stock: (productId, variantId) => ['stock', productId, variantId],
  cart: (userId) => ['cart', userId || 'guest'],
  userProfile: (userId) => ['user', userId],
  orders: (userId) => ['orders', userId],

  // Admin portal keys
  admin: {
    all: ['admin'],
    dashboard: (branchId, period, rangeKey) => [
      'admin',
      'dashboard',
      branchId || 'all',
      period || 'all',
      rangeKey || '',
    ],
    dashboardPrefix: ['admin', 'dashboard'],
    products: (params = {}) => ['admin', 'products', params],
    productsPrefix: ['admin', 'products'],
    productDetail: (id) => ['admin', 'product', id],
    categories: ['admin', 'categories'],
    brands: ['admin', 'brands'],
    branches: ['admin', 'branches'],
    banners: ['admin', 'banners'],
    orders: (params = {}) => ['admin', 'orders', params],
    ordersPrefix: ['admin', 'orders'],
    warehouses: (branchId) => ['admin', 'warehouses', branchId || 'all'],
    warehousesPrefix: ['admin', 'warehouses'],
    warehouseMovements: (type, params = {}) => [
      'admin',
      'warehouse-movements',
      type,
      params,
    ],
    warehouseMovementsPrefix: (type) =>
      type
        ? ['admin', 'warehouse-movements', type]
        : ['admin', 'warehouse-movements'],
    transfers: ['admin', 'transfers'],
    users: (params = {}) => ['admin', 'users', params],
    usersPrefix: ['admin', 'users'],
    roles: ['admin', 'roles'],
    permissions: ['admin', 'permissions'],
    promotions: ['admin', 'promotions'],
    warranties: ['admin', 'warranties'],
  },
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_TIME.PRODUCTS,
      gcTime: 10 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * Xóa toàn bộ query cache gắn với tài khoản hiện tại khi đăng nhập / đăng xuất
 * để tránh rò rỉ dữ liệu giữa các tài khoản.
 */
export function clearUserQueries() {
  queryClient.removeQueries({ queryKey: ['cart'] });
  queryClient.removeQueries({ queryKey: ['orders'] });
  queryClient.removeQueries({ queryKey: ['user'] });
  queryClient.removeQueries({ queryKey: ['recommendations'] });
  queryClient.removeQueries({ queryKey: ['stock'] });
  queryClient.removeQueries({ queryKey: ['admin'] });
}
