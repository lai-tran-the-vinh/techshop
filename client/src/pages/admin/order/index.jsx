import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  EyeOutlined,
  ShoppingCartOutlined,
  EnvironmentOutlined,
  SearchOutlined,
  ReloadOutlined,
  DollarOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Input,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Typography,
  Empty,
  notification,
  Spin,
} from 'antd';
import { BsCartCheck } from 'react-icons/bs';
import OrderDetailsModal from '@/components/admin/order/orderDetailModal';
import CreateOrderModal from '@/components/admin/order/orderCreateModal';

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Chờ xử lý', color: 'orange' },
  { value: 'PROCESSING', label: 'Đang xử lý', color: 'cyan' },
  { value: 'CONFIRMED', label: 'Đã xác nhận', color: 'blue' },
  { value: 'SHIPPING', label: 'Đang giao hàng', color: 'purple' },
  { value: 'DELIVERED', label: 'Đã giao hàng', color: 'green' },
  { value: 'RETURN_REQUESTED', label: 'Yêu cầu trả hàng', color: 'gold' },
  { value: 'CANCELLED', label: 'Đã hủy', color: 'red' },
  { value: 'RETURNED', label: 'Đã trả hàng', color: 'gray' },
];

const PAYMENT_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Đang chờ thanh toán', color: 'orange' },
  { value: 'COMPLETED', label: 'Đã thanh toán', color: 'green' },
  { value: 'FAILED', label: 'Thanh toán thất bại', color: 'red' },
  { value: 'CANCELLED', label: 'Đã hủy', color: 'gray' },
  { value: 'REFUNDED', label: 'Đã hoàn tiền', color: 'blue' },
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
  };
};

const useOrderFilters = (orders) => {
  const [filters, setFilters] = useState({
    branch: '',
    searchText: '',
    dateRange: null,
    status: '',
  });

  const filteredOrders = useMemo(() => {
    let filtered = [...orders];

    if (filters.branch) {
      filtered = filtered.filter((order) =>
        order.items.some(
          (item) => item.branch && item.branch._id === filters.branch,
        ),
      );
    }

    if (filters.searchText) {
      const searchLower = filters.searchText.toLowerCase();
      filtered = filtered.filter(
        (order) =>
          order.buyer?.name?.toLowerCase().includes(searchLower) ||
          order.buyer?.phone?.toLowerCase().includes(searchLower) ||
          order.createdBy?.email?.toLowerCase().includes(searchLower) ||
          order.createdBy?.name?.toLowerCase().includes(searchLower) ||
          order.items.some((item) =>
            item.product?.name?.toLowerCase().includes(searchLower),
          ),
      );
    }

    if (filters.dateRange && filters.dateRange.length === 2) {
      const [startDate, endDate] = filters.dateRange;
      filtered = filtered.filter((order) => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= startDate && orderDate <= endDate;
      });
    }

    if (filters.status) {
      filtered = filtered.filter((order) =>
        order.status.toLowerCase().includes(filters.status.toLowerCase()),
      );
    }

    return filtered;
  }, [orders, filters]);

  return { filters, setFilters, filteredOrders };
};

