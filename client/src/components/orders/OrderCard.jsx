import dayjs from 'dayjs';
import { Tooltip } from 'antd';
import {
  HiOutlineCheck,
  HiOutlineClipboardDocument,
  HiOutlinePhoto,
} from 'react-icons/hi2';
import { formatCurrency } from '@/helpers';
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  formatOrderItemMeta,
  getOrderBranches,
  getOrderItemThumbnail,
  groupOrderItems,
} from '@/utils/orderHelpers';
import '@/styles/order-card.css';

function OrderCard({
  order,
  getItemThumbnail,
  showCustomer = false,
  showBranch = false,
  onCopyId,
  isCopied = false,
  onViewDetail,
  detailLabel = 'Xem chi tiết',
  paymentMethodLabels = PAYMENT_METHOD_LABELS,
  extraActions = null,
}) {
  if (!order) return null;

  const statusMeta = ORDER_STATUS_META[order.status] || {
    label: order.status || 'Không xác định',
    color: '#6b7280',
    dot: '#9ca3af',
  };
  const payStatusMeta = PAYMENT_STATUS_META[order.paymentStatus];
  const methodKey = order.paymentMethod?.toLowerCase?.() || '';
  const paymentMethodText =
    paymentMethodLabels[methodKey] || order.paymentMethod || '';

  const groupedItems = groupOrderItems(order.items || []);
  const branches = showBranch ? getOrderBranches(order) : [];
  const hasReturnRequest =
    Boolean(order.isReturned || order.returnStatus === 'requested') &&
    order.status !== 'RETURNED';

  const resolveThumb = getItemThumbnail || getOrderItemThumbnail;

  return (
    <article className="oc-card">
      {/* Header */}
      <div className="oc-header">
        <div className="oc-header-meta">
          <div className="inline-flex items-center gap-[3px]">
            <span className="oc-order-code">
              #{(order._id || '').slice(-8).toUpperCase()}
            </span>
            {onCopyId && (
              <Tooltip title={isCopied ? 'Đã sao chép' : 'Sao chép mã đơn'}>
                <button
                  type="button"
                  className="oc-copy-btn"
                  onClick={() => onCopyId(order._id)}
                  aria-label="Sao chép mã đơn hàng"
                >
                  {isCopied ? (
                    <HiOutlineCheck size={14} style={{ color: '#059669' }} />
                  ) : (
                    <HiOutlineClipboardDocument size={14} />
                  )}
                </button>
              </Tooltip>
            )}
          </div>

          <span className="oc-sep">·</span>
          <span className="text-[#6b7280] tabular-nums">
            {order.createdAt
              ? dayjs(order.createdAt).format('DD/MM/YYYY HH:mm')
              : '—'}
          </span>

          {showCustomer && (
            <>
              <span className="oc-sep">·</span>
              <span className="font-medium text-[#111827]">
                {order.buyer?.name || 'Khách lẻ'}
              </span>
              {order.buyer?.phone && (
                <span className="text-[#6b7280] tabular-nums">
                  ({order.buyer.phone})
                </span>
              )}
            </>
          )}

          {showBranch && branches.length > 0 && (
            <>
              <span className="oc-sep">·</span>
              <span className="text-[#4b5563]">{branches.join(', ')}</span>
            </>
          )}
        </div>

        <div className="oc-status-group">
          {hasReturnRequest && (
            <span className="oc-return-note">Yêu cầu trả hàng</span>
          )}
          <span
            className="oc-status-badge"
            style={{ color: statusMeta.color }}
          >
            <span
              className="oc-status-dot"
              style={{ backgroundColor: statusMeta.dot }}
            />
            <span>{statusMeta.label}</span>
          </span>
        </div>
      </div>

      {/* Items */}
      <div className="oc-items">
        {groupedItems.length === 0 ? (
          <div className="py-[14px] text-[13px] text-[#6b7280]">
            Không có sản phẩm
          </div>
        ) : (
          groupedItems.map((item, idx) => {
            const thumb = resolveThumb(item);
            const metaText = formatOrderItemMeta(item);
            const subtotal = (item.price || 0) * (item.quantity || 1);

            return (
              <div
                key={item._id || `${item.product?._id}-${item.variant?._id}-${idx}`}
                className="oc-item-row"
              >
                <div className="oc-item-thumb">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item?.product?.name || 'Sản phẩm'}
                    />
                  ) : (
                    <HiOutlinePhoto size={18} className="text-[#cbd5e1]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-medium text-[#111827] leading-snug line-clamp-1">
                    {item?.product?.name || 'Sản phẩm'}
                  </div>
                  <div className="text-[12.5px] text-[#6b7280] mt-[2px] flex flex-wrap items-center gap-x-[6px] gap-y-[1px]">
                    {metaText && <span>{metaText}</span>}
                    {metaText && <span className="text-[#d1d5db]">·</span>}
                    <span className="tabular-nums">
                      Số lượng: ×{item.quantity || 1}
                    </span>
                  </div>
                  {item?.warranty && (
                    <div className="text-[12px] text-[#b45309] mt-[2px]">
                      Bảo hành: {item.warranty.name}
                    </div>
                  )}
                </div>

                <div className="text-[13.5px] font-semibold text-[#111827] shrink-0 tabular-nums">
                  {formatCurrency(subtotal)}₫
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="oc-footer">
        <div className="text-[12.5px] text-[#6b7280] flex flex-wrap items-center gap-x-[8px] gap-y-[2px]">
          {paymentMethodText && <span>{paymentMethodText}</span>}
          {paymentMethodText && payStatusMeta && (
            <span className="oc-sep">·</span>
          )}
          {payStatusMeta && (
            <span
              className="font-medium"
              style={{ color: payStatusMeta.color }}
            >
              {payStatusMeta.label}
            </span>
          )}
        </div>

        <div className="oc-footer-right">
          <div className="text-[13.5px] text-[#4b5563] tabular-nums">
            Tổng tiền:{' '}
            <strong className="text-[15px] font-semibold text-[#cb1c22]">
              {formatCurrency(order.totalPrice || 0)}₫
            </strong>
          </div>

          {extraActions}

          {onViewDetail && (
            <button
              type="button"
              onClick={() => onViewDetail(order)}
              className="oc-btn-detail"
            >
              {detailLabel}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default OrderCard;
