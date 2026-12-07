import React, { useEffect, useState } from 'react';
import {
  Spin,
  Select,
  Input,
  Modal,
  Steps,
  Table,
  Typography,
  Form,
  Pagination,
} from 'antd';
import {
  IoAddOutline,
  IoBagHandleOutline,
  IoCallOutline,
  IoChevronForward,
  IoCreateOutline,
  IoLocationOutline,
  IoLogOutOutline,
  IoPersonOutline,
  IoReceiptOutline,
  IoStorefrontOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import dayjs from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Products from '@/services/products';
import ProductService from '@services/products';
import Address from '@services/address';
import UserService from '@services/users';
import { useAppContext } from '@/contexts';
import { formatCurrency } from '@/helpers';
import OrderTrackingMap from '@/components/app/ordertrackingmap';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import { getPageState, savePageState } from '@/utils/pageState';
import '@styles/account-info.css';

const ORDER_TABS = [
  { key: 'all', label: 'Tất cả', status: null },
  { key: 'pending', label: 'Chờ xử lý', status: 'PENDING' },
  { key: 'processing', label: 'Đang xử lý', status: 'PROCESSING' },
  { key: 'confirmed', label: 'Đã xác nhận', status: 'CONFIRMED' },
  { key: 'shipping', label: 'Đang giao', status: 'SHIPPING' },
  { key: 'delivered', label: 'Đã giao', status: 'DELIVERED' },
  { key: 'cancelled', label: 'Đã hủy', status: 'CANCELLED' },
  { key: 'returned', label: 'Đã trả hàng', status: 'RETURNED' },
];

const ORDER_STATUS_META = {
  PENDING: { text: 'Chờ xử lý', color: '#b45309', dot: '#f59e0b' },
  PROCESSING: { text: 'Đang xử lý', color: '#0369a1', dot: '#0ea5e9' },
  CONFIRMED: { text: 'Đã xác nhận', color: '#1d4ed8', dot: '#3b82f6' },
  SHIPPING: { text: 'Đang giao hàng', color: '#6d28d9', dot: '#8b5cf6' },
  DELIVERED: { text: 'Đã giao hàng', color: '#15803d', dot: '#22c55e' },
  CANCELLED: { text: 'Đã hủy', color: '#6b7280', dot: '#9ca3af' },
  RETURNED: { text: 'Đã trả hàng', color: '#6b7280', dot: '#9ca3af' },
};

const PAYMENT_METHOD_TEXT = {
  cash: 'Thanh toán khi nhận hàng',
  vnpay: 'Thanh toán qua VNPay',
};

const PAYMENT_STATUS_META = {
  PENDING: { text: 'Chưa thanh toán', color: '#b45309' },
  COMPLETED: { text: 'Đã thanh toán', color: '#15803d' },
  CANCELLED: { text: 'Thanh toán thất bại', color: '#cb1c22' },
  FAILED: { text: 'Thanh toán thất bại', color: '#cb1c22' },
};

const ORDERS_PER_PAGE = 6;

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
};

const getItemImage = (item) => {
  const colorMatch = item?.variant?.color?.find(
    (c) => c.colorName === item?.variantColor,
  );
  return (
    colorMatch?.images?.[0] ||
    item?.variant?.color?.[0]?.images?.[0] ||
    item?.product?.images?.[0] ||
    null
  );
};

const getStatusSteps = (status) => {
  const steps = [
    { title: 'Chờ xử lý' },
    { title: 'Đang xử lý' },
    { title: 'Đã xác nhận' },
    { title: 'Đang vận chuyển' },
    { title: 'Đã giao hàng' },
  ];

  const stepIndex = {
    PENDING: 0,
    PROCESSING: 1,
    CONFIRMED: 2,
    SHIPPING: 3,
    DELIVERED: 4,
  };

  return { steps, current: stepIndex[status] ?? 0 };
};

