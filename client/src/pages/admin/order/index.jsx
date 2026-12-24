import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useAppContext } from '@/contexts';
import { formatCurrency } from '@/helpers';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import {
  callCreateOrder,
  callFetchBranches,
  callFetchOrders,
  callFetchProducts,
  callUpdateOrder,
} from '@/services/apis';
import Inventory from '@/services/inventories';
import Products from '@/services/products';
import {
  HiOutlineEye,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlinePlus,
  HiOutlineClipboardDocument,
  HiOutlineCheck,
  HiOutlineShoppingBag,
  HiOutlineWallet,
  HiOutlineClock,
  HiOutlineCreditCard,
  HiOutlineBuildingStorefront,
  HiOutlineXMark,
  HiOutlinePhoto,
  HiOutlineChevronDown,
  HiOutlineCalendarDays,
  HiOutlineQueueList,
  HiOutlineTableCells,
} from 'react-icons/hi2';
import {
  Button,
  DatePicker,
  Input,
  Pagination,
  Select,
  Table,
  Empty,
  notification,
  Spin,
  Tooltip,
} from 'antd';
import { OrderCard } from '@/components/orders';
import OrderDetailsModal from '@/components/admin/order/orderDetailModal';
import CreateOrderModal from '@/components/admin/order/orderCreateModal';
import {
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  formatOrderItemMeta,
  getOrderBranches,
  getOrderItemThumbnail,
  groupOrderItems,
  isOrderReturned,
} from '@/utils/orderHelpers';
import '@/styles/admin-order.css';

const { Option } = Select;
const { RangePicker } = DatePicker;

const ADMIN_VIEW_MODE_STORAGE_KEY = 'admin_orders_view_mode';

const ADMIN_PAYMENT_METHOD_LABELS = {
  cod: 'Thanh toán khi nhận hàng',
  vnpay: 'VNPay',
  momo: 'Ví MoMo',
  cash: 'Tiền mặt',
  bank: 'Chuyển khoản',
  bank_transfer: 'Chuyển khoản',
};

const STATUS_TABS = [
  { key: '', label: 'Tất cả' },
  { key: 'PENDING', label: 'Chờ xử lý' },
  { key: 'PROCESSING', label: 'Đang xử lý' },
  { key: 'CONFIRMED', label: 'Đã xác nhận' },
  { key: 'SHIPPING', label: 'Đang giao' },
  { key: 'DELIVERED', label: 'Đã giao' },
  { key: 'RETURNED_GROUP', label: 'Trả hàng' },
  { key: 'CANCELLED', label: 'Đã hủy' },
];

