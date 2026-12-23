import React from 'react';
import { Modal } from 'antd';
import { HiOutlineDocumentText, HiOutlineCube } from 'react-icons/hi2';

const InboundConfirmModal = ({
  inbound,
  open,
  onClose,
  onConfirm,
  loading,
  previewData,
  branches = [],
  title,
  confirmText,
}) => {
  const modalTitle =
    title || (inbound ? 'Xác nhận nhập kho' : 'Xác nhận xuất kho');
  const okLabel =
    confirmText || (inbound ? 'Xác nhận nhập' : 'Xác nhận xuất');

  return (
    <Modal
      className="adm-modal is-subtle-body"
      title={modalTitle}
      open={open}
      centered
      onOk={onConfirm}
      onCancel={onClose}
      okText={okLabel}
      cancelText="Hủy"
      okButtonProps={{ className: 'adm-btn-primary', style: { height: 36 } }}
      cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
      confirmLoading={loading}
      width={600}
    >
      {previewData && (
        <div className="adm-modal-stack">
          <div className="adm-modal-section">
            <div className="adm-modal-section-title">
              <span className="adm-modal-section-title-left">
                <HiOutlineDocumentText size={17} />
                Thông tin phiếu {inbound ? 'nhập' : 'xuất'}
              </span>
            </div>
            <div className="adm-kv-list">
              <div className="adm-kv-row">
                <span className="adm-kv-label">Chi nhánh</span>
                <span className="adm-kv-val">
                  {branches.find((b) => b._id === previewData.branchId)?.name ||
                    '—'}
                </span>
              </div>
              <div className="adm-kv-row">
                <span className="adm-kv-label">
                  {inbound ? 'Ngày nhập' : 'Ngày xuất'}
                </span>
                <span className="adm-kv-val tabular-nums">
                  {new Date().toLocaleDateString('vi-VN')}
                </span>
              </div>
              <div className="adm-kv-row">
                <span className="adm-kv-label">Số mặt hàng / Tổng SL</span>
                <span className="adm-kv-val tabular-nums">
                  {previewData.items.length} dòng · {previewData.totalItems} sản
                  phẩm
                </span>
              </div>
              {previewData.note && (
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Ghi chú</span>
                  <span className="adm-kv-val font-normal text-[#475569]">
                    {previewData.note}
                  </span>
                </div>
              )}
              <div className="adm-kv-row">
                <span className="adm-kv-label">Tổng giá trị</span>
                <span className="adm-kv-val text-[16px] font-bold text-[#cb1c22] tabular-nums">
                  {previewData.totalValue.toLocaleString('vi-VN')}₫
                </span>
              </div>
            </div>
          </div>

          <div className="adm-modal-section is-flush">
            <div className="adm-modal-section-head">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineCube size={17} />
                  Danh sách sản phẩm ({previewData.items.length})
                </span>
              </div>
            </div>
            <div style={{ maxHeight: 240, overflowY: 'auto' }}>
              {previewData.items.map((item, index) => (
                <div
                  key={index}
                  className="px-16 py-11 flex items-center justify-between gap-12 border-b border-[#f1f5f9] last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#111827] truncate">
                      {item.productName}
                    </div>
                    <div className="text-[12px] text-[#64748b] mt-2">
                      {item.variantName}
                      {item.variantColor ? ` · ${item.variantColor}` : ''} · ×
                      {item.quantity}
                    </div>
                  </div>
                  <div className="text-[13.5px] font-semibold text-[#111827] tabular-nums shrink-0">
                    {item.total.toLocaleString('vi-VN')}₫
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default InboundConfirmModal;