const AccountInfoPage = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const queryClient = useQueryClient();
  const { user, message, logout } = useAppContext();

  const initialSaved =
    navigationType === 'POP' ? getPageState(location.key) : null;

  const { data: provinces = [] } = useQuery({
    queryKey: queryKeys.provinces,
    queryFn: async () => (await Address.getAllProvinces()) || [],
    staleTime: STALE_TIME.PROVINCES,
  });

  const { data: userInfo = null, isPending: isUserPending } = useQuery({
    queryKey: queryKeys.userProfile(user?._id),
    queryFn: async () => {
      const response = await UserService.get(user._id);
      if (response.status === 200) {
        return response.data.data;
      }
      if (response.status === 401 || response.status === 403) {
        window.location.reload();
      }
      throw new Error('Lỗi khi lấy thông tin người dùng.');
    },
    enabled: Boolean(user?._id),
    staleTime: STALE_TIME.USER_DATA,
  });

  const { data: orders = [] } = useQuery({
    queryKey: queryKeys.orders(user?._id),
    queryFn: async () => {
      const productService = new ProductService();
      const response = await productService.getAllOrder();
      if (response.status === 200) {
        return response.data.data || [];
      }
      throw new Error('Không thể lấy danh sách đơn hàng.');
    },
    enabled: Boolean(user?._id),
    staleTime: STALE_TIME.USER_DATA,
  });

  const [selectedMenu, setSelectedMenu] = useState(
    () => initialSaved?.selectedMenu ?? 'personal',
  );
  const [activeOrderTab, setActiveOrderTab] = useState(
    () => initialSaved?.activeOrderTab ?? 'all',
  );
  const [orderPage, setOrderPage] = useState(1);

  const [updateUserInfo, setUpdateUserInfo] = useState(() => userInfo);
  const [savingProfile, setSavingProfile] = useState(false);

  const [isAddressModalVisible, setIsAddressModalVisible] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [editingAddressIndex, setEditingAddressIndex] = useState(null);
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [selectedCommune, setSelectedCommune] = useState(null);
  const [communes, setCommunes] = useState([]);

  const [isDeleteAddressModalOpen, setIsDeleteAddressModalOpen] =
    useState(false);
  const [deleteAddressIndex, setDeleteAddressIndex] = useState(null);

  const [isOrderDetailModalOpen, setIsOrderDetailModalOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [isReturned, setIsReturned] = useState(false);
  const [form] = Form.useForm();

  const loading = Boolean(user?._id) && isUserPending;

  useEffect(() => {
    if (userInfo) {
      setUpdateUserInfo(userInfo);
    }
  }, [userInfo]);

  useEffect(() => {
    savePageState(location.key, { selectedMenu, activeOrderTab });
  }, [location.key, selectedMenu, activeOrderTab]);

  useEffect(() => {
    document.title =
      selectedMenu === 'orders'
        ? 'Đơn hàng của tôi | TechShop'
        : 'Thông tin cá nhân | TechShop';
  }, [selectedMenu]);

  useEffect(() => {
    setOrderPage(1);
  }, [activeOrderTab]);

  const fetchCommunes = async (provinceCode) => {
    try {
      const communesData = await queryClient.fetchQuery({
        queryKey: queryKeys.communes(provinceCode),
        queryFn: async () => (await Address.getCommunes(provinceCode)) || [],
        staleTime: STALE_TIME.PROVINCES,
      });
      setCommunes(communesData || []);
      return communesData || [];
    } catch (error) {
      message.error('Không thể tải danh sách quận/huyện');
      return [];
    }
  };

  const refreshUser = async () => {
    if (!user?._id) return;
    await queryClient.invalidateQueries({
      queryKey: queryKeys.userProfile(user._id),
    });
  };

  const refreshOrders = async () => {
    if (!user?._id) return;
    await queryClient.invalidateQueries({
      queryKey: queryKeys.orders(user._id),
    });
  };

  const getAddress = async (addr) => {
    if (!addr) return;
    const provincesData = await queryClient.fetchQuery({
      queryKey: queryKeys.provinces,
      queryFn: async () => (await Address.getAllProvinces()) || [],
      staleTime: STALE_TIME.PROVINCES,
    });
    const parts = addr.addressDetail ? addr.addressDetail.split(', ') : [];
    const editingCommune = parts[0] || '';
    const editingProvince = parts[1] || '';

    const foundProvince = (provincesData || []).find(
      (p) => p.name === editingProvince,
    );
    setSelectedProvince(foundProvince || null);

    if (foundProvince) {
      const communesData = await fetchCommunes(foundProvince.code);
      const foundCommune = (communesData || []).find(
        (c) => c.name === editingCommune,
      );
      setSelectedCommune(foundCommune || null);
    } else {
      setCommunes([]);
      setSelectedCommune(null);
    }
  };

  const updateAccountData = async (
    payload,
    successText = 'Cập nhật thông tin thành công',
  ) => {
    try {
      setSavingProfile(true);
      message.loading({ content: 'Đang cập nhật...', key: 'account-update' });
      const response = await UserService.update(payload);
      if (response.status === 200) {
        await refreshUser();
        message.success({ content: successText, key: 'account-update' });
        setIsAddressModalVisible(false);
        setEditingAddress(null);
        return true;
      }
      throw new Error('Cập nhật thông tin thất bại');
    } catch (error) {
      console.error(error);
      message.error({
        content: 'Cập nhật thông tin thất bại',
        key: 'account-update',
      });
      return false;
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteAddress = async (addressIndex) => {
    const currentAddresses = updateUserInfo?.addresses || [];
    if (!currentAddresses[addressIndex]) return;

    const isDefault = currentAddresses[addressIndex].default;
    const updatedAddresses = currentAddresses.filter(
      (_, idx) => idx !== addressIndex,
    );
    if (isDefault && updatedAddresses.length > 0) {
      updatedAddresses[0] = { ...updatedAddresses[0], default: true };
    }

    await updateAccountData(
      { ...updateUserInfo, addresses: updatedAddresses },
      'Đã xóa địa chỉ',
    );
  };

  const handleSetDefaultAddress = async (index) => {
    const currentAddresses = updateUserInfo?.addresses || [];
    const updatedAddresses = currentAddresses.map((addr, i) => ({
      ...addr,
      default: i === index,
    }));

    await updateAccountData(
      { ...updateUserInfo, addresses: updatedAddresses },
      'Đã cập nhật địa chỉ mặc định',
    );
  };

  const handleSaveAddressModal = async () => {
    if (
      !selectedProvince ||
      !selectedCommune ||
      !editingAddress?.specificAddress?.trim()
    ) {
      return message.warning('Vui lòng điền đầy đủ thông tin địa chỉ');
    }

    const currentAddresses = [...(updateUserInfo?.addresses || [])];
    const newAddress = {
      specificAddress: editingAddress.specificAddress.trim(),
      addressDetail: `${selectedCommune.name}, ${selectedProvince.name}`,
      default:
        editingAddressIndex !== null
          ? Boolean(currentAddresses[editingAddressIndex]?.default)
          : false,
      isDeleted: false,
      deletedAt: null,
    };

    if (editingAddressIndex !== null) {
      currentAddresses[editingAddressIndex] = {
        ...currentAddresses[editingAddressIndex],
        ...newAddress,
      };
    } else {
      currentAddresses.push(newAddress);
    }

    if (!currentAddresses.some((a) => a.default) && currentAddresses.length) {
      currentAddresses[0].default = true;
    }

    const defaultIndex = currentAddresses.findIndex((a) => a.default);
    const normalizedAddresses = currentAddresses.map((a, idx) => ({
      ...a,
      default: idx === defaultIndex,
    }));

    await updateAccountData(
      { ...updateUserInfo, addresses: normalizedAddresses },
      editingAddressIndex !== null
        ? 'Cập nhật địa chỉ thành công'
        : 'Thêm địa chỉ mới thành công',
    );
  };

  const handlePayment = async (paymentInformation) => {
    try {
      message.loading({ content: 'Đang chuyển đến cổng thanh toán...', key: 'pay' });
      const productService = new Products();
      const response = await productService.payment(paymentInformation);
      if (response.status === 201) {
        window.location.href = response.data.data.payUrl;
        return;
      }
      throw new Error('Không thể khởi tạo thanh toán');
    } catch (error) {
      console.error('Đã có lỗi:', error);
      message.error({
        content: 'Không thể tạo liên kết thanh toán',
        key: 'pay',
      });
    }
  };

  const handleCancelOrder = async (orderId) => {
    try {
      message.loading({ content: 'Đang hủy đơn hàng...', key: 'cancel-order' });
      const response = await Products.cancelOrder(orderId);
      if (response.status === 200) {
        queryClient.invalidateQueries({ queryKey: ['stock'] });
        await refreshOrders();
        closeOrderModal();
        message.success({
          content: 'Đã hủy đơn hàng thành công',
          key: 'cancel-order',
        });
      } else {
        throw new Error('Không thể hủy đơn hàng');
      }
    } catch (error) {
      console.error('Lỗi khi hủy đơn hàng:', error);
      message.error({
        content: 'Không thể hủy đơn hàng. Vui lòng thử lại sau.',
        key: 'cancel-order',
      });
    }
  };

  const handleReturnSubmit = async () => {
    if (!selectedOrderId) return;
    try {
      const values = await form.validateFields();
      message.loading({
        content: 'Đang gửi yêu cầu trả hàng...',
        key: 'return-order',
      });
      const response = await Products.requestReturn(selectedOrderId, {
        returnReason: values.returnReason,
      });
      if (response.status === 200) {
        queryClient.invalidateQueries({ queryKey: ['stock'] });
        await refreshOrders();
        closeOrderModal();
        message.success({
          content: 'Đã gửi yêu cầu trả hàng thành công',
          key: 'return-order',
        });
      } else {
        throw new Error('Không thể tạo yêu cầu trả hàng');
      }
    } catch (error) {
      if (error?.errorFields) return;
      console.error('Lỗi khi tạo yêu cầu trả hàng:', error);
      message.error({
        content: 'Không thể tạo yêu cầu trả hàng. Vui lòng thử lại sau.',
        key: 'return-order',
      });
    }
  };

  const openOrderModal = (orderId) => {
    setSelectedOrderId(orderId);
    setIsReturned(false);
    form.resetFields();
    setIsOrderDetailModalOpen(true);
  };

  const closeOrderModal = () => {
    setIsOrderDetailModalOpen(false);
    setSelectedOrderId(null);
    setIsReturned(false);
    form.resetFields();
  };

  const activeTabConfig = ORDER_TABS.find((t) => t.key === activeOrderTab);
  const filteredOrders = (orders || []).filter((order) =>
    activeTabConfig?.status ? order.status === activeTabConfig.status : true,
  );
  const paginatedOrders = filteredOrders.slice(
    (orderPage - 1) * ORDERS_PER_PAGE,
    orderPage * ORDERS_PER_PAGE,
  );

  const selectedOrderData = (orders || []).find(
    (o) => o._id === selectedOrderId,
  );

  const countByTab = (status) => {
    if (!status) return (orders || []).length;
    return (orders || []).filter((o) => o.status === status).length;
  };

  const listProductsColumn = [
    {
      title: 'Sản phẩm',
      dataIndex: 'product',
      key: 'product',
      render: (product, record) => (
        <div className="flex flex-col gap-[2px]">
          <span className="font-medium text-[#111827] text-[13.5px]">
            {product?.name}
          </span>
          <span className="text-[12px] text-gray-500">
            {[record?.variant?.name, record?.variantColor]
              .filter(Boolean)
              .join(' • ')}
          </span>
          {record?.warranty && (
            <span className="text-[12px] text-[#b45309]">
              Bảo hành: {record.warranty.name} (+
              {formatCurrency(record.warrantyPrice || 0)}₫)
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'SL',
      dataIndex: 'quantity',
      key: 'quantity',
      align: 'center',
      width: 64,
    },
    {
      title: 'Đơn giá',
      dataIndex: 'price',
      key: 'price',
      align: 'right',
      render: (price) => (
        <span className="text-[13.5px] text-gray-700">
          {formatCurrency(price || 0)}₫
        </span>
      ),
    },
    {
      title: 'Thành tiền',
      key: 'total',
      align: 'right',
      render: (_, record) => (
        <span className="text-[13.5px] font-semibold text-[#cb1c22]">
          {formatCurrency((record.price || 0) * (record.quantity || 1))}₫
        </span>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="w-full min-h-[calc(100vh-80px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  const displayName = userInfo?.name || user?.name || 'Khách hàng';
  const displayPhone = userInfo?.phone || user?.phone || '';
  const displayEmail = userInfo?.email || user?.email || '';
  const addresses = updateUserInfo?.addresses || [];

  const renderPersonalInfo = () => (
    <div className="flex flex-col gap-[16px]">
      {/* Profile Form Card */}
      <div className="acc-card p-[18px] sm:p-[24px]">
        <div className="pb-[14px] border-b border-gray-100">
          <h1 className="acc-section-title">
            Thông tin cá nhân
          </h1>
          <p className="m-0! mt-[4px]! text-[13px] text-gray-500">
            Cập nhật họ tên và số điện thoại liên hệ cho tài khoản của bạn.
          </p>
        </div>

        <div className="mt-[18px] grid grid-cols-1 md:grid-cols-2 gap-[16px]">
          <div className="flex flex-col gap-[6px]">
            <label
              htmlFor="acc-name"
              className="text-[13.5px] font-medium text-[#374151]"
            >
              Họ và tên
            </label>
            <Input
              id="acc-name"
              className="acc-input"
              placeholder="Nhập họ và tên"
              value={updateUserInfo?.name || ''}
              onChange={(e) =>
                setUpdateUserInfo((prev) => ({
                  ...prev,
                  name: e.target.value,
                }))
              }
            />
          </div>

          <div className="flex flex-col gap-[6px]">
            <label
              htmlFor="acc-phone"
              className="text-[13.5px] font-medium text-[#374151]"
            >
              Số điện thoại
            </label>
            <Input
              id="acc-phone"
              className="acc-input"
              placeholder="Nhập số điện thoại"
              value={updateUserInfo?.phone || ''}
              onChange={(e) =>
                setUpdateUserInfo((prev) => ({
                  ...prev,
                  phone: e.target.value,
                }))
              }
            />
          </div>

          {displayEmail && (
            <div className="flex flex-col gap-[6px] md:col-span-2">
              <label
                htmlFor="acc-email"
                className="text-[13.5px] font-medium text-[#374151]"
              >
                Email tài khoản
              </label>
              <Input
                id="acc-email"
                className="acc-input-readonly"
                value={displayEmail}
                disabled
              />
            </div>
          )}
        </div>

        <div className="mt-[20px] flex justify-end sm:justify-start">
          <button
            type="button"
            disabled={savingProfile}
            onClick={() => updateAccountData(updateUserInfo)}
            className="acc-btn-primary"
          >
            {savingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </div>

      {/* Address Book Card (Separate, un-nested) */}
      <div className="acc-card p-[18px] sm:p-[24px]">
        <div className="pb-[14px] border-b border-gray-100 flex flex-wrap items-center justify-between gap-[10px]">
          <div>
            <h2 className="acc-section-title">
              Sổ địa chỉ
            </h2>
            <p className="m-0! mt-[4px]! text-[13px] text-gray-500">
              Địa chỉ nhận hàng sẽ được điền sẵn khi bạn đặt đơn.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingAddress({
                specificAddress: '',
                addressDetail: '',
                default: false,
                isDeleted: false,
                deletedAt: null,
              });
              setEditingAddressIndex(null);
              setSelectedProvince(null);
              setSelectedCommune(null);
              setCommunes([]);
              setIsAddressModalVisible(true);
            }}
            className="acc-btn-outline-red"
          >
            <IoAddOutline size={17} />
            <span>Thêm địa chỉ mới</span>
          </button>
        </div>

        {addresses.length === 0 ? (
          <div className="py-[32px] px-[16px] flex flex-col items-center justify-center text-center gap-[6px]">
            <IoLocationOutline size={26} className="text-gray-400" />
            <p className="m-0! text-[14px] font-medium text-[#374151]">
              Bạn chưa lưu địa chỉ giao hàng nào
            </p>
            <p className="m-0! text-[13px] text-gray-500">
              Thêm địa chỉ ngay để đặt hàng nhanh hơn ở lần mua sau.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 mt-[4px]">
            {addresses.map((item, index) => (
              <div
                key={`${item.addressDetail}-${item.specificAddress}-${index}`}
                className="py-[14px] flex flex-col sm:flex-row sm:items-center justify-between gap-[10px]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <span className="text-[14px] font-medium text-[#111827] leading-snug">
                      {item.specificAddress}
                    </span>
                    {item.default && (
                      <span className="text-[11.5px] font-medium text-[#cb1c22] border border-[#cb1c22]/40 bg-[#fffafa] px-[7px] py-[1px] rounded-[4px] leading-snug">
                        Mặc định
                      </span>
                    )}
                  </div>
                  <div className="text-[13px] text-gray-500 mt-[3px]">
                    {item.addressDetail}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-[4px] shrink-0">
                  {!item.default && (
                    <button
                      type="button"
                      onClick={() => handleSetDefaultAddress(index)}
                      className="acc-text-action"
                    >
                      Đặt mặc định
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      message.loading({
                        content: 'Đang tải địa chỉ...',
                        key: 'edit-addr',
                      });
                      setEditingAddress(JSON.parse(JSON.stringify(item)));
                      setEditingAddressIndex(index);
                      await getAddress(item);
                      message.destroy('edit-addr');
                      setIsAddressModalVisible(true);
                    }}
                    className="acc-text-action"
                  >
                    <IoCreateOutline size={15} />
                    <span>Sửa</span>
                  </button>

                  {addresses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteAddressIndex(index);
                        setIsDeleteAddressModalOpen(true);
                      }}
                      className="acc-text-action is-danger"
                    >
                      <IoTrashOutline size={15} />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderOrderList = () => (
    <div className="acc-card overflow-hidden">
      <div className="px-[18px] sm:px-[24px] pt-[18px] sm:pt-[22px]">
        <h1 className="acc-section-title">
          Đơn hàng của tôi
        </h1>
      </div>

      {/* Horizontal Scrollable Status Tabs */}
      <div className="acc-order-tabs px-[10px] sm:px-[16px] mt-[8px]">
        {ORDER_TABS.map((tab) => {
          const count = countByTab(tab.status);
          const isActive = activeOrderTab === tab.key;
          return (
            <button
              type="button"
              key={tab.key}
              onClick={() => setActiveOrderTab(tab.key)}
              className={`acc-order-tab ${isActive ? 'is-active' : ''}`}
            >
              <span>{tab.label}</span>
              {count > 0 && (
                <span className="ml-[5px] text-[12px] text-gray-400">
                  ({count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Order Cards List */}
      <div className="p-[14px] sm:p-[20px]">
        {paginatedOrders.length === 0 ? (
          <div className="py-[44px] px-[16px] flex flex-col items-center justify-center text-center gap-[6px]">
            <IoReceiptOutline size={28} className="text-gray-400" />
            <p className="m-0! text-[14.5px] font-medium text-[#374151]">
              Chưa có đơn hàng nào
            </p>
            <p className="m-0! text-[13px] text-gray-500">
              Các đơn hàng bạn đặt sẽ được hiển thị và theo dõi tại đây.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-[12px]">
            {paginatedOrders.map((order) => {
              const statusMeta = ORDER_STATUS_META[order.status] || {
                text: order.status,
                color: '#6b7280',
                dot: '#9ca3af',
              };
              const payStatusMeta = PAYMENT_STATUS_META[order.paymentStatus];
              const canPayNow =
                order.paymentMethod === 'vnpay' &&
                order.status !== 'DELIVERED' &&
                order.status !== 'CANCELLED' &&
                order.paymentStatus !== 'COMPLETED';

              return (
                <div
                  key={order._id}
                  className="rounded-[10px] border border-gray-200 bg-white overflow-hidden"
                >
                  {/* Order Card Header */}
                  <div className="px-[14px] sm:px-[16px] py-[10px] bg-[#fafafa] border-b border-gray-100 flex flex-wrap items-center justify-between gap-[8px]">
                    <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[2px] text-[13px]">
                      <span className="font-semibold text-[#111827]">
                        #{order._id.slice(-8).toUpperCase()}
                      </span>
                      <span className="text-gray-300">•</span>
                      <span className="text-gray-500">
                        {dayjs(order.createdAt).format('DD/MM/YYYY HH:mm')}
                      </span>
                    </div>

                    <span
                      className="acc-status-badge"
                      style={{ color: statusMeta.color }}
                    >
                      <span
                        className="acc-status-dot"
                        style={{ backgroundColor: statusMeta.dot }}
                      />
                      <span>{statusMeta.text}</span>
                    </span>
                  </div>

                  {/* Order Items Preview */}
                  <div className="px-[14px] sm:px-[16px] divide-y divide-gray-100">
                    {(order.items || []).map((item, idx) => {
                      const img = getItemImage(item);
                      return (
                        <div
                          key={item._id || idx}
                          className="py-[12px] flex items-start gap-[12px]"
                        >
                          <div className="w-[54px] h-[54px] rounded-[8px] border border-gray-100 bg-[#fafafa] flex items-center justify-center shrink-0 overflow-hidden p-[3px]">
                            {img ? (
                              <img
                                src={img}
                                alt={item?.product?.name || 'Sản phẩm'}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <IoBagHandleOutline
                                size={20}
                                className="text-gray-300"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="text-[14px] font-medium text-[#111827] leading-snug line-clamp-1">
                              {item?.product?.name || 'Sản phẩm'}
                            </div>
                            <div className="text-[12.5px] text-gray-500 mt-[2px]">
                              {[item?.variant?.name, item?.variantColor]
                                .filter(Boolean)
                                .join(' • ')}
                            </div>
                            {item?.warranty && (
                              <div className="text-[12px] text-[#b45309] mt-[2px]">
                                Bảo hành: {item.warranty.name}
                              </div>
                            )}
                            <div className="text-[12.5px] text-gray-500 mt-[2px]">
                              Số lượng: x{item.quantity}
                            </div>
                          </div>

                          <div className="text-[13.5px] font-semibold text-[#111827] shrink-0">
                            {formatCurrency(
                              (item.price || 0) * (item.quantity || 1),
                            )}
                            ₫
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Order Card Footer */}
                  <div className="px-[14px] sm:px-[16px] py-[11px] bg-[#fafafa]/60 border-t border-gray-100 flex flex-wrap items-center justify-between gap-[10px]">
                    <div className="text-[12.5px] text-gray-500 flex flex-wrap items-center gap-x-[8px] gap-y-[2px]">
                      <span>
                        {PAYMENT_METHOD_TEXT[order.paymentMethod] ||
                          order.paymentMethod}
                      </span>
                      {payStatusMeta && (
                        <>
                          <span className="text-gray-300">•</span>
                          <span
                            className="font-medium"
                            style={{ color: payStatusMeta.color }}
                          >
                            {payStatusMeta.text}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-[10px] ml-auto">
                      <div className="text-[13.5px] text-gray-600">
                        Tổng tiền:{' '}
                        <strong className="text-[15.5px] font-bold text-[#cb1c22]">
                          {formatCurrency(order.totalPrice || 0)}₫
                        </strong>
                      </div>

                      {canPayNow && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePayment({
                              order: order._id,
                              amount: order.totalPrice,
                              description: `Thanh toán đơn hàng ${order._id}`,
                            })
                          }
                          className="acc-btn-primary h-[34px]! px-[14px]! text-[13px]!"
                        >
                          {order.paymentStatus === 'CANCELLED'
                            ? 'Thanh toán lại'
                            : 'Thanh toán ngay'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openOrderModal(order._id)}
                        className="acc-btn-outline h-[34px]! px-[13px]! text-[13px]!"
                      >
                        Xem chi tiết
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {filteredOrders.length > ORDERS_PER_PAGE && (
          <div className="mt-[18px] flex justify-center">
            <Pagination
              current={orderPage}
              pageSize={ORDERS_PER_PAGE}
              total={filteredOrders.length}
              onChange={(p) => setOrderPage(p)}
              showSizeChanger={false}
            />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="acc-page w-full pb-[48px]">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-[6px] text-[13px] text-gray-500 py-[12px] px-[12px] sm:px-0"
      >
        <Link to="/" className="acc-breadcrumb-link">
          Trang chủ
        </Link>
        <IoChevronForward size={13} className="text-gray-400 shrink-0" />
        <span className="text-[#111827] font-medium">
          {selectedMenu === 'orders' ? 'Đơn hàng của tôi' : 'Tài khoản của tôi'}
        </span>
      </nav>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px] items-start">
        {/* Left Sidebar — Single Unified Card */}
        <aside className="lg:col-span-3">
          <div className="acc-card overflow-hidden">
            {/* Compact User Header */}
            <div className="p-[16px] border-b border-gray-100 flex items-center justify-between gap-[12px]">
              <div className="flex items-center gap-[12px] min-w-0">
                <div className="w-[42px] h-[42px] rounded-full bg-[#f3f4f6] border border-gray-200 text-[#374151] font-semibold text-[15px] flex items-center justify-center shrink-0">
                  {getInitials(displayName)}
                </div>
                <div className="min-w-0">
                  <div className="text-[14.5px] font-semibold text-[#111827] truncate leading-snug">
                    {displayName}
                  </div>
                  {(displayPhone || displayEmail) && (
                    <div className="text-[12.5px] text-gray-500 truncate mt-[1px]">
                      {displayPhone || displayEmail}
                    </div>
                  )}
                </div>
              </div>

              {/* Mobile quick logout icon */}
              <button
                type="button"
                onClick={logout}
                aria-label="Đăng xuất"
                className="lg:hidden acc-text-action is-danger shrink-0"
              >
                <IoLogOutOutline size={18} />
              </button>
            </div>

            {/* Navigation Items (Horizontal on mobile, Vertical on desktop) */}
            <div className="p-[8px] flex flex-row lg:flex-col gap-[4px]">
              <button
                type="button"
                onClick={() => setSelectedMenu('personal')}
                className={`acc-nav-item ${
                  selectedMenu === 'personal' ? 'is-active' : ''
                }`}
              >
                <span className="inline-flex items-center gap-[9px]">
                  <IoPersonOutline size={17} />
                  <span>Thông tin cá nhân</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMenu('orders')}
                className={`acc-nav-item ${
                  selectedMenu === 'orders' ? 'is-active' : ''
                }`}
              >
                <span className="inline-flex items-center gap-[9px]">
                  <IoBagHandleOutline size={17} />
                  <span>Đơn hàng của tôi</span>
                </span>
                {(orders || []).length > 0 && (
                  <span className="text-[12px] font-medium text-gray-400">
                    {orders.length}
                  </span>
                )}
              </button>
            </div>

            {/* Desktop Logout Footer */}
            <div className="hidden lg:block p-[8px] border-t border-gray-100">
              <button
                type="button"
                onClick={logout}
                className="acc-logout-btn"
              >
                <IoLogOutOutline size={17} />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Main Content */}
        <main className="lg:col-span-9 min-w-0">
          {selectedMenu === 'personal' && renderPersonalInfo()}
          {selectedMenu === 'orders' && renderOrderList()}
        </main>
      </div>

      {/* Delete Address Confirmation Modal */}
      <Modal
        title="Xóa địa chỉ"
        open={isDeleteAddressModalOpen}
        onCancel={() => setIsDeleteAddressModalOpen(false)}
        footer={null}
        centered
        width={420}
      >
        <p className="m-0! text-[14px] text-gray-600 mb-[20px]!">
          Bạn có chắc chắn muốn xóa địa chỉ giao hàng này không?
        </p>
        <div className="flex justify-end gap-[8px]">
          <button
            type="button"
            onClick={() => setIsDeleteAddressModalOpen(false)}
            className="acc-btn-outline h-[38px]! px-[16px]!"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={async () => {
              await handleDeleteAddress(deleteAddressIndex);
              setIsDeleteAddressModalOpen(false);
            }}
            className="acc-btn-primary h-[38px]! px-[18px]!"
          >
            Xóa địa chỉ
          </button>
        </div>
      </Modal>

      {/* Add / Edit Address Modal */}
      <Modal
        title={
          editingAddressIndex !== null ? 'Cập nhật địa chỉ' : 'Thêm địa chỉ mới'
        }
        open={isAddressModalVisible}
        onCancel={() => {
          setIsAddressModalVisible(false);
          setEditingAddress(null);
        }}
        footer={null}
        centered
        width={500}
      >
        <div className="flex flex-col gap-[14px] mt-[12px]">
          <div className="flex flex-col gap-[6px]">
            <label className="text-[13.5px] font-medium text-[#374151]">
              Tỉnh / Thành phố
            </label>
            <Select
              size="large"
              showSearch
              optionFilterProp="label"
              value={selectedProvince?.code}
              placeholder="Chọn Tỉnh / Thành phố"
              options={provinces.map((province) => ({
                label: province.name,
                value: province.code,
              }))}
              onChange={(value) => {
                const province = provinces.find((p) => p.code === value);
                setSelectedProvince(province);
                setSelectedCommune(null);
                fetchCommunes(value);
              }}
            />
          </div>

          <div className="flex flex-col gap-[6px]">
            <label className="text-[13.5px] font-medium text-[#374151]">
              Quận / Huyện / Xã
            </label>
            <Select
              size="large"
              showSearch
              optionFilterProp="label"
              disabled={!selectedProvince}
              value={selectedCommune?.code}
              placeholder="Chọn Quận / Huyện / Xã"
              options={communes.map((commune) => ({
                label: commune.name,
                value: commune.code,
              }))}
              onChange={(value) => {
                const commune = communes.find((c) => c.code === value);
                setSelectedCommune(commune);
              }}
            />
          </div>

          <div className="flex flex-col gap-[6px]">
            <label className="text-[13.5px] font-medium text-[#374151]">
              Địa chỉ chi tiết (Số nhà, tên đường)
            </label>
            <Input.TextArea
              rows={3}
              placeholder="Ví dụ: 123 Nguyễn Văn Linh..."
              value={editingAddress?.specificAddress || ''}
              onChange={(event) =>
                setEditingAddress((prev) => ({
                  ...prev,
                  specificAddress: event.target.value,
                }))
              }
            />
          </div>

          <div className="flex justify-end gap-[8px] pt-[6px]">
            <button
              type="button"
              onClick={() => {
                setIsAddressModalVisible(false);
                setEditingAddress(null);
              }}
              className="acc-btn-outline h-[38px]! px-[16px]!"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={savingProfile}
              onClick={handleSaveAddressModal}
              className="acc-btn-primary h-[38px]! px-[18px]!"
            >
              {editingAddressIndex !== null ? 'Lưu cập nhật' : 'Thêm địa chỉ'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Order Detail Modal */}
      <Modal
        className="order-detail-modal"
        title={
          <div className="flex items-center gap-[8px]">
            <IoReceiptOutline size={18} className="text-[#cb1c22]" />
            <span className="font-semibold text-[15.5px] text-[#111827]">
              Chi tiết đơn hàng #{selectedOrderData?._id?.slice(-8)?.toUpperCase()}
            </span>
          </div>
        }
        open={isOrderDetailModalOpen}
        onCancel={closeOrderModal}
        footer={null}
        width={860}
        style={{ top: 24 }}
      >
        {selectedOrderData && (
          <div className="flex flex-col gap-[14px]">
            {/* Order Status Progress + Tracking Map */}
            <div className="rounded-[10px] border border-gray-200 p-[14px] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-[8px] mb-[12px]">
                <span className="text-[14px] font-semibold text-[#111827]">
                  Tiến độ đơn hàng
                </span>
                {ORDER_STATUS_META[selectedOrderData.status] && (
                  <span
                    className="acc-status-badge"
                    style={{
                      color: ORDER_STATUS_META[selectedOrderData.status].color,
                    }}
                  >
                    <span
                      className="acc-status-dot"
                      style={{
                        backgroundColor:
                          ORDER_STATUS_META[selectedOrderData.status].dot,
                      }}
                    />
                    <span>
                      {ORDER_STATUS_META[selectedOrderData.status].text}
                    </span>
                  </span>
                )}
              </div>

              {selectedOrderData.status !== 'CANCELLED' &&
                selectedOrderData.status !== 'RETURNED' && (
                  <div className="mb-[12px]">
                    <Steps
                      current={getStatusSteps(selectedOrderData.status).current}
                      items={getStatusSteps(selectedOrderData.status).steps}
                      size="small"
                    />
                  </div>
                )}

              <OrderTrackingMap orderId={selectedOrderData._id} />
            </div>

            {/* Order Info & Recipient Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-[12px]">
              <div className="rounded-[10px] border border-gray-200 p-[14px] bg-white">
                <div className="text-[14px] font-semibold text-[#111827] mb-[10px]">
                  Thông tin đơn hàng
                </div>
                <div className="flex flex-col gap-[8px] text-[13px]">
                  <div className="flex justify-between gap-[10px]">
                    <span className="text-gray-500">Mã đơn hàng</span>
                    <span className="font-medium text-[#111827] break-all text-right">
                      {selectedOrderData._id}
                    </span>
                  </div>
                  <div className="flex justify-between gap-[10px]">
                    <span className="text-gray-500">Thời gian đặt</span>
                    <span className="font-medium text-[#111827]">
                      {dayjs(selectedOrderData.createdAt).format(
                        'HH:mm DD/MM/YYYY',
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between gap-[10px]">
                    <span className="text-gray-500">Thanh toán</span>
                    <span className="font-medium text-[#111827]">
                      {PAYMENT_METHOD_TEXT[selectedOrderData.paymentMethod] ||
                        selectedOrderData.paymentMethod}
                    </span>
                  </div>
                  <div className="flex justify-between gap-[10px]">
                    <span className="text-gray-500">Trạng thái</span>
                    <span
                      className="font-medium"
                      style={{
                        color:
                          PAYMENT_STATUS_META[selectedOrderData.paymentStatus]
                            ?.color || '#374151',
                      }}
                    >
                      {PAYMENT_STATUS_META[selectedOrderData.paymentStatus]
                        ?.text || selectedOrderData.paymentStatus}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-[10px] border border-gray-200 p-[14px] bg-white">
                <div className="text-[14px] font-semibold text-[#111827] mb-[10px]">
                  Thông tin nhận hàng
                </div>
                <div className="flex flex-col gap-[8px] text-[13px] text-[#374151]">
                  <div className="flex items-center gap-[8px]">
                    <IoPersonOutline size={15} className="text-gray-400 shrink-0" />
                    <span className="font-medium text-[#111827]">
                      {selectedOrderData.recipient?.name ||
                        selectedOrderData.createdBy?.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-[8px]">
                    <IoCallOutline size={15} className="text-gray-400 shrink-0" />
                    <span>{selectedOrderData.recipient?.phone}</span>
                  </div>
                  <div className="flex items-start gap-[8px]">
                    <IoLocationOutline
                      size={15}
                      className="text-gray-400 shrink-0 mt-[2px]"
                    />
                    <span className="leading-snug">
                      {selectedOrderData.recipient?.address}
                    </span>
                  </div>
                  {selectedOrderData.items?.[0]?.branch?.name && (
                    <div className="flex items-center gap-[8px]">
                      <IoStorefrontOutline
                        size={15}
                        className="text-gray-400 shrink-0"
                      />
                      <span>{selectedOrderData.items[0].branch.name}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Return Reason Form */}
            {isReturned && (
              <div className="rounded-[10px] border border-gray-200 p-[14px] bg-[#fafafa]">
                <div className="text-[14px] font-semibold text-[#111827] mb-[10px]">
                  Yêu cầu trả hàng
                </div>
                <Form
                  layout="vertical"
                  form={form}
                  onFinish={handleReturnSubmit}
                  initialValues={{
                    returnReason: selectedOrderData?.returnReason || '',
                  }}
                >
                  <Form.Item
                    label="Lý do trả hàng"
                    name="returnReason"
                    rules={[
                      {
                        required: true,
                        message: 'Vui lòng nhập lý do trả hàng',
                      },
                    ]}
                  >
                    <Input.TextArea
                      placeholder="Ví dụ: Sản phẩm lỗi, giao sai màu..."
                      rows={3}
                    />
                  </Form.Item>

                  <div className="flex justify-end gap-[8px]">
                    <button
                      type="button"
                      onClick={() => setIsReturned(false)}
                      className="acc-btn-outline h-[36px]!"
                    >
                      Đóng
                    </button>
                    <button
                      type="submit"
                      className="acc-btn-primary h-[36px]! text-[13.5px]!"
                    >
                      Gửi yêu cầu
                    </button>
                  </div>
                </Form>
              </div>
            )}

            {/* Products Table */}
            <div className="rounded-[10px] border border-gray-200 p-[14px] bg-white">
              <div className="text-[14px] font-semibold text-[#111827] mb-[10px]">
                Danh sách sản phẩm
              </div>
              <Table
                bordered
                dataSource={selectedOrderData.items || []}
                pagination={false}
                rowKey={(record, idx) => record._id || idx}
                columns={listProductsColumn}
                size="small"
                scroll={{ x: 520 }}
              />

              <div className="mt-[12px] pt-[12px] border-t border-gray-100 flex justify-end items-baseline gap-[8px]">
                <span className="text-[14px] text-gray-600">Tổng cộng:</span>
                <Typography.Text className="text-[18px]! font-bold! text-[#cb1c22]!">
                  {formatCurrency(selectedOrderData.totalPrice || 0)}₫
                </Typography.Text>
              </div>
            </div>

            {/* Modal Action Footer */}
            <div className="flex flex-wrap justify-end gap-[8px]">
              {selectedOrderData.status === 'PENDING' && (
                <button
                  type="button"
                  onClick={() => handleCancelOrder(selectedOrderData._id)}
                  className="acc-btn-outline-red h-[38px]!"
                >
                  Hủy đơn hàng
                </button>
              )}

              {selectedOrderData.status === 'DELIVERED' && (
                <button
                  type="button"
                  onClick={() => setIsReturned(true)}
                  disabled={
                    selectedOrderData.isReturned ||
                    selectedOrderData.returnStatus === 'requested'
                  }
                  className="acc-btn-primary h-[38px]!"
                >
                  {selectedOrderData.isReturned ||
                  selectedOrderData.returnStatus === 'requested'
                    ? 'Đã gửi yêu cầu trả hàng'
                    : 'Yêu cầu trả hàng'}
                </button>
              )}

              {selectedOrderData.paymentMethod === 'vnpay' &&
                selectedOrderData.status !== 'DELIVERED' &&
                selectedOrderData.status !== 'CANCELLED' &&
                selectedOrderData.paymentStatus !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() =>
                      handlePayment({
                        order: selectedOrderData._id,
                        amount: selectedOrderData.totalPrice,
                        description: `Thanh toán đơn hàng ${selectedOrderData._id}`,
                      })
                    }
                    className="acc-btn-primary h-[38px]!"
                  >
                    {selectedOrderData.paymentStatus === 'CANCELLED'
                      ? 'Thanh toán lại'
                      : 'Thanh toán ngay'}
                  </button>
                )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AccountInfoPage;
