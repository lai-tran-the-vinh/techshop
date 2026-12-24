import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '@/helpers';
import { HiOutlineArrowTopRightOnSquare, HiOutlinePhoto } from 'react-icons/hi2';
import { extractProductSpecSections } from '@/utils/productSpecs';

export const ExpandedRowRender = ({ record }) => {
  const [activeSpecTab, setActiveSpecTab] = useState('ALL');

  const variants = Array.isArray(record?.variants) ? record.variants : [];
  const discount = Number(record?.discount) || 0;
  const hasCostColumn = variants.some((v) => Number(v?.cost) > 0);

  const specSections = useMemo(
    () => extractProductSpecSections(record),
    [record],
  );

  const totalSpecCount = useMemo(
    () => specSections.reduce((sum, s) => sum + s.rows.length, 0),
    [specSections],
  );

  const visibleSpecSections = useMemo(() => {
    if (activeSpecTab === 'ALL') return specSections;
    return specSections.filter((s) => s.title === activeSpecTab);
  }, [activeSpecTab, specSections]);

  return (
    <div className="adm-expand-wrap">
      {/* Variants Section */}
      {variants.length > 0 && (
        <section className="adm-expand-block">
          <div className="adm-expand-block-head">
            <span className="adm-expand-block-title">
              Phiên bản & Giá bán
              <span className="adm-expand-count">({variants.length})</span>
            </span>
            {record?._id && (
              <Link
                to={`/product/${record._id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="adm-expand-ext-link"
              >
                <span>Xem trang sản phẩm</span>
                <HiOutlineArrowTopRightOnSquare size={14} />
              </Link>
            )}
          </div>

          <div className="adm-var-list">
            <div
              className={`adm-var-header${hasCostColumn ? ' has-cost' : ''}${
                discount > 0 ? ' has-discount' : ''
              }`}
            >
              <span>Phiên bản</span>
              <span>Màu sắc</span>
              {hasCostColumn && <span className="text-right">Giá vốn</span>}
              <span className="text-right">Giá niêm yết</span>
              {discount > 0 && <span className="text-right">Giá sau giảm</span>}
            </div>

            {variants.map((variant, index) => {
              const thumb = variant.color?.[0]?.images?.[0];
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
                  key={variant._id || index}
                  className={`adm-var-row${hasCostColumn ? ' has-cost' : ''}${
                    discount > 0 ? ' has-discount' : ''
                  }`}
                >
                  <div className="flex items-center gap-12 min-w-0">
                    <div className="adm-var-thumb">
                      {thumb ? (
                        <img src={thumb} alt={variant.name} />
                      ) : (
                        <HiOutlinePhoto size={16} className="text-[#cbd5e1]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[#111827] truncate">
                        {variant.name || `Phiên bản ${index + 1}`}
                      </div>
                      {memoryLabel && (
                        <div className="text-[12px] text-[#64748b] mt-2">
                          {memoryLabel}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-6 flex-wrap">
                    {variant.color?.length > 0 ? (
                      variant.color.map((color, cIdx) => (
                        <span
                          key={color.id || color._id || cIdx}
                          className="adm-color-pill"
                        >
                          {color.colorHex && (
                            <span
                              className="adm-color-dot"
                              style={{ backgroundColor: color.colorHex }}
                            />
                          )}
                          <span>{color.colorName}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-[12.5px] text-[#94a3b8]">—</span>
                    )}
                  </div>

                  {hasCostColumn && (
                    <div className="text-right text-[13px] text-[#64748b] tabular-nums whitespace-nowrap">
                      {Number(variant.cost) > 0
                        ? `${formatCurrency(variant.cost)}₫`
                        : '—'}
                    </div>
                  )}

                  <div
                    className={`text-right text-[13.5px] tabular-nums whitespace-nowrap ${
                      discount > 0
                        ? 'text-[#64748b] line-through'
                        : 'font-semibold text-[#111827]'
                    }`}
                  >
                    {formatCurrency(basePrice)}₫
                  </div>

                  {discount > 0 && (
                    <div className="text-right text-[13.5px] font-semibold text-[#cb1c22] tabular-nums whitespace-nowrap">
                      {formatCurrency(finalPrice)}₫
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Technical Specifications Section */}
      {specSections.length > 0 && (
        <section className="adm-expand-block">
          <div className="adm-spec-card">
            <div className="adm-spec-header">
              <span className="adm-expand-block-title">
                Thông số kỹ thuật
                <span className="adm-expand-count">({totalSpecCount})</span>
              </span>

              {specSections.length > 1 && (
                <div className="adm-spec-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSpecTab === 'ALL'}
                    onClick={() => setActiveSpecTab('ALL')}
                    className={`adm-spec-tab${
                      activeSpecTab === 'ALL' ? ' is-active' : ''
                    }`}
                  >
                    Tất cả
                  </button>
                  {specSections.map((sec) => (
                    <button
                      key={sec.title}
                      type="button"
                      role="tab"
                      aria-selected={activeSpecTab === sec.title}
                      onClick={() => setActiveSpecTab(sec.title)}
                      className={`adm-spec-tab${
                        activeSpecTab === sec.title ? ' is-active' : ''
                      }`}
                    >
                      {sec.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              {visibleSpecSections.map((section) => (
                <div key={section.title} className="adm-spec-group">
                  {activeSpecTab === 'ALL' && specSections.length > 1 && (
                    <div className="adm-spec-group-title">{section.title}</div>
                  )}
                  <div className="adm-spec-grid">
                    {(() => {
                      const hasAnyLong = section.rows.some(
                        (r) => String(r.value || '').length > 48,
                      );
                      const useSingleCol =
                        hasAnyLong && section.rows.length <= 3;

                      return section.rows.map((row) => {
                        const isWide =
                          useSingleCol || String(row.value || '').length > 48;
                        return (
                          <div
                            key={row.key}
                            className={`adm-spec-cell${
                              isWide ? ' is-wide' : ''
                            }`}
                          >
                            <span className="adm-spec-label">{row.label}</span>
                            <span className="adm-spec-val">{row.value}</span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {variants.length === 0 && specSections.length === 0 && (
        <div className="py-20 text-center text-[13px] text-[#64748b]">
          Chưa có phiên bản và thông số kỹ thuật cho sản phẩm này
        </div>
      )}
    </div>
  );
};
