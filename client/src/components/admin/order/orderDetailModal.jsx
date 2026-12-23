import { formatCurrency } from '@/helpers';
import {
  HiOutlineMapPin,
  HiOutlineUser,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineExclamationCircle,
  HiOutlineDocumentText,
  HiOutlineShoppingBag,
  HiOutlineAdjustmentsHorizontal,
  HiOutlinePhoto,
  HiOutlineClipboardDocument,
  HiOutlineCheck,
  HiOutlineCalendarDays,
  HiOutlineChevronDown,
} from 'react-icons/hi2';
import {
  Modal,
  Button,
  Steps,
  Select,
  Table,
  Space,
  Alert,
  Tooltip,
} from 'antd';
import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { useAppContext } from '@/contexts';

const { Option } = Select;

const STATUS_META = {
  PENDING: { label: 'Chờ xử lý', tone: 'amber' },
  PROCESSING: { label: 'Đang xử lý', tone: 'sky' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'indigo' },
  SHIPPING: { label: 'Đang giao hàng', tone: 'violet' },
  DELIVERED: { label: 'Đã giao hàng', tone: 'emerald' },
  RETURN_REQUESTED: { label: 'Yêu cầu trả hàng', tone: 'orange' },
  CANCELLED: { label: 'Đã hủy', tone: 'rose' },
  RETURNED: { label: 'Đã trả hàng', tone: 'slate' },
};

const PAYMENT_STATUS_META = {
  PENDING: { label: 'Chờ thanh toán', tone: 'amber' },
  COMPLETED: { label: 'Đã thanh toán', tone: 'emerald' },
  FAILED: { label: 'Thanh toán thất bại', tone: 'rose' },
  CANCELLED: { label: 'Đã hủy', tone: 'slate' },
  REFUNDED: { label: 'Đã hoàn tiền', tone: 'blue' },
};

const ALLOWED_NEXT_STATUSES = {
  PENDING: [
    { value: 'PROCESSING', label: 'Đang xử lý' },
    { value: 'CONFIRMED', label: 'Đã xác nhận' },
    { value: 'CANCELLED', label: 'Đã hủy' },
  ],
  PROCESSING: [
    { value: 'CONFIRMED', label: 'Đã xác nhận' },
    { value: 'CANCELLED', label: 'Đã hủy' },
  ],
  CONFIRMED: [{ value: 'SHIPPING', label: 'Đang giao hàng' }],
  SHIPPING: [{ value: 'DELIVERED', label: 'Đã giao hàng' }],
  DELIVERED: [],
  CANCELLED: [],
  RETURNED: [],
  RETURN_REQUESTED: [],
};

const PAYMENT_METHOD_LABELS = {
  cash: 'Thanh toán tiền mặt',
  vnpay: 'VNPay',
  momo: 'Ví MoMo',
  bank: 'Chuyển khoản ngân hàng',
  bank_transfer: 'Chuyển khoản ngân hàng',
  cod: 'Thanh toán khi nhận hàng (COD)',
};

const formatModalItemMeta = (item) => {
  const variantName = item.variant?.name?.trim() || '';
  const colorName = item.variantColor?.trim() || '';
  if (
    variantName &&
    colorName &&
    variantName.toLowerCase().includes(colorName.toLowerCase())
  ) {
    return variantName;
  }
  return [variantName, colorName].filter(Boolean).join(' · ') || 'Mặc định';
};

const groupModalItems = (items = []) => {
  const map = new Map();
  items.forEach((item) => {
    const productId = item.product?._id || item.product || '';
    const variantId = item.variant?._id || item.variant || '';
    const color = (item.variantColor || item.color || '').trim().toLowerCase();
    const price = Number(item.price || 0);
    const key = `${productId}::${variantId}::${color}::${price}`;

    if (map.has(key)) {
      map.get(key).quantity += Number(item.quantity || 0);
    } else {
      map.set(key, {
        ...item,
        quantity: Number(item.quantity || 0),
      });
    }
  });
  return Array.from(map.values());
};