// Components
const OrderStatistics = ({ orders, filters, branches }) => {
  const stats = useMemo(() => {
    // Lọc đơn hàng không bị hủy - KHÔNG áp dụng bộ lọc trạng thái ở đây
    const validOrders = orders.filter((order) => order.status !== 'CANCELLED');

    let totalOrders, totalRevenue, pendingOrders, unpaidOrders;

    if (filters.branch) {
      // Nếu có bộ lọc chi nhánh, chỉ tính các đơn hàng có sản phẩm từ chi nhánh đó
      const branchOrders = validOrders.filter((order) =>
        order.items.some(
          (item) => item.branch && item.branch._id === filters.branch,
        ),
      );

      totalOrders = branchOrders.length;
      totalRevenue = validOrders.reduce(
        (sum, order) => sum + order.totalPrice,
        0,
      );
      pendingOrders = branchOrders.filter(
        (order) => order.status === 'PENDING',
      ).length;
      unpaidOrders = branchOrders.filter(
        (order) => order.paymentStatus === 'PENDING',
      ).length;
    } else {
      // Nếu không có bộ lọc chi nhánh, tính tất cả đơn hàng
      totalOrders = validOrders.length;
      totalRevenue = validOrders.reduce(
        (sum, order) => sum + order.totalPrice,
        0,
      );
      pendingOrders = validOrders.filter(
        (order) => order.status === 'PENDING',
      ).length;
      unpaidOrders = validOrders.filter(
        (order) => order.paymentStatus === 'PENDING',
      ).length;
    }

    // Tính doanh thu riêng theo chi nhánh nếu có bộ lọc chi nhánh
    let branchRevenue = null;
    let branchName = '';

    if (filters.branch) {
      const selectedBranch = branches.find((b) => b._id === filters.branch);
      branchName = selectedBranch?.name || '';

      // Tính tổng doanh thu từ các item thuộc chi nhánh được chọn
      branchRevenue = validOrders.reduce((sum, order) => {
        const branchItemsValue = order.items
          .filter((item) => item.branch && item.branch._id === filters.branch)
          .reduce((itemSum, item) => itemSum + item.price * item.quantity, 0);

        return sum + branchItemsValue;
      }, 0);
    }

    return {
      totalOrders,
      totalRevenue,
      pendingOrders,
      unpaidOrders,
      branchRevenue,
      branchName,
    };
  }, [orders, filters.branch, branches]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-10 mb-10">
      <Card className="shadow-none!">
        <Statistic
          title={filters.branch ? 'Đơn hàng (Chi nhánh)' : 'Tổng đơn hàng'}
          value={stats.totalOrders}
        />
      </Card>

      <Card className="shadow-none!">
        <Statistic
          title={'Tổng doanh thu'}
          value={stats.totalRevenue}
          formatter={(value) => `${formatCurrency(value)} VND`}
        />
      </Card>

      {filters.branch && stats.branchRevenue !== null && (
        <Card className="shadow-none!">
          <Statistic
            title={`Doanh thu ${stats.branchName}`}
            value={stats.branchRevenue}
            formatter={(value) => `${formatCurrency(value)} VND`}
            valueStyle={{ color: '#52c41a' }}
          />
        </Card>
      )}

      <Card className="shadow-none!">
        <Statistic
          title="Đơn chờ xử lý"
          value={stats.pendingOrders}
          valueStyle={{ color: '#faad14' }}
        />
      </Card>

      <Card className="shadow-none!">
        <Statistic
          title="Chưa thanh toán"
          value={stats.unpaidOrders}
          valueStyle={{ color: '#ff4d4f' }}
        />
      </Card>

      <Card className="shadow-none!">
        <Statistic
          title="Đơn trả hàng"
          value={
            orders.filter(
              (order) =>
                order.isReturned ||
                order.returnStatus === 'requested' ||
                order.status === 'RETURNED',
            ).length
          }
          valueStyle={{ color: '#722ed1' }}
        />
      </Card>
    </div>
  );
};

const OrderFilters = ({ filters, setFilters, branches, onCreateOrder }) => (
  <Card className="mb-10 shadow-none!">
    <div className="flex flex-col lg:flex-row gap-10 items-stretch lg:items-center">
      <div className="w-full lg:flex-1">
        <Input
          className="h-40 w-full"
          placeholder="Tìm kiếm theo tên, SĐT, sản phẩm..."
          prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
          value={filters.searchText}
          onChange={(e) =>
            setFilters({ ...filters, searchText: e.target.value })
          }
          allowClear
        />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:flex lg:w-auto gap-10">
        <Select
          placeholder="Trạng thái"
          className="w-full lg:w-[150px]"
          value={filters.status || undefined}
          onChange={(value) => setFilters({ ...filters, status: value || '' })}
          allowClear
        >
          {STATUS_OPTIONS.map((option) => (
            <Option key={option.value} value={option.value}>
              {option.label}
            </Option>
          ))}
        </Select>
        <Select
          placeholder="Chi nhánh"
          className="w-full lg:w-[150px]"
          value={filters.branch || undefined}
          onChange={(value) => setFilters({ ...filters, branch: value || '' })}
          allowClear
        >
          {branches.map((branch) => (
            <Option key={branch._id} value={branch._id}>
              {branch.name}
            </Option>
          ))}
        </Select>
        <RangePicker
          className="h-40 w-full lg:w-[260px] col-span-2 md:col-span-1"
          placeholder={['Từ ngày', 'Đến ngày']}
          value={filters.dateRange}
          onChange={(dates) => setFilters({ ...filters, dateRange: dates })}
        />
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={onCreateOrder}
          className="w-full lg:w-auto h-40! shadow-none! col-span-2 md:col-span-3 lg:col-span-1"
        >
          Tạo Đơn Tại Quầy
        </Button>
      </div>
    </div>
  </Card>
);

