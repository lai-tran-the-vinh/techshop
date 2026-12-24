import { useMemo, useState } from 'react';
import { Image } from 'antd';
import { formatCurrency } from '@/helpers';
import {
  HiOutlineArrowRight,
  HiOutlineEye,
  HiOutlinePhoto,
} from 'react-icons/hi2';
import { extractProductSpecSections } from '@/utils/productSpecs';

const HIGHLIGHT_KEYWORDS = [
  'cpu',
  'chip',
  'ram',
  'kích thước màn hình',
  'công nghệ màn hình',
  'độ phân giải',
  'tần số quét',
  'kháng nước',
];

const pickKeyHighlights = (sections, limit = 5) => {
  const allRows = sections.flatMap((s) => s.rows);
  if (allRows.length === 0) return [];

  const prioritized = [];
  const used = new Set();

  HIGHLIGHT_KEYWORDS.forEach((kw) => {
    if (prioritized.length >= limit) return;
    const found = allRows.find(
      (r) =>
        !used.has(r.key) &&
        String(r.label || '').toLowerCase().includes(kw) &&
        String(r.value || '').length <= 36,
    );
    if (found) {
      used.add(found.key);
      prioritized.push(found);
    }
  });

  for (const row of allRows) {
    if (prioritized.length >= limit) break;
    if (!used.has(row.key) && String(row.value || '').length <= 36) {
      used.add(row.key);
      prioritized.push(row);
    }
  }

  return prioritized;
};

export const ExpandedRowRender = ({ record, onOpenDetail }) => {
  const variants = Array.isArray(record?.variants) ? record.variants : [];
  const discount = Number(record?.discount) || 0;
  const hasCostColumn = variants.some((v) => Number(v?.cost) > 0);
  const [activeColorByVariant, setActiveColorByVariant] = useState({});

  const specSections = useMemo(
    () => extractProductSpecSections(record),
    [record],
  );
  const totalSpecCount = useMemo(
    () => specSections.reduce((sum, s) => sum + s.rows.length, 0),
    [specSections],
  );
  const keyHighlights = useMemo(
    () => pickKeyHighlights(specSections, 5),
    [specSections],
  );

  return (
    <div className="adm-exp-wrap">
      <div className="adm-exp-sheet">
      {variants.length === 0 ? (
        <div className="py-20 px-18 text-center text-[13px] text-[#64748b]">
          Sản phẩm chưa có phiên bản nào
        </div>
      ) : (
        <div className="adm-var-table">
          <div
            className={`adm-var-header${hasCostColumn ? ' has-cost' : ''}${
              discount > 0 ? ' has-discount' : ''
            }`}
          >
            <span>Phiên bản ({variants.length})</span>
            <span>Màu sắc</span>
            {hasCostColumn && <span className="text-right">Giá vốn</span>}
            <span className="text-right">Giá niêm yết</span>
            {discount > 0 && <span className="text-right">Giá sau giảm</span>}
          </div>

          {variants.map((variant, index) => {
            const variantKey = variant._id || String(index);
            const colors = Array.isArray(variant.color) ? variant.color : [];
            const activeColorIdx = activeColorByVariant[variantKey] ?? 0;
            const activeColor = colors[activeColorIdx] || colors[0];
            const thumb = activeColor?.images?.[0] || colors[0]?.images?.[0];

            const basePrice = Number(variant.price) || 0;
            const finalPrice =
              discount > 0
                ? Math.max(0, Math.round(basePrice * (1 - discount / 100)))
                : basePrice;
            const memoryLabel = [
              variant.memory?.ram && `RAM ${variant.memory.ram}`,
              variant.memory?.storage && `Bộ nhớ ${variant.memory.storage}`,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={variantKey}
                className={`adm-var-row${hasCostColumn ? ' has-cost' : ''}${
                  discount > 0 ? ' has-discount' : ''
                }`}
              >
                <div className="flex items-center gap-12 min-w-0">
                  <div className="adm-var-thumb">
                    {thumb ? (
                      <Image
                        src={thumb}
                        alt={variant.name}
                        width={40}
                        height={40}
                        style={{ objectFit: 'contain' }}
                        preview={{ mask: <HiOutlineEye size={14} /> }}
                      />
                    ) : (
                      <HiOutlinePhoto size={16} className="text-[#cbd5e1]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#0f172a] truncate">
                      {variant.name || `Phiên bản ${index + 1}`}
                    </div>
                    {memoryLabel && (
                      <div className="text-[12px] text-[#475569] mt-2">
                        {memoryLabel}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-6 flex-wrap">
                  {colors.length > 0 ? (
                    colors.map((color, cIdx) => {
                      const isSelected =
                        colors.length > 1 && cIdx === activeColorIdx;
                      return (
                        <button
                          key={color.id || color._id || cIdx}
                          type="button"
                          onClick={() =>
                            setActiveColorByVariant((prev) => ({
                              ...prev,
                              [variantKey]: cIdx,
                            }))
                          }
                          className={`adm-color-pill${
                            colors.length > 1 ? ' is-interactive' : ''
                          }${isSelected ? ' is-active' : ''}`}
                        >
                          {color.colorHex && (
                            <span
                              className="adm-color-dot"
                              style={{ backgroundColor: color.colorHex }}
                            />
                          )}
                          <span>{color.colorName}</span>
                        </button>
                      );
                    })
                  ) : (
                    <span className="text-[12.5px] text-[#94a3b8]">—</span>
                  )}
                </div>

                {hasCostColumn && (
                  <div className="adm-var-price-cell text-[13px] text-[#64748b] tabular-nums whitespace-nowrap">
                    <span className="adm-var-mobile-label">Giá vốn:</span>
                    <span>
                      {Number(variant.cost) > 0
                        ? `${formatCurrency(variant.cost)}₫`
                        : '—'}
                    </span>
                  </div>
                )}

                <div
                  className={`adm-var-price-cell text-[13.5px] tabular-nums whitespace-nowrap ${
                    discount > 0
                      ? 'text-[#64748b]'
                      : 'font-semibold text-[#111827]'
                  }`}
                >
                  <span className="adm-var-mobile-label">Giá niêm yết:</span>
                  <span className={discount > 0 ? 'line-through' : ''}>
                    {formatCurrency(basePrice)}₫
                  </span>
                </div>

                {discount > 0 && (
                  <div className="adm-var-price-cell text-[13.5px] font-semibold text-[#cb1c22] tabular-nums whitespace-nowrap">
                    <span className="adm-var-mobile-label">Sau giảm:</span>
                    <span>{formatCurrency(finalPrice)}₫</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Calm Key Specs Highlight Bar + Open Full Drawer Action */}
      {(keyHighlights.length > 0 || onOpenDetail) && (
        <div className="adm-exp-highlights">
          <div className="adm-exp-highlights-list">
            {keyHighlights.map((item) => (
              <div key={item.key} className="adm-exp-hl-item">
                <span className="adm-exp-hl-label">{item.label}:</span>
                <span className="adm-exp-hl-val">{item.value}</span>
              </div>
            ))}
          </div>

          {onOpenDetail && (
            <button
              type="button"
              onClick={() => onOpenDetail(record)}
              className="adm-exp-jump-btn"
            >
              <span>
                {totalSpecCount > 0
                  ? `Xem chi tiết & ${totalSpecCount} thông số`
                  : 'Xem chi tiết sản phẩm'}
              </span>
              <HiOutlineArrowRight size={13} />
            </button>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
