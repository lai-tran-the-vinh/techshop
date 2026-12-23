import React from 'react';
import { Button } from 'antd';
import { HiOutlineCheck } from 'react-icons/hi2';

const InboundSummary = ({
  inboundItems = [],
  inbound,
  totalQuantity = 0,
  totalValue = 0,
  handleSubmitInbound,
  loading = false,
}) => {
  return (
    <div className="adm-panel">
      <div className="adm-panel-head">
        <h2 className="adm-panel-title">
          {inbound ? 'Tóm tắt phiếu nhập' : 'Tóm tắt phiếu xuất'}
        </h2>
      </div>
      <div className="p-16 flex flex-col gap-10">
        <div className="flex items-center justify-between text-[13.5px]">
          <span className="text-[#64748b]">Số mặt hàng</span>
          <span className="font-semibold text-[#111827] tabular-nums">
            {inboundItems.length}
          </span>
        </div>
        <div className="flex items-center justify-between text-[13.5px]">
          <span className="text-[#64748b]">Tổng số lượng</span>
          <span className="font-semibold text-[#111827] tabular-nums">
            {totalQuantity.toLocaleString('vi-VN')}
          </span>
        </div>
        <div className="flex items-center justify-between text-[13.5px] pt-8 border-t border-[#f1f5f9]">
          <span className="text-[#64748b] font-medium">Tổng giá trị</span>
          <span className="text-[17px] font-bold text-[#cb1c22] tabular-nums">
            {totalValue.toLocaleString('vi-VN')}₫
          </span>
        </div>

        <Button
          type="primary"
          className="adm-btn-primary w-full mt-4"
          icon={<HiOutlineCheck size={16} />}
          onClick={handleSubmitInbound}
          disabled={inboundItems.length === 0}
          loading={loading}
        >
          {inbound ? 'Tạo phiếu nhập kho' : 'Tạo phiếu xuất kho'}
        </Button>
      </div>
    </div>
  );
};

export default InboundSummary;
