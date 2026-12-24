import React, { useMemo, useState } from 'react';
import { HiOutlineChevronRight } from 'react-icons/hi2';
import { extractProductSpecSections } from '@/utils/productSpecs';

const COMPACT_ROW_LIMIT = 8;

const SpecRowsList = ({ rows }) => (
  <div className="pd-spec-list">
    {rows.map((item, idx) => (
      <div key={`${item.key || item.label}-${idx}`} className="pd-spec-row">
        <span className="pd-spec-label">{item.label}</span>
        <span className="pd-spec-value">{item.value}</span>
      </div>
    ))}
  </div>
);

const ProductSpecification = ({ product, compact = false, onOpenDetail }) => {
  const [activeGroup, setActiveGroup] = useState('ALL');

  const sections = useMemo(
    () => extractProductSpecSections(product),
    [product],
  );
  const allRows = useMemo(
    () => sections.flatMap((s) => s.rows),
    [sections],
  );

  const visibleSections = useMemo(() => {
    if (activeGroup === 'ALL') return sections;
    return sections.filter((s) => s.title === activeGroup);
  }, [activeGroup, sections]);

  if (allRows.length === 0) {
    return (
      <div>
        {compact && (
          <h2 className="pd-section-title mb-[14px]!">Thông số kỹ thuật</h2>
        )}
        <p className="m-0 py-[20px] text-center text-[13.5px] text-[#6b7280]">
          Chưa có thông số kỹ thuật chi tiết
        </p>
      </div>
    );
  }

  if (compact) {
    const previewRows = allRows.slice(0, COMPACT_ROW_LIMIT);
    return (
      <div>
        <div className="flex items-baseline justify-between gap-[10px] mb-[12px]">
          <h2 className="pd-section-title">Thông số kỹ thuật</h2>
          <span className="text-[12.5px] text-[#6b7280] tabular-nums shrink-0">
            {allRows.length} mục
          </span>
        </div>

        <SpecRowsList rows={previewRows} />

        {onOpenDetail && allRows.length > COMPACT_ROW_LIMIT && (
          <button
            type="button"
            onClick={onOpenDetail}
            className="pd-spec-more-btn"
          >
            <span>Xem cấu hình chi tiết</span>
            <HiOutlineChevronRight size={15} />
          </button>
        )}
      </div>
    );
  }

  // Full specification view inside Drawer
  return (
    <div className="flex flex-col gap-[16px]">
      {sections.length > 1 && (
        <div className="pd-spec-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeGroup === 'ALL'}
            onClick={() => setActiveGroup('ALL')}
            className={`pd-spec-tab${activeGroup === 'ALL' ? ' is-active' : ''}`}
          >
            Tất cả
          </button>
          {sections.map((section) => (
            <button
              key={section.title}
              type="button"
              role="tab"
              aria-selected={activeGroup === section.title}
              onClick={() => setActiveGroup(section.title)}
              className={`pd-spec-tab${
                activeGroup === section.title ? ' is-active' : ''
              }`}
            >
              {section.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-[20px]">
        {visibleSections.map((section) => (
          <div key={section.title}>
            {(activeGroup === 'ALL' || sections.length === 1) && (
              <h3 className="pd-spec-group-title">{section.title}</h3>
            )}
            <SpecRowsList rows={section.rows} />
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProductSpecification;
