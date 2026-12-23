import { useEffect, useMemo, useState } from 'react';
import { useAppContext } from '@/contexts';
import { formatCurrency } from '@/helpers';
import {
  HiOutlineShoppingBag,
  HiOutlinePlus,
  HiOutlineMinus,
  HiOutlineTrash,
  HiOutlineUser,
  HiOutlinePhone,
  HiOutlineCreditCard,
  HiOutlineBuildingStorefront,
  HiOutlineCube,
  HiOutlinePhoto,
  HiOutlineChevronDown,
  HiOutlineExclamationCircle,
} from 'react-icons/hi2';
import {
  InputNumber,
  Modal,
  Select,
  Button,
  Input,
  Table,
  Popconfirm,
  notification,
} from 'antd';

const { Option } = Select;

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Tiền mặt tại quầy' },
  { value: 'vnpay', label: 'VNPay' },
  { value: 'bank', label: 'Chuyển khoản ngân hàng' },
  { value: 'cod', label: 'Thanh toán khi nhận hàng (COD)' },
];

const CreateOrderModal = ({
  visible,
  onCancel,
  onSubmit,
  loading,
  productsInInventory = [],
  branches = [],
  user,
  products = [],
}) => {
  const { message } = useAppContext();
  const [orderData, setOrderData] = useState({
    name: '',
    phone: '',
    items: [],
    paymentMethod: 'cash',
    branch: user?.branch,
  });
  const [selectedInventory, setSelectedInventory] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);
  const [quantity, setQuantity] = useState(1);

  const currentBranch = useMemo(
    () => branches.find((b) => b._id === user?.branch),
    [branches, user?.branch],
  );

  // Deduplicate variants per product inventory (since inventory.variants stores 1 entry per variant+color)
  const uniqueVariants = useMemo(() => {
    if (!selectedInventory?.variants) return [];
    const map = new Map();
    selectedInventory.variants.forEach((v) => {
      const id = v.variantId?._id;
      if (!id) return;
      if (!map.has(id)) {
        map.set(id, {
          id,
          name: v.variantId?.name || 'Mặc định',
          totalStock: Number(v.stock || 0),
        });
      } else {
        map.get(id).totalStock += Number(v.stock || 0);
      }
    });
    return Array.from(map.values());
  }, [selectedInventory]);

  // Matched full product record (for price, colorHex, images)
  const matchedProduct = useMemo(() => {
    const productId = selectedInventory?.product?._id;
    if (!productId) return null;
    return products.find((p) => p._id === productId) || null;
  }, [products, selectedInventory]);

  const matchedVariantDoc = useMemo(() => {
    if (!matchedProduct || !selectedVariantId) return null;
    return (
      matchedProduct.variants?.find((v) => v._id === selectedVariantId) || null
    );
  }, [matchedProduct, selectedVariantId]);

  // Colors available for selected variant with stock & hex
  const availableColors = useMemo(() => {
    if (!selectedInventory?.variants || !selectedVariantId) return [];
    return selectedInventory.variants
      .filter((v) => v.variantId?._id === selectedVariantId && v.variantColor)
      .map((v) => {
        const colorDoc = matchedVariantDoc?.color?.find(
          (c) =>
            (c.colorName || '').trim().toLowerCase() ===
            (v.variantColor || '').trim().toLowerCase(),
        );
        return {
          colorName: v.variantColor,
          colorHex: colorDoc?.colorHex || '#cbd5e1',
          image:
            colorDoc?.images?.[0] ||
            matchedProduct?.galleryImages?.[0] ||
            matchedVariantDoc?.color?.[0]?.images?.[0] ||
            null,
          stock: Number(v.stock || 0),
        };
      });
  }, [selectedInventory, selectedVariantId, matchedVariantDoc, matchedProduct]);

  const selectedColorInfo = useMemo(
    () => availableColors.find((c) => c.colorName === selectedColor) || null,
    [availableColors, selectedColor],
  );

  const selectedVariantPrice = useMemo(() => {
    if (!matchedVariantDoc) return 0;
    const basePrice = Number(matchedVariantDoc.price || 0);
    const discount = Number(matchedProduct?.discount || 0);
    if (discount > 0 && discount < 100) {
      return Math.round(basePrice * (1 - discount / 100));
    }
    return basePrice;
  }, [matchedVariantDoc, matchedProduct]);

  const resetPicker = () => {
    setSelectedInventory(null);
    setSelectedVariantId(null);
    setSelectedColor(null);
    setQuantity(1);
  };

  const resetForm = () => {
    setOrderData({
      name: '',
      phone: '',
      items: [],
      paymentMethod: 'cash',
      branch: user?.branch,
    });
    resetPicker();
  };

  const handleClose = () => {
    onCancel();
    resetForm();
  };

  useEffect(() => {
    if (!visible) {
      setOrderData({
        name: '',
        phone: '',
        items: [],
        paymentMethod: 'cash',
        branch: user?.branch,
      });
      setSelectedInventory(null);
      setSelectedVariantId(null);
      setSelectedColor(null);
      setQuantity(1);
    }
  }, [visible, user?.branch]);

  const addProductToCart = () => {
    if (
      !selectedInventory ||
      !selectedVariantId ||
      !selectedColor ||
      quantity <= 0
    ) {
      notification.warning({
        message: 'Thông tin chưa đầy đủ',
        description:
          'Vui lòng chọn sản phẩm, phân loại, màu sắc và số lượng hợp lệ.',
        duration: 4,
      });
      return;
    }

    const productId = selectedInventory.product?._id;
    const variantObj = uniqueVariants.find((v) => v.id === selectedVariantId);
    const maxStock = selectedColorInfo?.stock ?? 0;

    if (maxStock <= 0) {
      notification.warning({
        message: 'Sản phẩm đã hết hàng',
        description: 'Màu sắc này hiện không còn tồn kho tại chi nhánh.',
        duration: 4,
      });
      return;
    }

    const existingItemIndex = orderData.items.findIndex(
      (item) =>
        item.product === productId &&
        item.variant === selectedVariantId &&
        item.variantColor === selectedColor,
    );

    const existingQty =
      existingItemIndex >= 0 ? orderData.items[existingItemIndex].quantity : 0;

    if (existingQty + quantity > maxStock) {
      notification.warning({
        message: 'Vượt quá tồn kho chi nhánh',
        description: `Tồn kho hiện có ${maxStock} sản phẩm (đã chọn ${existingQty}).`,
        duration: 4,
      });
      return;
    }

    let newItems;
    if (existingItemIndex >= 0) {
      newItems = orderData.items.map((item, idx) =>
        idx === existingItemIndex
          ? { ...item, quantity: item.quantity + quantity }
          : item,
      );
    } else {
      newItems = [
        ...orderData.items,
        {
          product: productId,
          productName: selectedInventory.product?.name || 'Sản phẩm',
          variant: selectedVariantId,
          variantName: variantObj?.name || 'Mặc định',
          variantColor: selectedColor,
          colorHex: selectedColorInfo?.colorHex || '#cbd5e1',
          thumbnail: selectedColorInfo?.image || null,
          maxStock,
          quantity,
          price: selectedVariantPrice,
          branch: user?.branch,
        },
      ];
    }

    setOrderData((prev) => ({ ...prev, items: newItems }));
    resetPicker();
    message.success('Đã thêm sản phẩm vào đơn hàng');
  };

  const removeProductFromCart = (index) => {
    setOrderData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const updateCartItemQuantity = (index, newQuantity) => {
    if (newQuantity <= 0) {
      removeProductFromCart(index);
      return;
    }
    const target = orderData.items[index];
    if (target?.maxStock && newQuantity > target.maxStock) {
      message.warning(`Tồn kho tối đa là ${target.maxStock} sản phẩm`);
      return;
    }
    setOrderData((prev) => ({
      ...prev,
      items: prev.items.map((item, idx) =>
        idx === index ? { ...item, quantity: newQuantity } : item,
      ),
    }));
  };

  const totalUnits = useMemo(
    () => orderData.items.reduce((sum, item) => sum + item.quantity, 0),
    [orderData.items],
  );

  const totalAmount = useMemo(
    () =>
      orderData.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
      ),
    [orderData.items],
  );

  const handleSubmit = () => {
    if (!orderData.phone.trim()) {
      notification.warning({
        message: 'Thiếu số điện thoại',
        description: 'Vui lòng nhập số điện thoại khách hàng.',
        duration: 4,
      });
      return;
    }

    if (orderData.items.length === 0) {
      notification.warning({
        message: 'Chưa có sản phẩm',
        description: 'Vui lòng thêm ít nhất một sản phẩm vào đơn hàng.',
        duration: 4,
      });
      return;
    }

    const finalOrderData = {
      ...orderData,
      name: orderData.name.trim() || 'Khách lẻ',
      phone: orderData.phone.trim(),
      branch: user?.branch,
      totalPrice: totalAmount,
      source: 'counter',
    };

    onSubmit(finalOrderData);
  };

  return (
    <Modal
      className="aod-modal"
      title={
        <div className="aod-header-wrap">
          <div className="aod-header-main">
            <span className="aod-header-title">Tạo đơn hàng tại quầy</span>
            {currentBranch?.name && (
              <span className="aod-branch-pill">
                <HiOutlineBuildingStorefront size={13} />
                {currentBranch.name}
              </span>
            )}
          </div>
          <span className="aod-header-sub">
            Lập hóa đơn bán trực tiếp và tự động trừ tồn kho tại chi nhánh
          </span>
        </div>
      }
      open={visible}
      onCancel={handleClose}
      footer={[
        <Button key="cancel" onClick={handleClose} className="aod-modal-cancel">
          Hủy
        </Button>,
        <Button
          key="submit"
          type="primary"
          loading={loading}
          onClick={handleSubmit}
          className="ao-btn-create"
          style={{ height: 36 }}
        >
          Tạo đơn hàng
        </Button>,
      ]}
      width={940}
      centered
    >
      <div className="flex flex-col gap-14">
        {/* Section 1: Customer & Payment */}
        <div className="aod-section-card">
          <div className="aod-section-title">
            <HiOutlineUser size={17} style={{ color: '#64748b' }} />
            Thông tin khách hàng & Thanh toán
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div>
              <label className="aod-field-label">Tên khách hàng</label>
              <Input
                className="aod-input-height"
                placeholder="VD: Nguyễn Văn A (mặc định Khách lẻ)"
                prefix={<HiOutlineUser size={15} style={{ color: '#94a3b8' }} />}
                value={orderData.name}
                onChange={(e) =>
                  setOrderData((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </div>

            <div>
              <label className="aod-field-label">
                Số điện thoại <span className="aod-field-required">*</span>
              </label>
              <Input
                className="aod-input-height"
                placeholder="Nhập số điện thoại"
                prefix={<HiOutlinePhone size={15} style={{ color: '#94a3b8' }} />}
                value={orderData.phone}
                onChange={(e) =>
                  setOrderData((prev) => ({ ...prev, phone: e.target.value }))
                }
              />
            </div>

            <div>
              <label className="aod-field-label">
                <HiOutlineCreditCard size={14} style={{ color: '#64748b' }} />
                Phương thức thanh toán
              </label>
              <Select
                placeholder="Chọn phương thức"
                suffixIcon={<HiOutlineChevronDown size={15} />}
                className="w-full aod-select-height"
                value={orderData.paymentMethod}
                onChange={(value) =>
                  setOrderData((prev) => ({ ...prev, paymentMethod: value }))
                }
              >
                {PAYMENT_METHODS.map((method) => (
                  <Option key={method.value} value={method.value}>
                    {method.label}
                  </Option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {/* Section 2: Product Picker */}
        <div className="aod-section-card">
          <div className="aod-section-title">
            <HiOutlineCube size={17} style={{ color: '#64748b' }} />
            Chọn sản phẩm trong kho chi nhánh
          </div>

          <div className="grid grid-cols-12 gap-12 items-end">
            <div className="col-span-12 md:col-span-6">
              <label className="aod-field-label">
                Sản phẩm <span className="aod-field-required">*</span>
              </label>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Tìm và chọn sản phẩm..."
                suffixIcon={<HiOutlineChevronDown size={15} />}
                className="w-full aod-select-height"
                value={selectedInventory?.product?._id}
                onChange={(value) => {
                  const inv = productsInInventory.find(
                    (item) => item.product?._id === value,
                  );
                  setSelectedInventory(inv || null);
                  setSelectedVariantId(null);
                  setSelectedColor(null);
                  setQuantity(1);
                }}
              >
                {productsInInventory.map((inv) => (
                  <Option
                    key={inv._id}
                    value={inv.product?._id}
                    label={inv.product?.name || ''}
                  >
                    {inv.product?.name}
                  </Option>
                ))}
              </Select>
            </div>

            <div className="col-span-12 md:col-span-6">
              <label className="aod-field-label">
                Phân loại <span className="aod-field-required">*</span>
              </label>
              <Select
                placeholder="Chọn phiên bản"
                suffixIcon={<HiOutlineChevronDown size={15} />}
                className="w-full aod-select-height"
                value={selectedVariantId}
                disabled={!selectedInventory}
                onChange={(value) => {
                  setSelectedVariantId(value);
                  setSelectedColor(null);
                  setQuantity(1);
                }}
              >
                {uniqueVariants.map((variant) => (
                  <Option key={variant.id} value={variant.id}>
                    <div className="flex items-center justify-between gap-8">
                      <span className="truncate">{variant.name}</span>
                      <span className="text-[11.5px] text-[#94a3b8] shrink-0">
                        Tồn: {variant.totalStock}
                      </span>
                    </div>
                  </Option>
                ))}
              </Select>
            </div>

            <div className="col-span-12 md:col-span-4">
              <label className="aod-field-label">
                Màu sắc <span className="aod-field-required">*</span>
              </label>
              <Select
                placeholder="Chọn màu sắc"
                suffixIcon={<HiOutlineChevronDown size={15} />}
                className="w-full aod-select-height"
                value={selectedColor}
                disabled={!selectedVariantId}
                onChange={(value) => {
                  setSelectedColor(value);
                  setQuantity(1);
                }}
              >
                {availableColors.map((color) => (
                  <Option
                    key={color.colorName}
                    value={color.colorName}
                    disabled={color.stock <= 0}
                  >
                    <div className="flex items-center justify-between gap-8">
                      <span className="inline-flex items-center gap-6 truncate">
                        <span
                          className="aoc-color-swatch"
                          style={{ backgroundColor: color.colorHex }}
                        />
                        <span className="truncate">{color.colorName}</span>
                      </span>
                      <span className="text-[11.5px] text-[#94a3b8] shrink-0">
                        {color.stock > 0 ? `Tồn: ${color.stock}` : 'Hết hàng'}
                      </span>
                    </div>
                  </Option>
                ))}
              </Select>
            </div>

            <div className="col-span-5 md:col-span-2">
              <label className="aod-field-label">
                Số lượng <span className="aod-field-required">*</span>
              </label>
              <InputNumber
                min={1}
                max={selectedColorInfo?.stock || undefined}
                placeholder="Nhập SL"
                className="w-full aod-input-height flex! items-center!"
                value={quantity}
                onChange={(value) => setQuantity(value || 1)}
              />
            </div>

            <div className="col-span-7 md:col-span-3">
              <label className="aod-field-label">Đơn giá bán</label>
              <div className="aod-readonly-field">
                <span>
                  {selectedVariantPrice > 0
                    ? `${formatCurrency(selectedVariantPrice)}₫`
                    : '0₫'}
                </span>
              </div>
            </div>

            <div className="col-span-12 md:col-span-3">
              <Button
                className="w-full aoc-btn-add"
                icon={<HiOutlinePlus size={15} />}
                onClick={addProductToCart}
                disabled={
                  !selectedInventory || !selectedVariantId || !selectedColor
                }
              >
                Thêm vào đơn
              </Button>
            </div>
          </div>
        </div>

        {/* Section 3: Order Cart */}
        <div className="aod-section-card is-flush">
          <div className="aod-section-head">
            <div className="aod-section-title">
              <HiOutlineShoppingBag size={17} style={{ color: '#64748b' }} />
              Sản phẩm trong đơn
            </div>
            <span className="aod-count-badge">{totalUnits} sản phẩm</span>
          </div>

          {orderData.items.length === 0 ? (
            <div className="aoc-empty">
              <div className="aoc-empty-icon">
                <HiOutlineShoppingBag size={22} />
              </div>
              <div className="aoc-empty-title">
                Chưa có sản phẩm nào trong đơn
              </div>
              <div className="aoc-empty-desc">
                Chọn sản phẩm, phiên bản và màu sắc ở phía trên rồi nhấn &ldquo;Thêm vào đơn&rdquo;
              </div>
            </div>
          ) : (
            <>
              <Table
                className="ao-table"
                dataSource={orderData.items}
                pagination={false}
                size="small"
                scroll={{ x: 600 }}
                rowKey={(record) =>
                  `${record.product}-${record.variant}-${record.variantColor}`
                }
                columns={[
                  {
                    title: 'Sản phẩm',
                    width: '44%',
                    render: (_, item) => (
                      <div className="ao-item-row">
                        <div className="ao-item-thumb">
                          {item.thumbnail ? (
                            <img src={item.thumbnail} alt={item.productName} />
                          ) : (
                            <HiOutlinePhoto
                              size={16}
                              className="ao-item-thumb-placeholder"
                            />
                          )}
                        </div>
                        <div className="ao-item-info">
                          <span className="ao-item-name">
                            {item.productName}
                          </span>
                          <div className="flex items-center gap-6 flex-wrap mt-2">
                            <span className="text-[12px] text-[#64748b] truncate">
                              {item.variantName}
                            </span>
                            {item.variantColor && (
                              <span className="aoc-color-chip">
                                <span
                                  className="aoc-color-swatch"
                                  style={{ backgroundColor: item.colorHex }}
                                />
                                {item.variantColor}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ),
                  },
                  {
                    title: 'Đơn giá',
                    align: 'right',
                    render: (_, item) => (
                      <span className="text-[13px] text-[#475569] tabular-nums whitespace-nowrap">
                        {formatCurrency(item.price)}₫
                      </span>
                    ),
                  },
                  {
                    title: 'Số lượng',
                    align: 'center',
                    width: 120,
                    render: (_, item, index) => (
                      <div className="aoc-stepper">
                        <button
                          type="button"
                          className="aoc-stepper-btn"
                          disabled={item.quantity <= 1}
                          onClick={() =>
                            updateCartItemQuantity(index, item.quantity - 1)
                          }
                        >
                          <HiOutlineMinus size={13} />
                        </button>
                        <span className="aoc-stepper-val">{item.quantity}</span>
                        <button
                          type="button"
                          className="aoc-stepper-btn"
                          disabled={
                            item.maxStock && item.quantity >= item.maxStock
                          }
                          onClick={() =>
                            updateCartItemQuantity(index, item.quantity + 1)
                          }
                        >
                          <HiOutlinePlus size={13} />
                        </button>
                      </div>
                    ),
                  },
                  {
                    title: 'Thành tiền',
                    align: 'right',
                    render: (_, item) => (
                      <span className="ao-price">
                        {formatCurrency(item.price * item.quantity)}₫
                      </span>
                    ),
                  },
                  {
                    title: '',
                    align: 'center',
                    width: 48,
                    render: (_, __, index) => (
                      <Popconfirm
                        title="Xóa sản phẩm khỏi đơn?"
                        icon={
                          <HiOutlineExclamationCircle
                            size={17}
                            style={{ color: '#d97706', marginRight: 6 }}
                          />
                        }
                        onConfirm={() => removeProductFromCart(index)}
                        okText="Xóa"
                        cancelText="Hủy"
                        okButtonProps={{ danger: true }}
                      >
                        <Button
                          type="text"
                          danger
                          icon={<HiOutlineTrash size={15} />}
                          size="small"
                        />
                      </Popconfirm>
                    ),
                  },
                ]}
              />

              <div className="aod-total-bar">
                <span className="aod-total-meta">
                  Tổng cộng {totalUnits} sản phẩm
                </span>
                <div className="aod-total-right">
                  <span className="aod-total-label">Tổng thanh toán:</span>
                  <span className="aod-total-value">
                    {formatCurrency(totalAmount)}₫
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default CreateOrderModal;
