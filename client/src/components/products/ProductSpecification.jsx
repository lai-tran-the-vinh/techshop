import React from 'react';
import { IoChevronForward, IoListOutline } from 'react-icons/io5';
import { extractProductSpecSections } from '@/utils/productSpecs';

const COMPACT_ROW_LIMIT = 10;

const SpecRowsTable = ({ rows }) => (
  <div className="rounded-[10px] border border-gray-200/80 overflow-hidden divide-y divide-gray-100">
    {rows.map((item, idx) => (
      <div
        key={`${item.label}-${idx}`}
        className={`grid grid-cols-12 gap-[12px] px-[14px] py-[10px] text-[13.5px] leading-snug ${
          idx % 2 === 0 ? 'bg-[#fafafa]' : 'bg-white'
        }`}
      >
        <div className="col-span-5 text-[#6b7280] font-normal">
          {item.label}
        </div>
        <div className="col-span-7 text-[#111827] font-medium whitespace-pre-line break-words">
          {item.value}
        </div>
      </div>
    ))}
  </div>
);

const ProductSpecification = ({ product, compact = false, onOpenDetail }) => {
  const sections = extractProductSpecSections(product);
  const allRows = sections.flatMap((s) => s.rows);

  if (allRows.length === 0) {
    return (
      <div>
        {compact && (
          <h2 className="pd-section-title mb-[14px]!">
            Thông số kỹ thuật
          </h2>
        )}
        <div className="rounded-[10px] border border-gray-200/80 bg-[#fafafa] py-[24px] px-[16px] flex flex-col items-center justify-center gap-[6px] text-center">
          <IoListOutline size={24} className="text-gray-400" />
          <p className="m-0 text-[14px] font-medium text-gray-600">
            Chưa có thông số kỹ thuật chi tiết
          </p>
        </div>
      </div>
    );
  }

  if (compact) {
    const previewRows = allRows.slice(0, COMPACT_ROW_LIMIT);
    return (
      <div>
        <h2 className="pd-section-title mb-[14px]!">
          Thông số kỹ thuật
        </h2>

        <SpecRowsTable rows={previewRows} />

        {onOpenDetail && allRows.length > COMPACT_ROW_LIMIT && (
          <button
            type="button"
            onClick={onOpenDetail}
            className="pd-btn-secondary w-full mt-[14px]"
          >
            <span>Xem cấu hình chi tiết ({allRows.length} mục)</span>
            <IoChevronForward size={14} />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[18px]">
      {sections.map((section) => (
        <div key={section.title}>
          <h3 className="m-0! mb-[10px]! text-[15px] font-semibold text-[#111827]">
            {section.title}
          </h3>
          <SpecRowsTable rows={section.rows} />
        </div>
      ))}
    </div>
  );
};

export default ProductSpecification;
