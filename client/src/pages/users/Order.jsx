import React, { useEffect, useMemo, useState } from 'react';
import { Input, Select, Spin } from 'antd';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  HiCheck,
  HiOutlineArrowLeft,
  HiOutlineArrowRight,
  HiOutlineBanknotes,
  HiOutlineBuildingStorefront,
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlineMapPin,
  HiOutlineShieldCheck,
  HiOutlineTruck,
} from 'react-icons/hi2';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatCurrency } from '@helpers';
import { useAppContext } from '@contexts';
import UserService from '@services/users';
import CartServices from '@services/carts';
import Products from '@/services/products';
import BranchService from '@services/branches';
import Address from '@/services/address';
import MapPickerModal from '@/components/app/MapPickerModal';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import '@styles/order.css';

const PAYMENT_LABELS = {
  cash: 'Thanh toán khi nhận hàng',
  vnpay: 'Thanh toán qua VNPay',
};

const getDisplayTitle = (item) => {
  const productName = (item?.product?.name || '').trim();
  const variantName = (item?.variant?.name || '').trim();

  if (!productName) return variantName || 'Sản phẩm';
  if (!variantName) return productName;

  if (variantName.toLowerCase().includes(productName.toLowerCase())) {
    return productName;
  }
  return `${productName} ${variantName}`;
};

const getMemoryLabel = (variant) => {
  const storage = variant?.memory?.storage;
  const ram = variant?.memory?.ram;
  if (storage && ram) return `${storage} · ${ram}`;
  return storage || ram || '';
};