const OrderDetailsModal = ({
  visible,
  onCancel,
  order,
  onUpdate,
  onConfirmReturn,
  getItemThumbnail,
  loading,
}) => {
  const { message } = useAppContext();
  const [editableOrder, setEditableOrder] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    if (order) {
      setEditableOrder({ ...order });
    }
  }, [order]);

  const groupedItems = useMemo(
    () => groupModalItems(editableOrder?.items || []),
    [editableOrder?.items],
  );

  const totalUnits = useMemo(
    () => groupedItems.reduce((sum, item) => sum + (item.quantity || 0), 0),
    [groupedItems],
  );

  if (!editableOrder) return null;

  const handleCopy = async (key, text, label) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      message.success(`Đã sao chép ${label}`);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      message.error('Không thể sao chép');
    }
  };

  const currentStatusMeta = STATUS_META[editableOrder.status] || {
    label: editableOrder.status,
    tone: 'slate',
  };

  const paymentMeta = PAYMENT_STATUS_META[editableOrder.paymentStatus] || {
    label: editableOrder.paymentStatus || '—',
    tone: 'slate',
  };

  const nextStatuses = ALLOWED_NEXT_STATUSES[order?.status] || [];
  const statusSelectOptions = [
    {
      value: order?.status,
      label: `${STATUS_META[order?.status]?.label || order?.status} (hiện tại)`,
    },
    ...nextStatuses.filter((opt) => opt.value !== order?.status),
  ];

  const hasChanges =
    editableOrder.status !== order?.status ||
    editableOrder.paymentStatus !== order?.paymentStatus ||
    editableOrder.paymentMethod !== order?.paymentMethod;

  const getStatusSteps = (status) => {
    const steps = [
      { title: 'Chờ xử lý' },
      { title: 'Đang xử lý' },
      { title: 'Đã xác nhận' },
      { title: 'Vận chuyển' },
      { title: 'Đã giao' },
    ];

    let current = 0;
    let statusType = 'process';

    switch (status) {
      case 'PENDING':
        current = 0;
        break;
      case 'PROCESSING':
        current = 1;
        break;
      case 'CONFIRMED':
        current = 2;
        break;
      case 'SHIPPING':
        current = 3;
        break;
      case 'DELIVERED':
        current = 4;
        statusType = 'finish';
        break;
      case 'CANCELLED':
        current = 1;
        statusType = 'error';
        break;
      case 'RETURNED':
      case 'RETURN_REQUESTED':
        current = 3;
        statusType = 'error';
        break;
      default:
        current = 0;
    }

    return { steps, current, status: statusType };
  };

  const handleSave = () => {
    onUpdate(editableOrder._id, {
      status: editableOrder.status,
      paymentStatus: editableOrder.paymentStatus,
      paymentMethod: editableOrder.paymentMethod,
    });
  };

  const stepInfo = getStatusSteps(editableOrder.status);
  const branchNames = [
    ...new Set(
      (editableOrder.items || [])
        .map((item) => item.branch?.name)
        .filter(Boolean),
    ),
  ].join(', ');

  return (
    <Modal
      className="aod-modal"
      title={
        <div className="aod-header-wrap">
          <div className="aod-header-main">
            <span className="aod-header-title">
              Đơn hàng #{editableOrder._id.slice(-8).toUpperCase()}
            </span>
            <span className={`ao-pill ${currentStatusMeta.tone}`}>
              <span className="ao-pill-dot" />
              {currentStatusMeta.label}
            </span>
          </div>
          <span className="aod-header-sub">
            <HiOutlineCalendarDays size={13} />
            Đặt lúc {dayjs(editableOrder.createdAt).format('DD/MM/YYYY · HH:mm')}
          </span>
        </div>
      }
      open={visible}
      onCancel={onCancel}
      footer={[
        <Button key="cancel" onClick={onCancel} className="aod-modal-cancel">
          Đóng
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={loading}
          disabled={!hasChanges}
          onClick={handleSave}
          className="ao-btn-create"
          style={{ height: 36 }}
        >
          Lưu thay đổi
        </Button>,
      ]}
      width={920}
      centered
    >
      <div className="flex flex-col gap-14">
        {/* Progress */}
        <div className="aod-section-card">
          <Steps
            current={stepInfo.current}
            status={stepInfo.status}
            items={stepInfo.steps}
            size="small"
          />
        </div>

        {/* Return Request Alert */}
        {editableOrder.isReturned &&
          editableOrder.returnStatus === 'requested' && (
            <Alert
              message="Khách hàng yêu cầu trả hàng"
              description={
                <div>
                  <p className="mb-8">
                    <strong>Lý do:</strong>{' '}
                    {editableOrder.returnReason || 'Khách hàng không ghi lý do'}
                  </p>
                  <Space>
                    <Button
                      type="primary"
                      size="small"
                      icon={<HiOutlineCheckCircle size={15} />}
                      onClick={() => onConfirmReturn('approved')}
                      loading={loading}
                    >
                      Chấp nhận trả hàng
                    </Button>
                    <Button
                      danger
                      size="small"
                      icon={<HiOutlineXCircle size={15} />}
                      onClick={() => onConfirmReturn('rejected')}
                      loading={loading}
                    >
                      Từ chối
                    </Button>
                  </Space>
                </div>
              }
              type="warning"
              showIcon
              icon={<HiOutlineExclamationCircle size={17} />}
              style={{ borderRadius: 10 }}
            />
          )}

        {/* Order Info + Customer/Recipient Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-24">
          <div className="aod-section-card">
            <div className="aod-section-title">
              <HiOutlineDocumentText size={17} style={{ color: '#64748b' }} />
              Thông tin đơn hàng
            </div>
            <div className="aod-info-row">
              <span className="aod-info-label">Mã đơn hàng</span>
              <span className="aod-info-val">
                <span className="font-mono text-[12.5px]">
                  {editableOrder._id}
                </span>
                <Tooltip
                  title={copiedKey === 'id' ? 'Đã sao chép' : 'Sao chép mã đơn'}
                >
                  <button
                    type="button"
                    className="ao-copy-btn"
                    onClick={() =>
                      handleCopy('id', editableOrder._id, 'mã đơn hàng')
                    }
                  >
                    {copiedKey === 'id' ? (
                      <HiOutlineCheck size={14} style={{ color: '#059669' }} />
                    ) : (
                      <HiOutlineClipboardDocument size={14} />
                    )}
                  </button>
                </Tooltip>
              </span>
            </div>
            <div className="aod-info-row">
              <span className="aod-info-label">Cập nhật cuối</span>
              <span className="aod-info-val tabular-nums">
                {dayjs(editableOrder.updatedAt).format('DD/MM/YYYY · HH:mm')}
              </span>
            </div>
            <div className="aod-info-row">
              <span className="aod-info-label">Chi nhánh</span>
              <span className="aod-info-val">{branchNames || 'Không có'}</span>
            </div>
            <div className="aod-info-row">
              <span className="aod-info-label">Phương thức TT</span>
              <span className="aod-info-val">
                {PAYMENT_METHOD_LABELS[
                  editableOrder.paymentMethod?.toLowerCase()
                ] || editableOrder.paymentMethod}
              </span>
            </div>
          </div>

          <div className="aod-section-card">
            <div className="aod-section-title">
              <HiOutlineUser size={17} style={{ color: '#64748b' }} />
              Khách hàng & Giao nhận
            </div>
            <div className="aod-info-row">
              <span className="aod-info-label">Người mua</span>
              <span className="aod-info-val">
                {editableOrder.buyer?.name || 'Khách lẻ'}
              </span>
            </div>
            <div className="aod-info-row">
              <span className="aod-info-label">Số điện thoại</span>
              <span className="aod-info-val tabular-nums">
                <span>{editableOrder.buyer?.phone || '—'}</span>
                {editableOrder.buyer?.phone && (
                  <Tooltip
                    title={
                      copiedKey === 'phone' ? 'Đã sao chép' : 'Sao chép SĐT'
                    }
                  >
                    <button
                      type="button"
                      className="ao-copy-btn"
                      onClick={() =>
                        handleCopy(
                          'phone',
                          editableOrder.buyer.phone,
                          'số điện thoại',
                        )
                      }
                    >
                      {copiedKey === 'phone' ? (
                        <HiOutlineCheck size={14} style={{ color: '#059669' }} />
                      ) : (
                        <HiOutlineClipboardDocument size={14} />
                      )}
                    </button>
                  </Tooltip>
                )}
              </span>
            </div>
            <div className="aod-info-row">
              <span className="aod-info-label">Người nhận</span>
              <span className="aod-info-val">
                {editableOrder.recipient?.name || '—'}
                {editableOrder.recipient?.phone
                  ? ` · ${editableOrder.recipient.phone}`
                  : ''}
              </span>
            </div>
            <div className="aod-info-row">
              <span className="aod-info-label">
                <HiOutlineMapPin size={14} />
                Địa chỉ giao
              </span>
              <span className="aod-info-val">
                {editableOrder.recipient?.address || '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Status Management */}
        <div className="aod-section-card">
          <div className="aod-section-title">
            <HiOutlineAdjustmentsHorizontal size={17} style={{ color: '#64748b' }} />
            Xử lý trạng thái đơn hàng
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-14 items-end">
            <div>
              <div className="aod-field-label">Trạng thái đơn hàng</div>
              <Select
                placeholder="Chọn trạng thái"
                suffixIcon={<HiOutlineChevronDown size={15} />}
                value={editableOrder.status}
                className="w-full aod-select-height"
                disabled={nextStatuses.length === 0}
                onChange={(value) =>
                  setEditableOrder({ ...editableOrder, status: value })
                }
              >
                {statusSelectOptions.map((option) => (
                  <Option key={option.value} value={option.value}>
                    {option.label}
                  </Option>
                ))}
              </Select>
            </div>

            <div>
              <div className="aod-field-label">Trạng thái thanh toán</div>
              <div className="aod-readonly-field">
                <span className={`ao-payment-status ${paymentMeta.tone}`}>
                  <span className="ao-payment-dot" />
                  {paymentMeta.label}
                </span>
                <span className="text-[12px] font-normal text-[#94a3b8]">
                  Tự động đồng bộ
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Order Items Table */}
        <div className="aod-section-card is-flush">
          <div className="aod-section-head">
            <div className="aod-section-title">
              <HiOutlineShoppingBag size={17} style={{ color: '#64748b' }} />
              Sản phẩm đặt hàng
            </div>
            <span className="aod-count-badge">{totalUnits} sản phẩm</span>
          </div>

          <Table
            className="ao-table"
            dataSource={groupedItems}
            pagination={false}
            size="small"
            scroll={{ x: 560 }}
            rowKey={(record, index) =>
              `${record.product?._id}-${record.variant?._id}-${record.variantColor || ''}-${index}`
            }
            columns={[
              {
                title: 'Sản phẩm',
                width: '48%',
                render: (_, item) => {
                  const thumb = getItemThumbnail ? getItemThumbnail(item) : null;
                  return (
                    <div className="ao-item-row">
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
                        <span className="ao-item-name">
                          {item.product?.name || 'Sản phẩm'}
                        </span>
                        <span className="text-[12px] text-[#64748b] truncate">
                          {formatModalItemMeta(item)}
                        </span>
                      </div>
                    </div>
                  );
                },
              },
              {
                title: 'SL',
                dataIndex: 'quantity',
                align: 'center',
                width: 72,
                render: (quantity) => (
                  <span className="ao-item-qty">×{quantity}</span>
                ),
              },
              {
                title: 'Đơn giá',
                dataIndex: 'price',
                align: 'right',
                render: (price) => (
                  <span className="text-[13px] text-[#475569] tabular-nums whitespace-nowrap">
                    {formatCurrency(price || 0)}₫
                  </span>
                ),
              },
              {
                title: 'Thành tiền',
                align: 'right',
                render: (_, item) => (
                  <span className="ao-price">
                    {formatCurrency((item.price || 0) * (item.quantity || 0))}₫
                  </span>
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
                {formatCurrency(editableOrder.totalPrice || 0)}₫
              </span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default OrderDetailsModal;