// Main Component
const OrderManagement = () => {
  const queryClient = useQueryClient();
  const { user } = useAppContext();
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    orders,
    branches,
    products,
    productsInInventory,
    initialLoading,
    ordersFetching,
  } = useOrderData();

  const { filters, setFilters, filteredOrders } = useOrderFilters(orders);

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
        description: `Đơn hàng đã được tạo thành công với tổng giá trị ${formatCurrency(total)}.`,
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

  const columns = [
    {
      title: 'Mã đơn hàng',
      dataIndex: '_id',
      key: '_id',
      width: 140,
      render: (text) => (
        <Text code copyable={{ text }}>
          #{text?.slice(-8) || ''}
        </Text>
      ),
    },
    // {
    //   title: 'Người tạo đơn hàng',
    //   dataIndex: 'createdBy',
    //   key: 'createdBy',
    //   width: 180,
    //   render: (_, record) => (
    //     <div>
    //       <div>{record.createdBy?.name || 'Không có'}</div>
    //       <div style={{ fontSize: '12px', color: '#666' }}>
    //         {record.createdBy?.email || ''}
    //       </div>
    //     </div>
    //   ),
    // },
    {
      title: 'Khách hàng',
      key: 'buyer',
      width: 150,
      render: (_, record) => (
        <div>
          <div>{record.buyer?.name || 'Không có'}</div>
          <div style={{ fontSize: '12px', color: '#666' }}>
            {record.buyer?.phone || ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Chi nhánh',
      key: 'branch',
      width: 120,
      render: (_, record) => (
        <div>
          {record.items
            ?.map((item) => item.branch?.name || 'Không có')
            .filter((name, index, self) => self.indexOf(name) === index)
            .join(', ')}
        </div>
      ),
    },
    {
      title: 'Sản phẩm',
      key: 'items',
      width: 250,
      render: (_, record) => {
        if (!record.items || record.items.length === 0)
          return 'Không có sản phẩm';

        return (
          <div className="flex flex-col gap-6">
            {record.items.map((item, index) => (
              <div
                key={`${item.product?._id}-${item.variant?._id}-${index}`}
                className="px-4 py-8"
              >
                <div className="font-medium">
                  {item.product?.name || 'Không có tên'}
                </div>
                <div className="text-[12px] text-[#666]">
                  <Text code>{item.variant?.name || 'Không có phân loại'}</Text>
                  <Text>{item.variantColor || ''}</Text> x{' '}
                  <Text code>{item.quantity || 0}</Text>
                </div>
              </div>
            ))}
          </div>
        );
      },
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'totalPrice',
      key: 'totalPrice',
      width: 120,
      render: (price) => (
        <Text strong className="text-[#1890ff]!">
          {formatCurrency(price || 0)}
        </Text>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (_, record) => {
        const statusOption = STATUS_OPTIONS.find(
          (opt) => opt.value === record.status,
        );
        const hasReturnRequest =
          record.isReturned || record.returnStatus === 'requested';

        return (
          <div>
            <Text color={statusOption?.color || 'default'}>
              {statusOption?.label || record.status}
            </Text>
            {hasReturnRequest && (
              <div className="text-[12px] text-[#fa8c16] mt-2">
                Có yêu cầu trả hàng
              </div>
            )}
          </div>
        );
      },
    },

    {
      title: 'Thanh toán',
      dataIndex: 'paymentStatus',
      key: 'paymentStatus',
      width: 120,
      render: (paymentStatus) => {
        const statusOption = PAYMENT_STATUS_OPTIONS.find(
          (opt) => opt.value === paymentStatus,
        );
        return (
          <Text color={statusOption?.color || 'default'}>
            {statusOption?.label || paymentStatus}
          </Text>
        );
      },
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 80,
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => showOrderDetails(record)}
            title="Xem chi tiết"
          />
        </Space>
      ),
    },
  ];

  if (initialLoading) {
    return (
      <div className="w-full h-[calc(100vh-60px)] flex justify-center items-center bg-white">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="p-16 md:p-24">
      <div className="mb-12 lg:mb-16">
        <div className="text-[28px] md:text-[32px] font-semibold text-[#111827]! m-0! leading-tight">
          Quản lý đơn hàng
        </div>
        <div className="text-[14px] md:text-[16px] text-[#6b7280]! mt-2!">
          Quản lý các đơn hàng và thêm đơn hàng mới
        </div>
      </div>

      <OrderStatistics orders={orders} filters={filters} branches={branches} />

      <OrderFilters
        filters={filters}
        setFilters={setFilters}
        branches={branches}
        onCreateOrder={() => setIsCreateModalVisible(true)}
      />

      <Card>
        <Table
          columns={columns}
          dataSource={filteredOrders}
          loading={ordersFetching}
          rowKey="_id"
          pagination={{
            pageSize: 10,
          }}
          scroll={{ x: 1000 }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy đơn hàng nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </Card>

      <OrderDetailsModal
        visible={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        order={activeSelectedOrder}
        onUpdate={handleUpdateOrder}
        onConfirmReturn={handleConfirmReturn}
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
