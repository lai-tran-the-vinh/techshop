export const ORDER_STATUS_META = {
  PENDING: {
    label: 'Chờ xử lý',
    color: '#b45309',
    dot: '#f59e0b',
    tone: 'amber',
  },
  PROCESSING: {
    label: 'Đang xử lý',
    color: '#0369a1',
    dot: '#0ea5e9',
    tone: 'sky',
  },
  CONFIRMED: {
    label: 'Đã xác nhận',
    color: '#1d4ed8',
    dot: '#3b82f6',
    tone: 'indigo',
  },
  SHIPPING: {
    label: 'Đang giao hàng',
    color: '#6d28d9',
    dot: '#8b5cf6',
    tone: 'violet',
  },
  DELIVERED: {
    label: 'Đã giao hàng',
    color: '#15803d',
    dot: '#22c55e',
    tone: 'emerald',
  },
  RETURN_REQUESTED: {
    label: 'Yêu cầu trả hàng',
    color: '#c2410c',
    dot: '#f97316',
    tone: 'orange',
  },
  CANCELLED: {
    label: 'Đã hủy',
    color: '#6b7280',
    dot: '#9ca3af',
    tone: 'rose',
  },
  RETURNED: {
    label: 'Đã trả hàng',
    color: '#6b7280',
    dot: '#9ca3af',
    tone: 'slate',
  },
};

export const PAYMENT_STATUS_META = {
  PENDING: { label: 'Chờ thanh toán', color: '#b45309', tone: 'amber' },
  COMPLETED: { label: 'Đã thanh toán', color: '#15803d', tone: 'emerald' },
  FAILED: { label: 'Thanh toán thất bại', color: '#cb1c22', tone: 'rose' },
  CANCELLED: { label: 'Thanh toán thất bại', color: '#cb1c22', tone: 'slate' },
  REFUNDED: { label: 'Đã hoàn tiền', color: '#2563eb', tone: 'blue' },
};

export const PAYMENT_METHOD_LABELS = {
  cod: 'Thanh toán khi nhận hàng',
  cash: 'Thanh toán khi nhận hàng',
  vnpay: 'Thanh toán qua VNPay',
  momo: 'Ví MoMo',
  bank: 'Chuyển khoản',
  bank_transfer: 'Chuyển khoản',
};

export const isOrderReturned = (order) =>
  Boolean(
    order?.isReturned ||
      order?.returnStatus === 'requested' ||
      order?.status === 'RETURNED' ||
      order?.status === 'RETURN_REQUESTED',
  );

export const groupOrderItems = (items = []) => {
  const map = new Map();
  items.forEach((item) => {
    const productId = item.product?._id || item.product || '';
    const variantId = item.variant?._id || item.variant || '';
    const color = (item.variantColor || item.color || '').trim().toLowerCase();
    const price = Number(item.price || 0);
    const warrantyId = item.warranty?._id || item.warranty?.name || '';
    const key = `${productId}::${variantId}::${color}::${price}::${warrantyId}`;

    if (map.has(key)) {
      const existing = map.get(key);
      existing.quantity += Number(item.quantity || 0);
    } else {
      map.set(key, {
        ...item,
        quantity: Number(item.quantity || 0),
      });
    }
  });
  return Array.from(map.values());
};

export const getOrderItemThumbnail = (item, productsMap) => {
  const targetColor = (item?.variantColor || item?.color || '')
    .trim()
    .toLowerCase();

  if (Array.isArray(item?.variant?.color)) {
    const matched = item.variant.color.find(
      (c) => (c.colorName || '').trim().toLowerCase() === targetColor,
    );
    if (matched?.images?.[0]) return matched.images[0];
    if (item.variant.color[0]?.images?.[0]) {
      return item.variant.color[0].images[0];
    }
  }

  if (item?.product?.galleryImages?.[0]) {
    return item.product.galleryImages[0];
  }

  if (item?.product?.images?.[0]) {
    return item.product.images[0];
  }

  const prod = productsMap?.get?.(item?.product?._id);
  if (prod) {
    const variant = prod.variants?.find((v) => v._id === item?.variant?._id);
    if (variant?.color?.length) {
      const matched = variant.color.find(
        (c) => (c.colorName || '').trim().toLowerCase() === targetColor,
      );
      if (matched?.images?.[0]) return matched.images[0];
      if (variant.color[0]?.images?.[0]) return variant.color[0].images[0];
    }
    if (prod.galleryImages?.[0]) return prod.galleryImages[0];
    if (prod.variants?.[0]?.color?.[0]?.images?.[0]) {
      return prod.variants[0].color[0].images[0];
    }
  }

  return null;
};

export const formatOrderItemMeta = (item) => {
  const variantName = item?.variant?.name?.trim() || '';
  const colorName = (item?.variantColor || item?.color || '').trim();

  if (
    variantName &&
    colorName &&
    variantName.toLowerCase().includes(colorName.toLowerCase())
  ) {
    return variantName;
  }
  return [variantName, colorName].filter(Boolean).join(' · ');
};

export const getOrderBranches = (order) => [
  ...new Set(
    (order?.items || []).map((item) => item?.branch?.name).filter(Boolean),
  ),
];