const useOrderData = () => {
  const { user } = useAppContext();

  useEffect(() => {
    document.title = 'Quản lý đơn hàng';
  }, []);

  const {
    data: orders = [],
    isLoading: ordersLoading,
    isFetching: ordersFetching,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: queryKeys.admin.orders(),
    queryFn: async () => {
      const res = await callFetchOrders();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: branches = [], isLoading: branchesLoading } = useQuery({
    queryKey: queryKeys.admin.branches,
    queryFn: async () => {
      const res = await callFetchBranches();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: products = [] } = useQuery({
    queryKey: queryKeys.admin.products({ all: true }),
    queryFn: async () => {
      const res = await callFetchProducts();
      return res?.data?.data?.result || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: allInventory = [] } = useQuery({
    queryKey: queryKeys.admin.warehouses('all'),
    queryFn: async () => {
      const res = await Inventory.getAll();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const productsInInventory = useMemo(() => {
    if (!user?.branch) return [];
    return allInventory.filter(
      (item) => item.branch && item.branch._id === user.branch,
    );
  }, [allInventory, user?.branch]);

  return {
    orders,
    branches,
    products,
    productsInInventory,
    initialLoading: ordersLoading || branchesLoading,
    ordersFetching,
    refetchOrders,
  };
};

const useOrderFilters = (orders) => {
  const [filters, setFilters] = useState({
    branch: '',
    searchText: '',
    dateRange: null,
    status: '',
  });

  const baseFilteredOrders = useMemo(() => {
    let filtered = orders;

    if (filters.branch) {
      filtered = filtered.filter((order) =>
        order.items?.some(
          (item) => item.branch && item.branch._id === filters.branch,
        ),
      );
    }

    if (filters.searchText) {
      const searchLower = filters.searchText.trim().toLowerCase();
      filtered = filtered.filter(
        (order) =>
          order._id?.toLowerCase().includes(searchLower) ||
          order.buyer?.name?.toLowerCase().includes(searchLower) ||
          order.buyer?.phone?.toLowerCase().includes(searchLower) ||
          order.createdBy?.email?.toLowerCase().includes(searchLower) ||
          order.createdBy?.name?.toLowerCase().includes(searchLower) ||
          order.items?.some((item) =>
            item.product?.name?.toLowerCase().includes(searchLower),
          ),
      );
    }

    if (filters.dateRange && filters.dateRange.length === 2) {
      const startMs = dayjs(filters.dateRange[0]).startOf('day').valueOf();
      const endMs = dayjs(filters.dateRange[1]).endOf('day').valueOf();
      filtered = filtered.filter((order) => {
        const orderMs = new Date(order.createdAt).getTime();
        return orderMs >= startMs && orderMs <= endMs;
      });
    }

    return filtered;
  }, [orders, filters.branch, filters.searchText, filters.dateRange]);

  const statusCounts = useMemo(() => {
    const counts = {
      '': baseFilteredOrders.length,
      PENDING: 0,
      PROCESSING: 0,
      CONFIRMED: 0,
      SHIPPING: 0,
      DELIVERED: 0,
      RETURNED_GROUP: 0,
      CANCELLED: 0,
    };

    baseFilteredOrders.forEach((order) => {
      if (counts[order.status] !== undefined) {
        counts[order.status] += 1;
      }
      if (isOrderReturned(order)) {
        counts.RETURNED_GROUP += 1;
      }
    });

    return counts;
  }, [baseFilteredOrders]);

  const filteredOrders = useMemo(() => {
    if (!filters.status) return baseFilteredOrders;
    if (filters.status === 'RETURNED_GROUP') {
      return baseFilteredOrders.filter(isOrderReturned);
    }
    return baseFilteredOrders.filter((order) => order.status === filters.status);
  }, [baseFilteredOrders, filters.status]);

  return { filters, setFilters, filteredOrders, statusCounts };
};

const OrderStatistics = ({ orders, filters, branches, onSelectStatus }) => {
  const stats = useMemo(() => {
    const validOrders = orders.filter((order) => order.status !== 'CANCELLED');

    const scopedOrders = filters.branch
      ? validOrders.filter((order) =>
          order.items?.some(
            (item) => item.branch && item.branch._id === filters.branch,
          ),
        )
      : validOrders;

    const totalOrders = scopedOrders.length;
    const totalRevenue = validOrders.reduce(
      (sum, order) => sum + (order.totalPrice || 0),
      0,
    );
    const pendingOrders = scopedOrders.filter(
      (order) => order.status === 'PENDING',
    ).length;
    const unpaidOrders = scopedOrders.filter(
      (order) => order.paymentStatus === 'PENDING',
    ).length;
    const returnedOrders = (
      filters.branch
        ? orders.filter((order) =>
            order.items?.some(
              (item) => item.branch && item.branch._id === filters.branch,
            ),
          )
        : orders
    ).filter(isOrderReturned).length;

    let branchRevenue = null;
    let branchName = '';

    if (filters.branch) {
      const selectedBranch = branches.find((b) => b._id === filters.branch);
      branchName = selectedBranch?.name || '';
      branchRevenue = validOrders.reduce((sum, order) => {
        const branchItemsValue = (order.items || [])
          .filter((item) => item.branch && item.branch._id === filters.branch)
          .reduce(
            (itemSum, item) => itemSum + (item.price || 0) * (item.quantity || 0),
            0,
          );
        return sum + branchItemsValue;
      }, 0);
    }

    return {
      totalOrders,
      totalRevenue,
      pendingOrders,
      unpaidOrders,
      returnedOrders,
      branchRevenue,
      branchName,
    };
  }, [orders, filters.branch, branches]);

  const hasBranchCard = Boolean(filters.branch && stats.branchRevenue !== null);

  return (
    <div className={`ao-kpi-grid${hasBranchCard ? ' has-branch' : ''}`}>
      <div
        className="ao-kpi-card is-clickable"
        onClick={() => onSelectStatus('')}
        role="button"
        tabIndex={0}
      >
        <div className="ao-kpi-top">
          <span className="ao-kpi-label">
            {filters.branch ? 'Đơn hàng chi nhánh' : 'Tổng đơn hợp lệ'}
          </span>
          <span className="ao-kpi-icon slate">
            <HiOutlineShoppingBag size={17} />
          </span>
        </div>
        <div className="ao-kpi-body">
          <div className="ao-kpi-value">
            {stats.totalOrders.toLocaleString('vi-VN')}
          </div>
          <span className="ao-kpi-caption">Không tính đơn đã hủy</span>
        </div>
      </div>

      <div className="ao-kpi-card">
        <div className="ao-kpi-top">
          <span className="ao-kpi-label">Tổng doanh thu</span>
          <span className="ao-kpi-icon emerald">
            <HiOutlineWallet size={17} />
          </span>
        </div>
        <div className="ao-kpi-body">
          <Tooltip title={`${formatCurrency(stats.totalRevenue)} VNĐ`}>
            <div className="ao-kpi-value emerald">
              {formatCurrency(stats.totalRevenue)}₫
            </div>
          </Tooltip>
          <span className="ao-kpi-caption">Toàn hệ thống</span>
        </div>
      </div>

      {hasBranchCard && (
        <div className="ao-kpi-card">
          <div className="ao-kpi-top">
            <span className="ao-kpi-label">DT {stats.branchName}</span>
            <span className="ao-kpi-icon blue">
              <HiOutlineBuildingStorefront size={17} />
            </span>
          </div>
          <div className="ao-kpi-body">
            <Tooltip title={`${formatCurrency(stats.branchRevenue)} VNĐ`}>
              <div className="ao-kpi-value">
                {formatCurrency(stats.branchRevenue)}₫
              </div>
            </Tooltip>
            <span className="ao-kpi-caption">Theo chi nhánh đang lọc</span>
          </div>
        </div>
      )}

      <div
        className={`ao-kpi-card is-clickable${filters.status === 'PENDING' ? ' is-active' : ''}`}
        onClick={() =>
          onSelectStatus(filters.status === 'PENDING' ? '' : 'PENDING')
        }
        role="button"
        tabIndex={0}
      >
        <div className="ao-kpi-top">
          <span className="ao-kpi-label">Đơn chờ xử lý</span>
          <span className="ao-kpi-icon amber">
            <HiOutlineClock size={17} />
          </span>
        </div>
        <div className="ao-kpi-body">
          <div className="ao-kpi-value">
            {stats.pendingOrders.toLocaleString('vi-VN')}
          </div>
          <span className="ao-kpi-caption">Cần xác nhận sớm</span>
        </div>
      </div>

      <div className="ao-kpi-card">
        <div className="ao-kpi-top">
          <span className="ao-kpi-label">Chưa thanh toán</span>
          <span className="ao-kpi-icon rose">
            <HiOutlineCreditCard size={17} />
          </span>
        </div>
        <div className="ao-kpi-body">
          <div className="ao-kpi-value">
            {stats.unpaidOrders.toLocaleString('vi-VN')}
          </div>
          <span className="ao-kpi-caption">Đang chờ thu tiền</span>
        </div>
      </div>

      <div
        className={`ao-kpi-card is-clickable${filters.status === 'RETURNED_GROUP' ? ' is-active' : ''}`}
        onClick={() =>
          onSelectStatus(
            filters.status === 'RETURNED_GROUP' ? '' : 'RETURNED_GROUP',
          )
        }
        role="button"
        tabIndex={0}
      >
        <div className="ao-kpi-top">
          <span className="ao-kpi-label">Đơn trả hàng</span>
          <span className="ao-kpi-icon violet">
            <HiOutlineArrowPath size={17} />
          </span>
        </div>
        <div className="ao-kpi-body">
          <div className="ao-kpi-value">
            {stats.returnedOrders.toLocaleString('vi-VN')}
          </div>
          <span className="ao-kpi-caption">Yêu cầu & đã hoàn</span>
        </div>
      </div>
    </div>
  );
};

// Main Component
const OrderManagement = () => {
  const queryClient = useQueryClient();
  const { user, message } = useAppContext();
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem(ADMIN_VIEW_MODE_STORAGE_KEY);
      return saved === 'table' || saved === 'list' ? saved : 'list';
    } catch {
      return 'list';
    }
  });
  const [listPage, setListPage] = useState(1);
  const [listPageSize, setListPageSize] = useState(10);

  const handleViewModeChange = useCallback((mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(ADMIN_VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const {
    orders,
    branches,
    products,
    productsInInventory,
    initialLoading,
    ordersFetching,
    refetchOrders,
  } = useOrderData();

  const { filters, setFilters, filteredOrders, statusCounts } =
    useOrderFilters(orders);

  useEffect(() => {
    setListPage(1);
  }, [filters.branch, filters.searchText, filters.dateRange, filters.status]);

  const paginatedListOrders = useMemo(() => {
    const start = (listPage - 1) * listPageSize;
    return filteredOrders.slice(start, start + listPageSize);
  }, [filteredOrders, listPage, listPageSize]);

  const productsMap = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      if (p?._id) map.set(p._id, p);
    });
    return map;
  }, [products]);

  const resolveOrderItemThumbnail = useCallback(
    (item) => getOrderItemThumbnail(item, productsMap),
    [productsMap],
  );

  const activeSelectedOrder = useMemo(() => {
    if (!selectedOrder?._id) return selectedOrder;
    return orders.find((o) => o._id === selectedOrder._id) || selectedOrder;
  }, [orders, selectedOrder]);

  const invalidateOrderRelatedCaches = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.ordersPrefix });
    queryClient.invalidateQueries({
      queryKey: queryKeys.admin.dashboardPrefix,
    });
    queryClient.invalidateQueries({
      queryKey: queryKeys.admin.warehousesPrefix,
    });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['stock'] });
  }, [queryClient]);

  const showOrderDetails = useCallback((order) => {
    setSelectedOrder(order);
    setIsModalVisible(true);
  }, []);

  const handleCopyOrderId = useCallback(
    async (id) => {
      try {
        await navigator.clipboard.writeText(id);
        setCopiedId(id);
        setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
        }, 1500);
      } catch {
        message.error('Không thể sao chép mã đơn hàng');
      }
    },
    [message],
  );

  const handleCreateOrderSubmit = async (orderData) => {
    setSubmitting(true);

    const submitData = {
      buyer: {
        name: orderData.name,
        phone: orderData.phone,
      },
      recipient: {
        name: orderData.name,
        phone: orderData.phone,
        address: `Nhận tại quầy, ${branches.find((b) => b._id === user?.branch)?.name || 'Chi nhánh'}`,
      },
      items: orderData.items.map((item) => ({
        product: item.product,
        variant: item.variant,
        variantColor: item.variantColor,
        quantity: item.quantity,
        price: item.price,
        branch: orderData.branch,
      })),
      paymentMethod: orderData.paymentMethod,
    };

    try {
      await callCreateOrder(submitData);
      setIsCreateModalVisible(false);

      const total = orderData.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
      );

      notification.success({
        message: 'Tạo đơn hàng thành công',
        description: `Đơn hàng đã được tạo thành công với tổng giá trị ${formatCurrency(total)}₫.`,
        duration: 4.5,
      });

      invalidateOrderRelatedCaches();
    } catch (err) {
      console.error('Create order error:', err);

      if (err.response?.status === 404) {
        notification.error({
          message: 'Không đủ hàng trong kho',
          description:
            'Một hoặc nhiều sản phẩm trong đơn hàng không đủ số lượng tồn kho.',
          duration: 5,
        });
      } else {
        notification.error({
          message: 'Lỗi tạo đơn hàng',
          description:
            err.response?.data?.message ||
            'Đã xảy ra lỗi không xác định khi tạo đơn hàng.',
          duration: 5,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateOrder = async (orderId, data) => {
    try {
      setSubmitting(true);
      await callUpdateOrder(orderId, data);
      invalidateOrderRelatedCaches();
      setIsModalVisible(false);

      notification.success({
        message: 'Cập nhật đơn hàng thành công',
        description: 'Thông tin đơn hàng đã được cập nhật và lưu vào hệ thống.',
        duration: 4,
      });
    } catch (error) {
      console.error('Failed to update order:', error);
      notification.error({
        message: 'Cập nhật đơn hàng thất bại',
        description:
          error.response?.data?.message ||
          'Đã xảy ra lỗi khi cập nhật đơn hàng.',
        duration: 4,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReturn = async (status) => {
    try {
      setSubmitting(true);
      await Products.confirmReturn(selectedOrder._id, status);
      invalidateOrderRelatedCaches();

      notification.success({
        message: 'Cập nhật đơn hàng thành công',
        description: 'Thông tin đơn hàng đã được cập nhật và lưu vào hệ thống.',
        duration: 4,
      });
    } catch (error) {
      console.error('Failed to confirm return:', error);
      notification.error({
        message: 'Cập nhật đơn hàng thất bại',
        description:
          error.response?.data?.message ||
          'Đã xảy ra lỗi khi cập nhật đơn hàng.',
        duration: 4,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const hasActiveFilters = Boolean(
    filters.searchText || filters.branch || filters.dateRange || filters.status,
  );

  const handleClearFilters = () => {
    setFilters({
      branch: '',
      searchText: '',
      dateRange: null,
      status: '',
    });
  };

  const columns = useMemo(
    () => [
      {
        title: 'Mã đơn',
        dataIndex: '_id',
        key: '_id',
        width: 150,
        render: (id, record) => (
          <div className="ao-order-id-cell">
            <div className="ao-order-code-row">
              <span className="ao-order-code">
                #{(id || '').slice(-8).toUpperCase()}
              </span>
              <Tooltip title={copiedId === id ? 'Đã sao chép' : 'Sao chép mã'}>
                <button
                  type="button"
                  className="ao-copy-btn"
                  onClick={() => handleCopyOrderId(id)}
                >
                  {copiedId === id ? (
                    <HiOutlineCheck size={14} style={{ color: '#059669' }} />
                  ) : (
                    <HiOutlineClipboardDocument size={14} />
                  )}
                </button>
              </Tooltip>
            </div>
            <span className="ao-order-date">
              {record.createdAt
                ? dayjs(record.createdAt).format('DD/MM/YYYY · HH:mm')
                : '—'}
            </span>
          </div>
        ),
      },
      {
        title: 'Khách hàng',
        key: 'buyer',
        width: 170,
        render: (_, record) => (
          <div className="ao-customer-cell">
            <span className="ao-customer-name">
              {record.buyer?.name || 'Khách lẻ'}
            </span>
            <span className="ao-customer-phone">
              {record.buyer?.phone || '—'}
            </span>
          </div>
        ),
      },
      {
        title: 'Sản phẩm',
        key: 'items',
        width: 290,
        render: (_, record) => {
          const items = groupOrderItems(record.items || []);
          if (items.length === 0) {
            return <span className="ao-branch-text">Không có sản phẩm</span>;
          }

          const visibleItems = items.slice(0, 2);
          const extraCount = items.length - visibleItems.length;

          return (
            <div className="ao-items-list">
              {visibleItems.map((item, index) => {
                const thumb = resolveOrderItemThumbnail(item);
                const meta = formatOrderItemMeta(item) || 'Mặc định';
                return (
                  <div
                    key={`${item.product?._id}-${item.variant?._id}-${index}`}
                    className="ao-item-row"
                  >
                    <div className="ao-item-thumb">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.product?.name || 'Sản phẩm'}
                        />
                      ) : (
                        <HiOutlinePhoto
                          size={16}
                          className="ao-item-thumb-placeholder"
                        />
                      )}
                    </div>
                    <div className="ao-item-info">
                      <span
                        className="ao-item-name"
                        title={item.product?.name || ''}
                      >
                        {item.product?.name || 'Sản phẩm'}
                      </span>
                      <div className="ao-item-meta">
                        <span className="ao-item-variant" title={meta}>
                          {meta}
                        </span>
                        <span className="ao-item-qty">
                          ×{item.quantity || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
              {extraCount > 0 && (
                <span className="ao-items-more">
                  +{extraCount} sản phẩm khác
                </span>
              )}
            </div>
          );
        },
      },
      {
        title: 'Chi nhánh',
        key: 'branch',
        width: 145,
        render: (_, record) => {
          const names = getOrderBranches(record);
          return (
            <span className="ao-branch-text">
              {names.length > 0 ? names.join(', ') : '—'}
            </span>
          );
        },
      },
      {
        title: 'Tổng tiền',
        dataIndex: 'totalPrice',
        key: 'totalPrice',
        width: 135,
        align: 'right',
        render: (price) => (
          <span className="ao-price">{formatCurrency(price || 0)}₫</span>
        ),
      },
      {
        title: 'Trạng thái',
        dataIndex: 'status',
        key: 'status',
        width: 145,
        render: (_, record) => {
          const meta = ORDER_STATUS_META[record.status] || {
            label: record.status || 'Không xác định',
            tone: 'slate',
          };
          const hasReturnRequest =
            record.isReturned || record.returnStatus === 'requested';

          return (
            <div className="ao-status-wrap">
              <span className={`ao-pill ${meta.tone}`}>
                <span className="ao-pill-dot" />
                {meta.label}
              </span>
              {hasReturnRequest && record.status !== 'RETURNED' && (
                <span className="ao-return-flag">Có yêu cầu trả hàng</span>
              )}
            </div>
          );
        },
      },
      {
        title: 'Thanh toán',
        dataIndex: 'paymentStatus',
        key: 'paymentStatus',
        width: 165,
        render: (paymentStatus, record) => {
          const meta = PAYMENT_STATUS_META[paymentStatus] || {
            label: paymentStatus || '—',
            tone: 'slate',
          };
          const methodLabel =
            ADMIN_PAYMENT_METHOD_LABELS[record.paymentMethod?.toLowerCase()] ||
            record.paymentMethod ||
            '';

          return (
            <div className="ao-payment-cell">
              <span className={`ao-payment-status ${meta.tone}`}>
                <span className="ao-payment-dot" />
                {meta.label}
              </span>
              {methodLabel && (
                <span className="ao-payment-method">{methodLabel}</span>
              )}
            </div>
          );
        },
      },
      {
        title: 'Thao tác',
        key: 'actions',
        width: 108,
        align: 'center',
        render: (_, record) => (
          <Button
            className="ao-btn-detail"
            icon={<HiOutlineEye size={15} />}
            onClick={() => showOrderDetails(record)}
          >
            Chi tiết
          </Button>
        ),
      },
    ],
    [copiedId, handleCopyOrderId, resolveOrderItemThumbnail, showOrderDetails],
  );

  if (initialLoading) {
    return (
      <div className="w-full h-[calc(100vh-120px)] flex justify-center items-center bg-white">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="ao-page">
      {/* Header */}
      <div className="ao-header">
        <div className="ao-header-left">
          <h1 className="ao-title">Quản lý đơn hàng</h1>
          <p className="ao-subtitle">
            Theo dõi trạng thái, xử lý giao hàng và tạo đơn trực tiếp tại quầy
          </p>
        </div>

        <div className="ao-header-actions">
          <Button
            className="ao-btn-refresh"
            icon={
              <HiOutlineArrowPath
                size={16}
                className={ordersFetching ? 'animate-spin' : ''}
              />
            }
            onClick={() => refetchOrders()}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            className="ao-btn-create"
            icon={<HiOutlinePlus size={17} />}
            onClick={() => setIsCreateModalVisible(true)}
          >
            Tạo đơn tại quầy
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <OrderStatistics
        orders={orders}
        filters={filters}
        branches={branches}
        onSelectStatus={(status) =>
          setFilters((prev) => ({ ...prev, status }))
        }
      />

      {/* Main Orders Panel */}
      <div className="ao-panel">
        {/* Status Tabs */}
        <div className="ao-tabs" role="tablist">
          {STATUS_TABS.map((tab) => {
            const isActive = filters.status === tab.key;
            const count = statusCounts[tab.key] ?? 0;
            return (
              <button
                key={tab.key || 'all'}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`ao-tab${isActive ? ' is-active' : ''}`}
                onClick={() =>
                  setFilters((prev) => ({ ...prev, status: tab.key }))
                }
              >
                <span>{tab.label}</span>
                <span className="ao-tab-count">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Filter Toolbar */}
        <div className="ao-toolbar">
          <div className="ao-toolbar-left">
            <Input
              className="ao-search-input"
              placeholder="Tìm mã đơn, tên khách, SĐT, sản phẩm..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={filters.searchText}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, searchText: e.target.value }))
              }
              allowClear
            />

            <Select
              placeholder="Tất cả chi nhánh"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="ao-filter-select"
              value={filters.branch || undefined}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, branch: value || '' }))
              }
              allowClear
            >
              {branches.map((branch) => (
                <Option key={branch._id} value={branch._id}>
                  {branch.name}
                </Option>
              ))}
            </Select>

            <RangePicker
              className="ao-filter-range"
              format="DD/MM/YYYY"
              placeholder={['Từ ngày', 'Đến ngày']}
              suffixIcon={<HiOutlineCalendarDays size={15} />}
              value={filters.dateRange}
              onChange={(dates) =>
                setFilters((prev) => ({ ...prev, dateRange: dates }))
              }
            />
          </div>

          <div className="ao-toolbar-right">
            {hasActiveFilters && (
              <Button
                type="text"
                className="ao-btn-clear"
                icon={<HiOutlineXMark size={15} />}
                onClick={handleClearFilters}
              >
                Xóa lọc
              </Button>
            )}
            <span className="ao-result-count">
              Hiển thị <strong>{filteredOrders.length}</strong> /{' '}
              {orders.length} đơn
            </span>

            <div className="ao-view-switch" role="group" aria-label="Chế độ hiển thị">
              <button
                type="button"
                className={`ao-view-btn${viewMode === 'list' ? ' is-active' : ''}`}
                onClick={() => handleViewModeChange('list')}
                aria-pressed={viewMode === 'list'}
              >
                <HiOutlineQueueList size={15} />
                <span>Danh sách</span>
              </button>
              <button
                type="button"
                className={`ao-view-btn${viewMode === 'table' ? ' is-active' : ''}`}
                onClick={() => handleViewModeChange('table')}
                aria-pressed={viewMode === 'table'}
              >
                <HiOutlineTableCells size={15} />
                <span>Bảng</span>
              </button>
            </div>
          </div>
        </div>

        {/* Orders Content: Card List (default) or Table */}
        {viewMode === 'list' ? (
          <>
            {paginatedListOrders.length === 0 ? (
              <div className="ao-list-empty">
                Không tìm thấy đơn hàng phù hợp
              </div>
            ) : (
              <div className="ao-list-wrap">
                {paginatedListOrders.map((order) => (
                  <OrderCard
                    key={order._id}
                    order={order}
                    getItemThumbnail={resolveOrderItemThumbnail}
                    showCustomer
                    showBranch
                    onCopyId={handleCopyOrderId}
                    isCopied={copiedId === order._id}
                    onViewDetail={showOrderDetails}
                    detailLabel="Xem chi tiết"
                    paymentMethodLabels={ADMIN_PAYMENT_METHOD_LABELS}
                  />
                ))}
              </div>
            )}

            {filteredOrders.length > 0 && (
              <div className="ao-list-pagination">
                <Pagination
                  current={listPage}
                  pageSize={listPageSize}
                  total={filteredOrders.length}
                  showSizeChanger
                  pageSizeOptions={['10', '20', '50']}
                  showTotal={(total, range) =>
                    `${range[0]}–${range[1]} trong ${total} đơn hàng`
                  }
                  onChange={(page, pageSize) => {
                    setListPage(page);
                    setListPageSize(pageSize);
                  }}
                />
              </div>
            )}
          </>
        ) : (
          <Table
            className="ao-table"
            columns={columns}
            dataSource={filteredOrders}
            rowKey="_id"
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: ['10', '20', '50'],
              showTotal: (total, range) =>
                `${range[0]}–${range[1]} trong ${total} đơn hàng`,
            }}
            scroll={{ x: 1120 }}
            locale={{
              emptyText: (
                <Empty
                  description="Không tìm thấy đơn hàng phù hợp"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                />
              ),
            }}
          />
        )}
      </div>

      <OrderDetailsModal
        visible={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        order={activeSelectedOrder}
        onUpdate={handleUpdateOrder}
        onConfirmReturn={handleConfirmReturn}
        getItemThumbnail={resolveOrderItemThumbnail}
        loading={submitting}
      />

      <CreateOrderModal
        visible={isCreateModalVisible}
        onCancel={() => setIsCreateModalVisible(false)}
        onSubmit={handleCreateOrderSubmit}
        loading={submitting}
        products={products}
        branches={branches}
        productsInInventory={productsInInventory}
        user={user}
      />
    </div>
  );
};

export default OrderManagement;
