import React, { useEffect, useMemo, useState } from 'react';
import { Checkbox, Modal, Spin, Tooltip } from 'antd';
import {
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router-dom';
import {
  HiOutlineArrowLeft,
  HiOutlineArrowPath,
  HiOutlineArrowRight,
  HiOutlineChevronRight,
  HiOutlineMapPin,
  HiOutlineMinus,
  HiOutlinePlus,
  HiOutlineShieldCheck,
  HiOutlineTrash,
  HiOutlineTruck,
} from 'react-icons/hi2';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import CartServices from '@services/carts';
import Branchs from '@/services/branches';
import Recomment from '@/services/recommend';
import { PreviewListProducts } from '@components/products';
import { useAppContext } from '@/contexts';
import { formatCurrency } from '@/helpers';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import { getPageState, savePageState } from '@/utils/pageState';
import '@styles/cart.css';

const getCartItemKey = (item) =>
  `${item.product?._id}-${item.variant?._id}-${item.color || ''}`;

const getAllCartItemKeys = (data) =>
  (data?.items || [])
    .filter((item) => item?.product?._id && item?.variant?._id)
    .map((item) => getCartItemKey(item));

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

function Cart() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const queryClient = useQueryClient();
  const { message, user } = useAppContext();

  const cartQueryKey = queryKeys.cart(user?._id);
  const initialSaved =
    navigationType === 'POP' ? getPageState(location.key) : null;

  const {
    data: cartData = null,
    isPending: loading,
    isError: isCartError,
  } = useQuery({
    queryKey: cartQueryKey,
    queryFn: async () => {
      const response = await CartServices.get();
      return response.status === 200 ? response.data.data : null;
    },
    staleTime: STALE_TIME.CART,
  });

  const { data: branches = [] } = useQuery({
    queryKey: queryKeys.branches,
    queryFn: async () => {
      const res = await Branchs.getAll();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.BRANCHES,
  });

  const { data: recommentProducts = [] } = useQuery({
    queryKey: queryKeys.recommendations(user?._id),
    queryFn: async () => {
      const res = user?._id
        ? await Recomment.getRecommendationsByUser(user._id)
        : await Recomment.getRecommendationsPopular();
      return res || [];
    },
    staleTime: STALE_TIME.PRODUCTS,
  });

  const branchNameMap = useMemo(() => {
    const map = {};
    (branches || []).forEach((b) => {
      if (b?._id) map[String(b._id)] = b.name;
    });
    return map;
  }, [branches]);

  const [deleteModal, setDeleteModal] = useState({
    open: false,
    type: 'item',
    item: null,
  });
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [hasInitializedSelection, setHasInitializedSelection] = useState(() =>
    Boolean(
      Array.isArray(initialSaved?.selectedRowKeys) ||
        getAllCartItemKeys(cartData).length > 0,
    ),
  );
  const [selectedRowKeys, setSelectedRowKeys] = useState(() => {
    if (Array.isArray(initialSaved?.selectedRowKeys)) {
      return initialSaved.selectedRowKeys;
    }
    return getAllCartItemKeys(cartData);
  });

  useEffect(() => {
    document.title = 'Giỏ hàng | TechShop';
  }, []);

  useEffect(() => {
    if (isCartError) {
      message.error('Không thể lấy giỏ hàng!');
    }
  }, [isCartError]);

  useEffect(() => {
    if (!cartData?.items) return;
    const validKeys = getAllCartItemKeys(cartData);
    if (!hasInitializedSelection) {
      if (validKeys.length > 0) {
        setSelectedRowKeys(validKeys);
        setHasInitializedSelection(true);
      }
      return;
    }
    setSelectedRowKeys((prev) => prev.filter((k) => validKeys.includes(k)));
  }, [cartData, hasInitializedSelection]);

  useEffect(() => {
    savePageState(location.key, { selectedRowKeys });
  }, [location.key, selectedRowKeys]);

  const updateQuantity = async (itemKey, newQuantity) => {
    if (newQuantity < 1 || !cartData) return;

    const updatedCartData = {
      ...cartData,
      items: cartData.items.map((item) =>
        getCartItemKey(item) === itemKey
          ? { ...item, quantity: newQuantity }
          : item,
      ),
    };

    try {
      queryClient.setQueryData(cartQueryKey, updatedCartData);
      const response = await CartServices.update(
        cartData._id,
        updatedCartData.items,
      );

      if (response.status !== 200) {
        message.error('Cập nhật số lượng thất bại');
      }
      await queryClient.invalidateQueries({ queryKey: ['cart'] });
    } catch (error) {
      console.error('Lỗi khi cập nhật số lượng:', error);
      await queryClient.invalidateQueries({ queryKey: ['cart'] });
      message.error('Không thể cập nhật số lượng sản phẩm');
    }
  };

  const cartItems = (cartData?.items || []).filter(
    (item) => item?.product?._id && item?.variant?._id,
  );

  const variantItems = cartItems.map((item) => {
    const matchedColor = item.variant?.color?.find(
      (c) => c.colorName === item.color,
    );
    const branchId =
      typeof item.branch === 'object' ? item.branch?._id : item.branch;
    const branchName =
      (typeof item.branch === 'object' ? item.branch?.name : null) ||
      (branchId ? branchNameMap[String(branchId)] : null);

    return {
      ...item,
      colorObj: matchedColor,
      branchName,
      itemKey: getCartItemKey(item),
    };
  });

  const selectedItems = variantItems.filter((item) =>
    selectedRowKeys.includes(item.itemKey),
  );

  const selectedTotalQty = selectedItems.reduce(
    (sum, item) => sum + (item.quantity || 0),
    0,
  );

  const calculateUnitDiscountedPrice = (item) => {
    const base = item?.variant?.price || 0;
    const discountPct = item?.product?.discount || 0;
    return Math.round(base * (1 - discountPct / 100));
  };

  const calculateLineDiscountedPrice = (item) =>
    calculateUnitDiscountedPrice(item) * (item.quantity || 0);

  const total = selectedItems.reduce(
    (sum, item) => sum + (item.variant?.price || 0) * item.quantity,
    0,
  );

  const discountedTotal = selectedItems.reduce(
    (sum, item) => sum + calculateLineDiscountedPrice(item),
    0,
  );

  const totalDiscount = Math.max(0, total - discountedTotal);
  const finalTotal = discountedTotal;

  const isAllSelected =
    variantItems.length > 0 && selectedRowKeys.length === variantItems.length;
  const isIndeterminate =
    selectedRowKeys.length > 0 && selectedRowKeys.length < variantItems.length;

  const handleSelectAll = (e) => {
    setSelectedRowKeys(
      e.target.checked ? variantItems.map((item) => item.itemKey) : [],
    );
  };

  const handleSelectItem = (itemKey, checked) => {
    setSelectedRowKeys((prev) =>
      checked
        ? [...new Set([...prev, itemKey])]
        : prev.filter((k) => k !== itemKey),
    );
  };

  const openDeleteModal = (type, item = null) => {
    setDeleteModal({ open: true, type, item });
  };

  const closeDeleteModal = () => {
    if (confirmLoading) return;
    setDeleteModal((prev) => ({ ...prev, open: false }));
  };

  const handleConfirmDelete = async () => {
    const cartServices = new CartServices();
    try {
      setConfirmLoading(true);

      if (deleteModal.type === 'item' && deleteModal.item) {
        const { product, variant, itemKey } = deleteModal.item;
        const response = await cartServices.deleteOne(product._id, variant._id);
        if (response.status !== 200) {
          throw new Error('Xóa sản phẩm thất bại');
        }
        setSelectedRowKeys((prev) => prev.filter((k) => k !== itemKey));
        await queryClient.invalidateQueries({ queryKey: ['cart'] });
        message.destroy();
        message.success('Đã xóa sản phẩm khỏi giỏ hàng');
      } else if (deleteModal.type === 'selected') {
        if (isAllSelected) {
          const response = await cartServices.delete(user._id);
          if (response.status !== 200) {
            throw new Error('Xóa giỏ hàng thất bại');
          }
          setSelectedRowKeys([]);
        } else {
          await Promise.all(
            selectedItems.map((item) =>
              cartServices.deleteOne(item.product._id, item.variant._id),
            ),
          );
          setSelectedRowKeys([]);
        }
        await queryClient.invalidateQueries({ queryKey: ['cart'] });
        message.destroy();
        message.success(
          isAllSelected
            ? 'Đã xóa tất cả sản phẩm khỏi giỏ hàng'
            : `Đã xóa ${selectedItems.length} sản phẩm đã chọn`,
        );
      }

      setDeleteModal({ open: false, type: 'item', item: null });
    } catch (error) {
      console.error('Lỗi khi xóa sản phẩm khỏi giỏ hàng:', error);
      message.destroy();
      message.error('Không thể xóa sản phẩm khỏi giỏ hàng');
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleProceedToCheckout = () => {
    if (selectedItems.length === 0) return;
    navigate('/order');
  };

  const deleteModalMessage =
    deleteModal.type === 'item'
      ? 'Bạn có chắc chắn muốn xóa sản phẩm này khỏi giỏ hàng?'
      : isAllSelected
        ? 'Bạn có chắc chắn muốn xóa tất cả sản phẩm trong giỏ hàng?'
        : `Bạn có chắc chắn muốn xóa ${selectedItems.length} sản phẩm đã chọn khỏi giỏ hàng?`;

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-200px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div
      className={`cart-page w-full ${
        cartItems.length > 0 ? 'pb-[96px] lg:pb-[44px]' : 'pb-[44px]'
      }`}
    >
      <Modal
        centered
        open={deleteModal.open}
        title="Xác nhận xóa"
        okText="Xóa"
        cancelText="Hủy"
        onOk={handleConfirmDelete}
        onCancel={closeDeleteModal}
        confirmLoading={confirmLoading}
        okButtonProps={{ danger: true }}
      >
        <p className="m-0! py-[10px] text-[14px] text-[#4b5563] leading-relaxed">
          {deleteModalMessage}
        </p>
      </Modal>

      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-[6px] text-[13px] text-[#6b7280] py-[12px] px-[12px] sm:px-0 overflow-x-auto whitespace-nowrap"
      >
        <Link to="/" className="cart-breadcrumb-link">
          Trang chủ
        </Link>
        <HiOutlineChevronRight
          size={13}
          className="text-[#9ca3af] shrink-0"
        />
        <span className="text-[#111827] font-medium">Giỏ hàng</span>
      </nav>

      {/* Page Title & Quiet 3-Step Flow */}
      <div className="flex flex-wrap items-center justify-between gap-[12px] mb-[14px] px-[12px] sm:px-0">
        <div className="flex items-baseline gap-[8px]">
          <h1 className="cart-page-title">Giỏ hàng</h1>
          {cartItems.length > 0 && (
            <span className="text-[13.5px] text-[#6b7280] tabular-nums">
              {cartItems.length} sản phẩm
            </span>
          )}
        </div>

        {cartItems.length > 0 && (
          <ol className="cart-steps m-0 p-0 list-none hidden md:inline-flex">
            <li className="cart-step is-current">
              <span className="cart-step-num">1</span>
              <span>Giỏ hàng</span>
            </li>
            <HiOutlineChevronRight size={13} className="text-[#d1d5db]" />
            <li className="cart-step">
              <span className="cart-step-num">2</span>
              <span>Đặt hàng</span>
            </li>
            <HiOutlineChevronRight size={13} className="text-[#d1d5db]" />
            <li className="cart-step">
              <span className="cart-step-num">3</span>
              <span>Hoàn tất</span>
            </li>
          </ol>
        )}
      </div>

      {cartItems.length === 0 || !cartData ? (
        <div className="cart-shell py-[64px] px-[20px] flex flex-col items-center justify-center text-center">
          <h2 className="m-0! text-[19px]! sm:text-[21px]! font-semibold! text-[#111827]!">
            Giỏ hàng của bạn đang trống
          </h2>
          <p className="m-0! mt-[8px]! text-[13.5px]! text-[#6b7280]! max-w-[390px] leading-relaxed">
            Khám phá các sản phẩm công nghệ chính hãng tại TechShop và thêm vào
            giỏ để đặt mua nhanh chóng.
          </p>
          <Link to="/" className="cart-btn-primary mt-[22px] h-[42px]!">
            <span>Khám phá sản phẩm</span>
            <HiOutlineArrowRight size={15} className="cart-btn-arrow" />
          </Link>
        </div>
      ) : (
        <>
          {/* Unified Two-Tone Split Cart Sheet (zero empty void below left column) */}
          <div className="cart-shell">
            <div className="cart-split">
              {/* Left Workspace — Cart Items */}
              <div className="cart-items-pane">
                {/* Aligned Top Control Bar */}
                <div className="cart-col-head">
                  <div className="flex items-center justify-between sm:justify-start gap-[12px] min-w-0 w-full">
                    <Checkbox
                      indeterminate={isIndeterminate}
                      checked={isAllSelected}
                      onChange={handleSelectAll}
                    >
                      <span className="ml-[4px] text-[14px] font-medium text-[#111827]">
                        Chọn tất cả ({cartItems.length})
                      </span>
                    </Checkbox>

                    {selectedRowKeys.length > 0 && (
                      <>
                        <span
                          className="hidden sm:inline text-[#e2e8f0]"
                          aria-hidden="true"
                        >
                          |
                        </span>
                        <button
                          type="button"
                          onClick={() => openDeleteModal('selected')}
                          className="cart-clear-btn"
                        >
                          <HiOutlineTrash size={14} />
                          <span>
                            {isAllSelected ? 'Xóa tất cả' : 'Xóa đã chọn'}
                          </span>
                        </button>
                      </>
                    )}
                  </div>

                  <span className="cart-col-head-meta text-right">
                    Thành tiền
                  </span>
                  <span className="cart-col-head-meta text-center">
                    Số lượng
                  </span>
                  <span className="cart-col-head-meta" aria-hidden="true" />
                </div>

                {/* Items List */}
                <div className="flex-1">
                  {variantItems.map((item) => {
                    const originalPrice =
                      (item?.variant?.price || 0) * item.quantity;
                    const unitDiscounted = calculateUnitDiscountedPrice(item);
                    const lineDiscounted = calculateLineDiscountedPrice(item);
                    const discountPct = item?.product?.discount || 0;
                    const hasDiscount = discountPct > 0;
                    const displayTitle = getDisplayTitle(item);
                    const memoryLabel = getMemoryLabel(item.variant);
                    const thumbSrc =
                      item?.colorObj?.images?.[0] ||
                      item?.variant?.color?.[0]?.images?.[0] ||
                      '';
                    const isChecked = selectedRowKeys.includes(item.itemKey);

                    const stepperEl = (
                      <div className="cart-qty-stepper">
                        <button
                          type="button"
                          aria-label="Giảm số lượng"
                          disabled={item.quantity <= 1}
                          onClick={() =>
                            updateQuantity(item.itemKey, item.quantity - 1)
                          }
                          className="cart-qty-btn"
                        >
                          <HiOutlineMinus size={13} />
                        </button>
                        <span className="cart-qty-value">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Tăng số lượng"
                          onClick={() =>
                            updateQuantity(item.itemKey, item.quantity + 1)
                          }
                          className="cart-qty-btn"
                        >
                          <HiOutlinePlus size={13} />
                        </button>
                      </div>
                    );

                    const deleteBtnEl = (
                      <Tooltip title="Xóa sản phẩm">
                        <button
                          type="button"
                          aria-label="Xóa sản phẩm"
                          onClick={() => openDeleteModal('item', item)}
                          className="cart-remove-btn"
                        >
                          <HiOutlineTrash size={16} />
                        </button>
                      </Tooltip>
                    );

                    return (
                      <div
                        key={item.itemKey}
                        className={`cart-item-row ${
                          isChecked ? '' : 'is-unchecked'
                        }`}
                      >
                        <Checkbox
                          checked={isChecked}
                          onChange={(e) =>
                            handleSelectItem(item.itemKey, e.target.checked)
                          }
                          className="mt-[26px] sm:mt-0 shrink-0"
                        />

                        <Link
                          to={`/product/${item.product._id}`}
                          className="cart-item-thumb"
                        >
                          {thumbSrc ? (
                            <img src={thumbSrc} alt={displayTitle} />
                          ) : (
                            <span className="text-[11px] text-[#9ca3af]">
                              No image
                            </span>
                          )}
                        </Link>

                        {/* Product Info */}
                        <div className="min-w-0">
                          <div className="flex items-start gap-[8px]">
                            <Link
                              to={`/product/${item.product._id}`}
                              className="cart-item-title line-clamp-2"
                            >
                              {displayTitle}
                            </Link>
                            {hasDiscount && (
                              <span className="cart-discount-tag shrink-0 mt-[2px]">
                                -{discountPct}%
                              </span>
                            )}
                          </div>

                          <div className="mt-[6px] flex flex-wrap items-center gap-x-[8px] gap-y-[4px] text-[12.5px] text-[#64748b]">
                            {memoryLabel && (
                              <span className="text-[#475569]">
                                {memoryLabel}
                              </span>
                            )}

                            {memoryLabel && item?.color && (
                              <span
                                className="text-[#cbd5e1]"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                            )}

                            {item?.color && (
                              <span className="inline-flex items-center gap-[5px] text-[#475569]">
                                {item?.colorObj?.colorHex && (
                                  <span
                                    className="cart-color-dot"
                                    style={{
                                      backgroundColor: item.colorObj.colorHex,
                                    }}
                                  />
                                )}
                                <span>{item.color}</span>
                              </span>
                            )}
                          </div>

                          {item.branchName && (
                            <div className="mt-[6px] inline-flex items-center gap-[4px] text-[12px] text-[#64748b]">
                              <HiOutlineMapPin
                                size={13}
                                className="text-[#94a3b8] shrink-0"
                              />
                              <span className="truncate">
                                {item.branchName}
                              </span>
                            </div>
                          )}

                          {/* Mobile Price, Stepper & Delete */}
                          <div className="cart-mobile-controls">
                            <div className="flex items-baseline gap-[8px]">
                              <span className="text-[15.5px] font-semibold text-[#111827] tabular-nums">
                                {formatCurrency(lineDiscounted)}đ
                              </span>
                              {hasDiscount && (
                                <span className="text-[12.5px] text-[#9ca3af] line-through tabular-nums">
                                  {formatCurrency(originalPrice)}đ
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-[6px]">
                              {stepperEl}
                              {deleteBtnEl}
                            </div>
                          </div>
                        </div>

                        {/* Desktop Aligned Price Column */}
                        <div className="cart-desktop-price">
                          <span className="text-[15.5px] font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                            {formatCurrency(lineDiscounted)}đ
                          </span>
                          {hasDiscount && (
                            <span className="text-[12.5px] text-[#9ca3af] line-through tabular-nums whitespace-nowrap">
                              {formatCurrency(originalPrice)}đ
                            </span>
                          )}
                          {item.quantity > 1 && (
                            <span className="text-[11.5px] text-[#64748b] tabular-nums whitespace-nowrap">
                              {formatCurrency(unitDiscounted)}đ / sp
                            </span>
                          )}
                        </div>

                        {/* Desktop Aligned Quantity Column */}
                        <div className="cart-desktop-qty">{stepperEl}</div>

                        {/* Desktop Aligned Delete Column */}
                        <div className="cart-desktop-del">{deleteBtnEl}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Footer Bar anchoring the Left Workspace */}
                <div className="cart-items-footer">
                  <Link to="/" className="cart-continue-link">
                    <HiOutlineArrowLeft size={15} />
                    <span>Tiếp tục mua sắm</span>
                  </Link>

                  <div className="flex flex-wrap items-center gap-x-[16px] gap-y-[6px] text-[12.5px] text-[#64748b]">
                    <span className="inline-flex items-center gap-[5px]">
                      <HiOutlineTruck
                        size={15}
                        className="text-[#64748b] shrink-0"
                      />
                      <span>Giao nhanh toàn quốc</span>
                    </span>
                    <span className="inline-flex items-center gap-[5px]">
                      <HiOutlineArrowPath
                        size={15}
                        className="text-[#64748b] shrink-0"
                      />
                      <span>Hỗ trợ đổi trả chính hãng</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Two-Tone Summary / Invoice Rail */}
              <aside className="cart-summary-pane">
                <div className="cart-summary-sticky">
                  <div className="px-[18px] sm:px-[22px] h-[52px] border-b border-[#e5e7eb] flex items-center justify-between gap-[8px]">
                    <h2 className="m-0! text-[15px]! font-semibold! text-[#111827]!">
                      Tóm tắt đơn hàng
                    </h2>
                    <span className="cart-summary-badge">
                      {selectedTotalQty} sản phẩm
                    </span>
                  </div>

                  <div className="p-[18px] sm:p-[22px] flex flex-col gap-[14px]">
                    {/* Compact Itemized Invoice Preview */}
                    {selectedItems.length > 0 ? (
                      <div className="cart-invoice-list">
                        {selectedItems.slice(0, 3).map((item) => {
                          const title = getDisplayTitle(item);
                          const mem = getMemoryLabel(item.variant);
                          const linePrice = calculateLineDiscountedPrice(item);
                          return (
                            <div
                              key={`inv-${item.itemKey}`}
                              className="cart-invoice-line"
                            >
                              <div className="min-w-0 flex-1 text-[#475569] truncate">
                                <span className="font-medium text-[#1e293b]">
                                  {title}
                                </span>
                                {mem && (
                                  <span className="text-[#64748b]">
                                    {' '}
                                    · {mem}
                                  </span>
                                )}
                                <span className="text-[#64748b] tabular-nums">
                                  {' '}
                                  ×{item.quantity}
                                </span>
                              </div>
                              <span className="font-medium text-[#111827] tabular-nums shrink-0">
                                {formatCurrency(linePrice)}đ
                              </span>
                            </div>
                          );
                        })}

                        {selectedItems.length > 3 && (
                          <div className="text-[12px] text-[#64748b]">
                            + {selectedItems.length - 3} sản phẩm khác
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[12.5px] text-[#64748b] py-[4px]">
                        Chưa chọn sản phẩm nào để thanh toán.
                      </div>
                    )}

                    {/* Subtotal, Discount, Shipping */}
                    <div className="cart-invoice-dashed pt-[14px] flex flex-col gap-[10px]">
                      <div className="flex items-center justify-between gap-[12px] text-[13.5px]">
                        <span className="text-[#64748b]">Tạm tính</span>
                        <span className="font-medium text-[#111827] tabular-nums">
                          {formatCurrency(total)}đ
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

                      <div className="flex items-center justify-between gap-[12px] text-[13.5px]">
                        <span className="text-[#64748b]">Phí vận chuyển</span>
                        <span
                          className={`font-medium ${
                            selectedItems.length > 0
                              ? 'text-[#059669]'
                              : 'text-[#94a3b8]'
                          }`}
                        >
                          {selectedItems.length > 0 ? 'Miễn phí' : '0đ'}
                        </span>
                      </div>
                    </div>

                    {/* Grand Total */}
                    <div className="cart-invoice-dashed pt-[14px]">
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
                            {formatCurrency(finalTotal)}đ
                          </div>
                          {totalDiscount > 0 && (
                            <div className="text-[12px] font-medium text-[#059669] tabular-nums mt-[2px]">
                              Tiết kiệm {formatCurrency(totalDiscount)}đ
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Primary Checkout CTA */}
                    <div className="hidden lg:block pt-[2px]">
                      <button
                        type="button"
                        disabled={selectedItems.length === 0}
                        onClick={handleProceedToCheckout}
                        className="cart-btn-primary w-full"
                      >
                        <span>
                          {selectedTotalQty > 0
                            ? `Tiến hành đặt hàng (${selectedTotalQty})`
                            : 'Chọn sản phẩm để đặt hàng'}
                        </span>
                        {selectedTotalQty > 0 && (
                          <HiOutlineArrowRight
                            size={16}
                            className="cart-btn-arrow"
                          />
                        )}
                      </button>
                    </div>

                    {/* Quiet Payment & Authenticity Reassurance */}
                    <div className="pt-[14px] border-t border-[#e5e7eb] flex flex-col gap-[10px]">
                      <div className="flex items-center justify-between gap-[8px] flex-wrap">
                        <span className="text-[12px] text-[#64748b]">
                          Thanh toán
                        </span>
                        <div className="flex items-center gap-[5px]">
                          <span className="cart-pay-tag">
                            <span
                              className="cart-pay-dot"
                              style={{ backgroundColor: '#16a34a' }}
                            />
                            Tiền mặt
                          </span>
                          <span className="cart-pay-tag">
                            <img
                              src="/Logo-VNPAY-QR-1.webp"
                              alt="VNPay"
                              className="h-[16px] w-auto object-contain block"
                            />
                          </span>
                          <span className="cart-pay-tag">
                            <span
                              className="cart-pay-dot"
                              style={{ backgroundColor: '#ae2070' }}
                            />
                            MoMo
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-[6px] text-[12px] text-[#64748b]">
                        <HiOutlineShieldCheck
                          size={15}
                          className="text-[#475569] shrink-0"
                        />
                        <span>Hàng chính hãng 100% · Thanh toán bảo mật</span>
                      </div>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>

          {/* Mobile Sticky Checkout Bar */}
          <div className="cart-mobile-bar">
            <div className="min-w-0">
              <div className="text-[12px] text-[#64748b] leading-tight">
                Tổng thanh toán ({selectedTotalQty} sản phẩm)
              </div>
              <div className="text-[18px] font-bold text-[#111827] tabular-nums leading-snug mt-[2px]">
                {formatCurrency(finalTotal)}đ
              </div>
            </div>

            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={handleProceedToCheckout}
              className="cart-btn-primary h-[42px]! px-[20px]! text-[14px]! shrink-0"
            >
              <span>Đặt hàng</span>
              <HiOutlineArrowRight size={15} className="cart-btn-arrow" />
            </button>
          </div>
        </>
      )}

      {!loading && recommentProducts.length > 0 && (
        <div className="mt-[20px] w-full">
          <PreviewListProducts
            title="Sản phẩm có thể bạn quan tâm"
            products={recommentProducts}
            viewAll={false}
          />
        </div>
      )}
    </div>
  );
}

export default Cart;