function Order() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { message, user } = useAppContext();
  const buyNowItems = location.state?.buyNowItems;
  const isBuyNow = Boolean(buyNowItems);

  const { data: provinces = [], isPending: isProvincesPending } = useQuery({
    queryKey: queryKeys.provinces,
    queryFn: async () => (await Address.getAllProvinces()) || [],
    staleTime: STALE_TIME.PROVINCES,
  });

  const { data: branches = [], isPending: isBranchesPending } = useQuery({
    queryKey: queryKeys.branches,
    queryFn: async () => {
      const response = await BranchService.getAll();
      return response.status === 200 ? response.data.data : [];
    },
    staleTime: STALE_TIME.BRANCHES,
  });

  const { data: userInfo = null, isPending: isUserPending } = useQuery({
    queryKey: queryKeys.userProfile(user?._id),
    queryFn: async () => {
      const response = await UserService.get(user._id);
      return response.status === 200 ? response.data.data : null;
    },
    enabled: Boolean(user?._id),
    staleTime: STALE_TIME.USER_DATA,
  });

  const { data: cartData = null, isPending: isCartPending } = useQuery({
    queryKey: queryKeys.cart(user?._id),
    queryFn: async () => {
      const response = await CartServices.get();
      return response.status === 200 ? response.data.data : null;
    },
    enabled: !isBuyNow,
    staleTime: STALE_TIME.CART,
  });

  const cartItems = useMemo(() => {
    const raw = isBuyNow ? buyNowItems : cartData?.items || [];
    return (raw || []).filter((item) => item?.product?._id && item?.variant?._id);
  }, [isBuyNow, buyNowItems, cartData]);

  const savedAddresses = useMemo(
    () => (Array.isArray(userInfo?.addresses) ? userInfo.addresses : []),
    [userInfo],
  );
  const hasSavedAddresses = savedAddresses.length > 0;

  const loading =
    isProvincesPending ||
    isBranchesPending ||
    (Boolean(user?._id) && isUserPending) ||
    (!isBuyNow && isCartPending);

  const initialDefaultAddr = savedAddresses.find((addr) => addr.default === true);

  const [fullName, setFullName] = useState(user?.name || '');
  const [phone, setPhone] = useState(
    () => userInfo?.phone || user?.phone || '',
  );
  const [shippingMethod, setShippingMethod] = useState('Giao hàng tận nơi');
  const [useNewAddress, setUseNewAddress] = useState(() => !hasSavedAddresses);
  const [addressModeTouched, setAddressModeTouched] = useState(false);

  const [selectedProvince, setSelectedProvince] = useState(null);
  const [selectedCommune, setSelectedCommune] = useState(null);
  const [userTypeAddress, setUserTypeAddress] = useState({
    specificAddress: '',
    addressDetail: '',
  });
  const [selectedAddress, setSelectedAddress] = useState(() =>
    initialDefaultAddr
      ? `${initialDefaultAddr.addressDetail}, ${initialDefaultAddr.specificAddress}`
      : null,
  );
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [isMapModalOpen, setMapModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [submitting, setSubmitting] = useState(false);

  const { data: communes = [] } = useQuery({
    queryKey: queryKeys.communes(selectedProvince?.code),
    queryFn: async () =>
      (await Address.getCommunes(selectedProvince.code)) || [],
    enabled: Boolean(selectedProvince?.code),
    staleTime: STALE_TIME.PROVINCES,
  });

  useEffect(() => {
    document.title = 'Đặt hàng | TechShop';
  }, []);

  useEffect(() => {
    if (!userInfo) return;
    setFullName((prev) => prev || userInfo.name || user?.name || '');
    setPhone((prev) => prev || userInfo.phone || '');

    const addrs = Array.isArray(userInfo.addresses) ? userInfo.addresses : [];
    if (!addressModeTouched) {
      setUseNewAddress(addrs.length === 0);
    }
    const defaultAddr = addrs.find((a) => a.default) || addrs[0];
    if (defaultAddr && shippingMethod === 'Giao hàng tận nơi') {
      const formatted = `${defaultAddr.addressDetail}, ${defaultAddr.specificAddress}`;
      setSelectedAddress((prev) => prev || formatted);
    }
  }, [userInfo, user?.name, addressModeTouched, shippingMethod]);

  useEffect(() => {
    setSelectedCommune(null);
  }, [selectedProvince]);

  const handleSelectDeliveryMethod = (method) => {
    setShippingMethod(method);
    if (method === 'Nhận tại cửa hàng') {
      setSelectedCoords(null);
      if (branches.length > 0) {
        const target =
          branches.find((b) => b._id === selectedBranch) || branches[0];
        setSelectedBranch(target._id);
        setSelectedAddress(`${target.name} - ${target.address}`);
      }
    } else {
      setSelectedBranch(null);
      const defaultAddr =
        savedAddresses.find((a) => a.default) || savedAddresses[0];
      if (defaultAddr) {
        setSelectedAddress(
          `${defaultAddr.addressDetail}, ${defaultAddr.specificAddress}`,
        );
      } else {
        setSelectedAddress(null);
        setUseNewAddress(true);
      }
    }
  };

  const handleLocationSelect = ({ coordinates, address }) => {
    setSelectedCoords(coordinates);
    setUserTypeAddress({
      specificAddress: address || '',
      addressDetail: '',
    });
    setSelectedProvince(null);
    setSelectedCommune(null);
    setAddressModeTouched(true);
    setUseNewAddress(true);
    setShippingMethod('Giao hàng tận nơi');
    setMapModalOpen(false);
  };

  // Price calculations (supports both from_cart and buy_now with discount & warranty)
  const getUnitOriginalPrice = (item) =>
    Number(item?.variant?.price || item?.price || 0);

  const getUnitEffectivePrice = (item) => {
    if (isBuyNow) {
      const base = Number(item?.price || item?.variant?.price || 0);
      const discount = Number(item?.product?.discount || 0);
      return Math.round(base * (1 - discount / 100));
    }
    return Number(item?.price || 0);
  };

  const totalQty = cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

  const originalSubtotal = cartItems.reduce(
    (sum, item) => sum + getUnitOriginalPrice(item) * (item.quantity || 0),
    0,
  );

  const effectiveItemsTotal = cartItems.reduce(
    (sum, item) => sum + getUnitEffectivePrice(item) * (item.quantity || 0),
    0,
  );

  const totalWarranty = cartItems.reduce(
    (sum, item) => sum + Number(item?.warrantyPrice || 0) * (item.quantity || 0),
    0,
  );

  const totalDiscount = Math.max(0, originalSubtotal - effectiveItemsTotal);
  const grandTotal = effectiveItemsTotal + totalWarranty;

  // Resolve final delivery/pickup address cleanly (also fixes MapPickerModal validation!)
  const finalAddress = useMemo(() => {
    if (shippingMethod === 'Nhận tại cửa hàng') {
      return (selectedAddress || '').trim();
    }

    if (useNewAddress) {
      const spec = (userTypeAddress.specificAddress || '').trim();
      if (selectedCoords && spec) {
        return userTypeAddress.addressDetail
          ? `${spec}, ${userTypeAddress.addressDetail}`
          : spec;
      }
      if (spec && selectedProvince && selectedCommune) {
        return `${spec}, ${userTypeAddress.addressDetail}`;
      }
      return '';
    }

    return (selectedAddress || '').trim();
  }, [
    shippingMethod,
    useNewAddress,
    userTypeAddress,
    selectedCoords,
    selectedProvince,
    selectedCommune,
    selectedAddress,
  ]);

  const trimmedName = (fullName || '').trim();
  const trimmedPhone = (phone || '').trim();

  const orderPayload = useMemo(() => {
    if (cartItems.length === 0) return null;

    const items = cartItems.map((item) => ({
      product: item.product._id,
      variant: item.variant._id,
      color: item.color,
      quantity: item.quantity,
      price: getUnitEffectivePrice(item),
      branch: item.branch,
      warranty: item.warranty?._id,
      warrantyPrice: item.warrantyPrice,
    }));

    return {
      user: user?._id,
      totalPrice: grandTotal,
      status: 'pending',
      recipient: {
        name: trimmedName,
        phone: trimmedPhone || userInfo?.phone,
        address: finalAddress,
      },
      buyer: {
        name: userInfo?.name || trimmedName,
        phone: userInfo?.phone || trimmedPhone,
      },
      items,
      paymentMethod,
      source: isBuyNow ? 'buy_now' : 'from_cart',
      paymentStatus: 'PENDING',
      recipientLocation: selectedCoords,
    };
  }, [
    cartItems,
    user?._id,
    grandTotal,
    trimmedName,
    trimmedPhone,
    userInfo,
    finalAddress,
    paymentMethod,
    isBuyNow,
    selectedCoords,
  ]);

  const missingHint = !trimmedName
    ? 'Vui lòng nhập họ và tên người nhận'
    : !trimmedPhone
      ? 'Vui lòng nhập số điện thoại liên hệ'
      : !finalAddress
        ? shippingMethod === 'Nhận tại cửa hàng'
          ? 'Vui lòng chọn chi nhánh nhận hàng'
          : 'Vui lòng chọn hoặc nhập đầy đủ địa chỉ giao hàng'
        : '';

  const canOrder = Boolean(orderPayload && !missingHint && !submitting);

  const handlePayment = async (paymentInformation) => {
    try {
      message.loading({ content: 'Đang chuyển đến cổng thanh toán...', key: 'order-submit' });
      const productService = new Products();
      const response = await productService.payment(paymentInformation);
      if (response.status === 201 && response.data?.data?.payUrl) {
        window.location.href = response.data.data.payUrl;
        return;
      }
      throw new Error('Không lấy được đường dẫn thanh toán');
    } catch (error) {
      console.error('Đã có lỗi thanh toán:', error);
      message.error({ content: 'Tạo thanh toán thất bại', key: 'order-submit' });
    }
  };

  const handleOrder = async () => {
    if (!canOrder) {
      if (missingHint) message.warning(missingHint);
      return;
    }

    setSubmitting(true);
    try {
      message.loading({ content: 'Đang xử lý đơn hàng...', key: 'order-submit' });
      const productService = new Products();
      const response = await productService.order(orderPayload);

      if (response.status === 201) {
        queryClient.invalidateQueries({ queryKey: ['cart'] });
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        queryClient.invalidateQueries({ queryKey: ['stock'] });

        const createdOrder = response.data.data;

        if (paymentMethod === 'cash') {
          message.success({
            content: 'Đặt hàng thành công!',
            key: 'order-submit',
          });
          navigate('/');
          return;
        }

        await handlePayment({
          order: createdOrder._id,
          amount: createdOrder.totalPrice,
          description: `Thanh toán đơn hàng ${createdOrder._id}`,
        });
        return;
      }

      throw new Error('Đặt hàng thất bại');
    } catch (error) {
      message.error({
        content: error.response?.data?.message || 'Đặt hàng thất bại',
        key: 'order-submit',
      });
      console.error('Đặt hàng thất bại', error);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full min-h-[calc(100vh-140px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div
      className={`ord-page w-full ${
        cartItems.length > 0 ? 'pb-[96px] lg:pb-[44px]' : 'pb-[44px]'
      }`}
    >
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="print:hidden flex items-center gap-[6px] text-[13px] text-[#6b7280] py-[12px] px-[12px] sm:px-0 overflow-x-auto whitespace-nowrap"
      >
        <Link to="/" className="ord-breadcrumb-link">
          Trang chủ
        </Link>
        <HiOutlineChevronRight size={13} className="text-[#9ca3af] shrink-0" />
        <Link to="/cart" className="ord-breadcrumb-link">
          Giỏ hàng
        </Link>
        <HiOutlineChevronRight size={13} className="text-[#9ca3af] shrink-0" />
        <span className="text-[#111827] font-medium">Đặt hàng</span>
      </nav>

      {/* Page Title & 3-Step Flow */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-[12px] mb-[14px] px-[12px] sm:px-0">
        <div className="flex items-baseline gap-[8px]">
          <h1 className="ord-page-title">Đặt hàng</h1>
          {cartItems.length > 0 && (
            <span className="text-[13.5px] text-[#6b7280] tabular-nums">
              {totalQty} sản phẩm
            </span>
          )}
        </div>

        <ol className="ord-steps m-0 p-0 list-none hidden md:inline-flex">
          <li>
            <Link to="/cart" className="ord-step is-done">
              <span className="ord-step-num">
                <HiCheck size={12} />
              </span>
              <span>Giỏ hàng</span>
            </Link>
          </li>
          <HiOutlineChevronRight size={13} className="text-[#d1d5db]" />
          <li className="ord-step is-current">
            <span className="ord-step-num">2</span>
            <span>Đặt hàng</span>
          </li>
          <HiOutlineChevronRight size={13} className="text-[#d1d5db]" />
          <li className="ord-step">
            <span className="ord-step-num">3</span>
            <span>Hoàn tất</span>
          </li>
        </ol>
      </div>

      {cartItems.length === 0 ? (
        <div className="ord-shell py-[64px] px-[20px] flex flex-col items-center justify-center text-center">
          <h2 className="m-0! text-[19px]! sm:text-[21px]! font-semibold! text-[#111827]!">
            Chưa có sản phẩm để đặt hàng
          </h2>
          <p className="m-0! mt-[8px]! text-[13.5px]! text-[#6b7280]! max-w-[380px] leading-relaxed">
            Vui lòng thêm sản phẩm vào giỏ hàng trước khi tiến hành thanh toán.
          </p>
          <Link to="/" className="ord-submit-btn mt-[22px] h-[42px]!">
            <span>Khám phá sản phẩm</span>
            <HiOutlineArrowRight size={15} className="ord-btn-arrow" />
          </Link>
        </div>
      ) : (
        <>
          <div className="ord-shell">
            <div className="ord-split">
              {/* Left Checkout Form Workspace */}
              <div className="ord-form-pane print:hidden">
                {/* 1. Thông tin người nhận */}
                <section className="ord-section">
                  <div className="ord-section-head">
                    <h2 className="ord-section-title">
                      <span className="ord-section-index">1</span>
                      <span>Thông tin người nhận</span>
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
                    <div>
                      <label htmlFor="ord-fullname" className="ord-field-label">
                        Họ và tên <span className="text-[#cb1c22]">*</span>
                      </label>
                      <Input
                        id="ord-fullname"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nhập họ và tên người nhận"
                      />
                    </div>

                    <div>
                      <label htmlFor="ord-phone" className="ord-field-label">
                        Số điện thoại <span className="text-[#cb1c22]">*</span>
                      </label>
                      <Input
                        id="ord-phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Nhập số điện thoại liên hệ"
                      />
                    </div>
                  </div>
                </section>

                {/* 2. Hình thức & địa chỉ nhận hàng */}
                <section className="ord-section">
                  <div className="ord-section-head">
                    <h2 className="ord-section-title">
                      <span className="ord-section-index">2</span>
                      <span>Hình thức & địa chỉ nhận hàng</span>
                    </h2>
                  </div>

                  {/* Delivery vs Store Pickup Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[10px]">
                    <button
                      type="button"
                      onClick={() =>
                        handleSelectDeliveryMethod('Giao hàng tận nơi')
                      }
                      className={`ord-choice-card ${
                        shippingMethod === 'Giao hàng tận nơi'
                          ? 'is-selected'
                          : ''
                      }`}
                    >
                      <span
                        className={`ord-radio mt-[2px] ${
                          shippingMethod === 'Giao hàng tận nơi'
                            ? 'is-checked'
                            : ''
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-[6px] text-[14px] font-medium text-[#111827]">
                          <HiOutlineTruck
                            size={16}
                            className="text-[#475569] shrink-0"
                          />
                          <span>Giao hàng tận nơi</span>
                        </div>
                        <div className="text-[12.5px] text-[#64748b] mt-[2px]">
                          Miễn phí vận chuyển toàn quốc
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSelectDeliveryMethod('Nhận tại cửa hàng')
                      }
                      className={`ord-choice-card ${
                        shippingMethod === 'Nhận tại cửa hàng'
                          ? 'is-selected'
                          : ''
                      }`}
                    >
                      <span
                        className={`ord-radio mt-[2px] ${
                          shippingMethod === 'Nhận tại cửa hàng'
                            ? 'is-checked'
                            : ''
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-[6px] text-[14px] font-medium text-[#111827]">
                          <HiOutlineBuildingStorefront
                            size={16}
                            className="text-[#475569] shrink-0"
                          />
                          <span>Nhận tại cửa hàng</span>
                        </div>
                        <div className="text-[12.5px] text-[#64748b] mt-[2px]">
                          Giữ hàng sẵn tại chi nhánh TechShop
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Delivery Address Block */}
                  {shippingMethod === 'Giao hàng tận nơi' && (
                    <div className="mt-[16px]">
                      <div className="flex flex-wrap items-center justify-between gap-[10px] mb-[12px]">
                        {hasSavedAddresses ? (
                          <div className="ord-mode-tabs">
                            <button
                              type="button"
                              onClick={() => {
                                setAddressModeTouched(true);
                                setUseNewAddress(false);
                              }}
                              className={`ord-mode-tab ${
                                !useNewAddress ? 'is-active' : ''
                              }`}
                            >
                              Địa chỉ đã lưu ({savedAddresses.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddressModeTouched(true);
                                setUseNewAddress(true);
                              }}
                              className={`ord-mode-tab ${
                                useNewAddress ? 'is-active' : ''
                              }`}
                            >
                              Nhập địa chỉ mới
                            </button>
                          </div>
                        ) : (
                          <span className="text-[13px] font-medium text-[#374151]">
                            Địa chỉ giao hàng
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setShippingMethod('Giao hàng tận nơi');
                            setMapModalOpen(true);
                          }}
                          className="ord-map-btn"
                        >
                          <HiOutlineMapPin size={14} />
                          <span>Chọn trên bản đồ</span>
                        </button>
                      </div>

                      {!useNewAddress && hasSavedAddresses ? (
                        <div className="flex flex-col gap-[8px]">
                          {savedAddresses.map((addr, idx) => {
                            const fullAddr = `${addr?.addressDetail}, ${addr?.specificAddress}`;
                            const isSelected = selectedAddress === fullAddr;
                            return (
                              <button
                                key={addr._id || idx}
                                type="button"
                                onClick={() => setSelectedAddress(fullAddr)}
                                className={`ord-choice-card ${
                                  isSelected ? 'is-selected' : ''
                                }`}
                              >
                                <span
                                  className={`ord-radio mt-[2px] ${
                                    isSelected ? 'is-checked' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-[13.5px] font-medium text-[#111827] leading-snug">
                                    {addr.specificAddress}
                                  </div>
                                  <div className="text-[12.5px] text-[#64748b] mt-[2px] flex flex-wrap items-center gap-[6px]">
                                    <span>{addr.addressDetail}</span>
                                    {addr.default && (
                                      <span className="inline-flex items-center px-[6px] py-[1px] rounded-[4px] bg-[#fef2f2] text-[#cb1c22] text-[11px] font-medium">
                                        Mặc định
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-[12px]">
                          {selectedCoords && (
                            <div className="flex items-center justify-between gap-[10px] px-[12px] py-[9px] rounded-[8px] bg-[#f8fafc] border border-[#e2e8f0] text-[12.5px]">
                              <span className="inline-flex items-center gap-[6px] text-[#334155] min-w-0">
                                <HiOutlineMapPin
                                  size={15}
                                  className="text-[#cb1c22] shrink-0"
                                />
                                <span className="truncate">
                                  Đã ghim tọa độ từ bản đồ — bạn có thể chỉnh lại
                                  số nhà bên dưới
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedCoords(null)}
                                className="ord-inline-action shrink-0"
                              >
                                Bỏ ghim
                              </button>
                            </div>
                          )}

                          {!selectedCoords && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                              <div>
                                <label className="ord-field-label">
                                  Tỉnh / Thành phố{' '}
                                  <span className="text-[#cb1c22]">*</span>
                                </label>
                                <Select
                                  showSearch
                                  optionFilterProp="label"
                                  className="w-full!"
                                  suffixIcon={<HiOutlineChevronDown size={15} />}
                                  value={selectedProvince?.code}
                                  placeholder="Chọn Tỉnh/Thành phố"
                                  options={provinces.map((province) => ({
                                    label: province.name,
                                    value: province.code,
                                  }))}
                                  onChange={(value) => {
                                    const province = provinces.find(
                                      (p) => p.code === value,
                                    );
                                    setSelectedProvince(province || null);
                                    setUserTypeAddress((prev) => ({
                                      ...prev,
                                      addressDetail: province?.name || '',
                                    }));
                                  }}
                                />
                              </div>

                              <div>
                                <label className="ord-field-label">
                                  Xã / Phường{' '}
                                  <span className="text-[#cb1c22]">*</span>
                                </label>
                                <Select
                                  showSearch
                                  optionFilterProp="label"
                                  disabled={!selectedProvince}
                                  className="w-full!"
                                  suffixIcon={<HiOutlineChevronDown size={15} />}
                                  value={selectedCommune?.code}
                                  placeholder="Chọn Xã/Phường"
                                  options={communes.map((commune) => ({
                                    label: commune.name,
                                    value: commune.code,
                                  }))}
                                  onChange={(value) => {
                                    const commune = communes.find(
                                      (c) => c.code === value,
                                    );
                                    setSelectedCommune(commune || null);
                                    setUserTypeAddress((prev) => ({
                                      ...prev,
                                      addressDetail: commune
                                        ? `${commune.name}, ${selectedProvince?.name || ''}`
                                        : selectedProvince?.name || '',
                                    }));
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="ord-field-label">
                              Địa chỉ chi tiết (Số nhà, tên đường){' '}
                              <span className="text-[#cb1c22]">*</span>
                            </label>
                            <Input.TextArea
                              rows={2}
                              placeholder="VD: 123 Nguyễn Trãi, tòa nhà A..."
                              value={userTypeAddress.specificAddress}
                              onChange={(event) => {
                                setUserTypeAddress((prev) => ({
                                  ...prev,
                                  specificAddress: event.target.value,
                                }));
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Branch Pickup Selector */}
                  {shippingMethod === 'Nhận tại cửa hàng' && (
                    <div className="mt-[16px]">
                      <div className="text-[13px] font-medium text-[#374151] mb-[8px]">
                        Chọn chi nhánh nhận hàng ({branches.length})
                      </div>
                      <div className="ord-branch-scroll">
                        {branches.map((branch) => {
                          const isSelected = selectedBranch === branch._id;
                          return (
                            <button
                              key={branch._id}
                              type="button"
                              onClick={() => {
                                setSelectedBranch(branch._id);
                                setSelectedAddress(
                                  `${branch.name} - ${branch.address}`,
                                );
                              }}
                              className={`ord-choice-card ${
                                isSelected ? 'is-selected' : ''
                              }`}
                            >
                              <span
                                className={`ord-radio mt-[2px] ${
                                  isSelected ? 'is-checked' : ''
                                }`}
                                aria-hidden="true"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-[13.5px] font-medium text-[#111827] leading-snug">
                                  {branch.name}
                                </div>
                                <div className="text-[12.5px] text-[#64748b] mt-[2px]">
                                  {branch.address}
                                  {branch.phone ? ` · ${branch.phone}` : ''}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>

                {/* 3. Phương thức thanh toán */}
                <section className="ord-section">
                  <div className="ord-section-head">
                    <h2 className="ord-section-title">
                      <span className="ord-section-index">3</span>
                      <span>Phương thức thanh toán</span>
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[10px]">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      className={`ord-choice-card ${
                        paymentMethod === 'cash' ? 'is-selected' : ''
                      }`}
                    >
                      <span
                        className={`ord-radio mt-[2px] ${
                          paymentMethod === 'cash' ? 'is-checked' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-[8px]">
                          <span className="text-[14px] font-medium text-[#111827]">
                            Thanh toán khi nhận hàng
                          </span>
                          <HiOutlineBanknotes
                            size={18}
                            className="text-[#16a34a] shrink-0"
                          />
                        </div>
                        <div className="text-[12.5px] text-[#64748b] mt-[3px]">
                          Tiền mặt trực tiếp khi giao nhận (COD)
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('vnpay')}
                      className={`ord-choice-card ${
                        paymentMethod === 'vnpay' ? 'is-selected' : ''
                      }`}
                    >
                      <span
                        className={`ord-radio mt-[2px] ${
                          paymentMethod === 'vnpay' ? 'is-checked' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-[8px]">
                          <span className="text-[14px] font-medium text-[#111827]">
                            Thanh toán qua VNPay
                          </span>
                          <img
                            src="/Logo-VNPAY-QR-1.webp"
                            alt="VNPay QR"
                            className="h-[26px] w-auto object-contain shrink-0 block"
                          />
                        </div>
                        <div className="text-[12.5px] text-[#64748b] mt-[3px]">
                          VNPay-QR, thẻ ATM nội địa, Visa / Master
                        </div>
                      </div>
                    </button>
                  </div>
                </section>

                {/* Bottom Footer Strip */}
                <div className="ord-form-footer">
                  <Link to="/cart" className="ord-back-link">
                    <HiOutlineArrowLeft size={15} />
                    <span>Quay lại giỏ hàng</span>
                  </Link>
                  <span className="text-[12.5px] text-[#64748b]">
                    Kiểm tra nguyên seal trước khi thanh toán
                  </span>
                </div>
              </div>

              {/* Right Two-Tone Sticky Invoice Rail */}
              <aside className="ord-summary-pane">
                <div className="ord-summary-sticky">
                  <div className="px-[18px] sm:px-[22px] h-[52px] border-b border-[#e5e7eb] flex items-center justify-between gap-[8px]">
                    <h2 className="m-0! text-[15px]! font-semibold! text-[#111827]!">
                      Đơn hàng của bạn
                    </h2>
                    <span className="ord-summary-badge">
                      {totalQty} sản phẩm
                    </span>
                  </div>

                  <div className="p-[18px] sm:p-[22px] flex flex-col gap-[16px]">
                    {/* Ordered Products Preview */}
                    <div className="flex flex-col gap-[12px]">
                      {cartItems.map((item, index) => {
                        const colorObj = item.variant?.color?.find(
                          (c) => c.colorName === item.color,
                        );
                        const thumbUrl =
                          colorObj?.images?.[0] ||
                          item.variant?.color?.[0]?.images?.[0] ||
                          item.product?.images?.[0] ||
                          '';
                        const title = getDisplayTitle(item);
                        const memoryLabel = getMemoryLabel(item.variant);
                        const lineOrig =
                          getUnitOriginalPrice(item) * (item.quantity || 0);
                        const lineFinal =
                          getUnitEffectivePrice(item) * (item.quantity || 0);
                        const hasLineDiscount = lineOrig > lineFinal;

                        return (
                          <div
                            key={`${item.product._id}-${item.variant._id}-${index}`}
                            className="flex items-start gap-[11px]"
                          >
                            <div className="ord-item-thumb">
                              {thumbUrl ? (
                                <img src={thumbUrl} alt={title} />
                              ) : (
                                <span className="text-[10px] text-[#9ca3af]">
                                  No img
                                </span>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="text-[13.5px] font-semibold text-[#111827] leading-snug line-clamp-2">
                                {title}
                              </div>
                              <div className="mt-[3px] text-[12px] text-[#64748b] leading-snug">
                                {[memoryLabel, item.color]
                                  .filter(Boolean)
                                  .join(' · ')}
                                {(memoryLabel || item.color) && ' · '}
                                <span className="whitespace-nowrap">
                                  SL:&nbsp;{item.quantity}
                                </span>
                              </div>
                              {item.warranty && (
                                <div className="mt-[2px] text-[11.5px] text-[#b45309]">
                                  {item.warranty.name} (+
                                  {formatCurrency(item.warrantyPrice || 0)}đ)
                                </div>
                              )}
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-[13.5px] font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                                {formatCurrency(lineFinal)}đ
                              </div>
                              {hasLineDiscount && (
                                <div className="text-[11.5px] text-[#9ca3af] line-through tabular-nums whitespace-nowrap">
                                  {formatCurrency(lineOrig)}đ
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Confirmation Summary (Recipient, Method, Address, Payment) */}
                    <div className="ord-invoice-dashed pt-[14px] flex flex-col gap-[8px]">
                      <div className="ord-meta-row">
                        <span className="ord-meta-label">Người nhận</span>
                        <span className="ord-meta-value">
                          {[trimmedName || user?.name, trimmedPhone]
                            .filter(Boolean)
                            .join(' · ') || 'Chưa nhập'}
                        </span>
                      </div>

                      <div className="ord-meta-row">
                        <span className="ord-meta-label">Nhận hàng</span>
                        <span className="ord-meta-value">{shippingMethod}</span>
                      </div>

                      <div className="ord-meta-row">
                        <span className="ord-meta-label">Địa chỉ</span>
                        <span
                          className={`ord-meta-value line-clamp-2 ${
                            finalAddress ? '' : 'text-[#d97706]!'
                          }`}
                        >
                          {finalAddress ||
                            (shippingMethod === 'Nhận tại cửa hàng'
                              ? 'Chưa chọn cửa hàng'
                              : 'Chưa hoàn tất địa chỉ')}
                        </span>
                      </div>

                      <div className="ord-meta-row">
                        <span className="ord-meta-label">Thanh toán</span>
                        <span className="ord-meta-value">
                          {PAYMENT_LABELS[paymentMethod] || paymentMethod}
                        </span>
                      </div>
                    </div>

                    {/* Pricing Breakdown */}
                    <div className="ord-invoice-dashed pt-[14px] flex flex-col gap-[9px]">
                      <div className="flex items-center justify-between gap-[12px] text-[13.5px]">
                        <span className="text-[#64748b]">Tạm tính</span>
                        <span className="font-medium text-[#111827] tabular-nums">
                          {formatCurrency(originalSubtotal)}đ
                        </span>
                      </div>

                      {totalDiscount > 0 && (
                        <div className="flex items-center justify-between gap-[12px] text-[13.5px]">
                          <span className="text-[#64748b]">
                            Giảm giá trực tiếp
                          </span>
                          <span className="font-medium text-[#059669] tabular-nums">
                            -{formatCurrency(totalDiscount)}đ
                          </span>
                        </div>
                      )}

                      {totalWarranty > 0 && (
                        <div className="flex items-center justify-between gap-[12px] text-[13.5px]">
                          <span className="text-[#64748b]">
                            Bảo hành mở rộng
                          </span>
                          <span className="font-medium text-[#111827] tabular-nums">
                            +{formatCurrency(totalWarranty)}đ
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-[12px] text-[13.5px]">
                        <span className="text-[#64748b]">Phí vận chuyển</span>
                        <span className="font-medium text-[#059669]">
                          Miễn phí
                        </span>
                      </div>
                    </div>

                    {/* Grand Total */}
                    <div className="ord-invoice-dashed pt-[14px]">
                      <div className="flex items-start justify-between gap-[12px]">
                        <div>
                          <div className="text-[14.5px] font-semibold text-[#111827] leading-snug">
                            Tổng thanh toán
                          </div>
                          <div className="text-[12px] text-[#64748b] mt-[2px]">
                            Đã bao gồm thuế VAT
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-[23px] font-bold text-[#111827] tracking-[-0.02em] tabular-nums leading-tight">
                            {formatCurrency(grandTotal)}đ
                          </div>
                          {totalDiscount > 0 && (
                            <div className="text-[12px] font-medium text-[#059669] tabular-nums mt-[2px]">
                              Tiết kiệm {formatCurrency(totalDiscount)}đ
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Desktop Submit CTA */}
                    <div className="hidden lg:block print:hidden">
                      <button
                        type="button"
                        disabled={!canOrder}
                        onClick={handleOrder}
                        className="ord-submit-btn w-full"
                      >
                        <span>
                          {submitting
                            ? 'Đang xử lý...'
                            : paymentMethod === 'vnpay'
                              ? 'Thanh toán qua VNPay'
                              : 'Hoàn tất đặt hàng'}
                        </span>
                        {!submitting && canOrder && (
                          <HiOutlineArrowRight
                            size={16}
                            className="ord-btn-arrow"
                          />
                        )}
                      </button>

                      {missingHint && (
                        <p className="m-0! mt-[8px]! text-center text-[12px] text-[#64748b]">
                          {missingHint}
                        </p>
                      )}
                    </div>

                    {/* Security Footnote */}
                    <div className="pt-[12px] border-t border-[#e5e7eb] flex items-center gap-[6px] text-[12px] text-[#64748b]">
                      <HiOutlineShieldCheck
                        size={15}
                        className="text-[#475569] shrink-0"
                      />
                      <span>
                        Đơn hàng được bảo mật · Hàng chính hãng 100%
                      </span>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>

          {/* Mobile Sticky Order Bar */}
          <div className="ord-mobile-bar print:hidden">
            <div className="min-w-0">
              <div className="text-[12px] text-[#64748b] leading-tight">
                Tổng thanh toán ({totalQty} sản phẩm)
              </div>
              <div className="text-[18px] font-bold text-[#111827] tabular-nums leading-snug mt-[2px]">
                {formatCurrency(grandTotal)}đ
              </div>
            </div>

            <button
              type="button"
              disabled={!canOrder}
              onClick={handleOrder}
              className="ord-submit-btn h-[42px]! px-[20px]! text-[14px]! shrink-0"
            >
              <span>
                {submitting
                  ? 'Đang xử lý...'
                  : paymentMethod === 'vnpay'
                    ? 'Thanh toán'
                    : 'Đặt hàng'}
              </span>
              {!submitting && canOrder && (
                <HiOutlineArrowRight size={15} className="ord-btn-arrow" />
              )}
            </button>
          </div>
        </>
      )}

      {isMapModalOpen && (
        <MapPickerModal
          open={isMapModalOpen}
          onClose={() => setMapModalOpen(false)}
          onLocationSelect={handleLocationSelect}
        />
      )}
    </div>
  );
}

export default Order;
