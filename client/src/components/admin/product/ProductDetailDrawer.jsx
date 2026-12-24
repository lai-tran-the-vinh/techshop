import { useMemo, useState } from 'react';
import { Button, Drawer, Image } from 'antd';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import {
  HiOutlineArrowTopRightOnSquare,
  HiOutlineEye,
  HiOutlinePencilSquare,
  HiOutlinePhoto,
} from 'react-icons/hi2';
import { formatCurrency } from '@/helpers';
import { extractProductSpecSections } from '@/utils/productSpecs';

function ProductDetailDrawer({
  open,
  product,
  onClose,
  onEdit,
  canUpdate = false,
}) {
  const [activeTab, setActiveTab] = useState('variants');
  const [selectedSpecGroup, setSelectedSpecGroup] = useState('ALL');
  const [activeColorByVariant, setActiveColorByVariant] = useState({});

  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const discount = Number(product?.discount) || 0;
  const hasCost = variants.some((v) => Number(v?.cost) > 0);

  const specSections = useMemo(
    () => extractProductSpecSections(product),
    [product],
  );
  const totalSpecCount = useMemo(
    () => specSections.reduce((sum, s) => sum + s.rows.length, 0),
    [specSections],
  );

  const galleryImages = useMemo(() => {
    const urls = new Set();
    variants.forEach((v) => {
      v?.color?.forEach((c) => {
        c?.images?.forEach((img) => {
          if (img) urls.add(img);
        });
      });
    });
    if (Array.isArray(product?.galleryImages)) {
      product.galleryImages.forEach((img) => {
        if (img) urls.add(img);
      });
    }
    return Array.from(urls);
  }, [variants, product?.galleryImages]);

  const hasDescription = Boolean(
    product?.description &&
      String(product.description).replace(/<[^>]*>/g, '').trim().length > 0,
  );
  const hasMediaTab = hasDescription || galleryImages.length > 0;

  const activeGroup =
    selectedSpecGroup === 'ALL' ||
    specSections.some((s) => s.title === selectedSpecGroup)
      ? selectedSpecGroup
      : 'ALL';

  const visibleSpecSections = useMemo(() => {
    if (activeGroup === 'ALL') return specSections;
    return specSections.filter((s) => s.title === activeGroup);
  }, [activeGroup, specSections]);

  const currentTab =
    activeTab === 'specs' && totalSpecCount === 0
      ? 'variants'
      : activeTab === 'media' && !hasMediaTab
        ? 'variants'
        : activeTab;

  const coverThumb = galleryImages[0] || null;

  return (
    <Drawer
      className="adm-drawer adm-prod-drawer"
      open={open}
      onClose={onClose}
      placement="right"
      width={680}
      title={
        product ? (
          <div className="flex items-center gap-10 sm:gap-12 min-w-0 pr-24">
            <div className="adm-prod-drawer-thumb">
              {coverThumb ? (
                <img src={coverThumb} alt={product.name} />
              ) : (
                <HiOutlinePhoto size={18} className="text-[#cbd5e1]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-6 sm:gap-8 flex-wrap">
                <span className="text-[14.5px] sm:text-[15.5px] font-semibold text-[#111827] truncate max-w-full">
                  {product.name}
                </span>
                <span
                  className={`adm-pill ${
                    product.isActive ? 'emerald' : 'slate'
                  }`}
                >
                  <span className="adm-pill-dot" />
                  {product.isActive ? 'Đang bán' : 'Ngừng bán'}
                </span>
                {discount > 0 && (
                  <span className="adm-pill rose">-{discount}%</span>
                )}
              </div>
              <div className="text-[12px] sm:text-[12.5px] text-[#64748b] font-normal mt-2 flex items-center gap-6 flex-wrap">
                <span>{product.category?.name || 'Chưa phân loại'}</span>
                {product.brand?.name && (
                  <>
                    <span className="text-[#cbd5e1]">·</span>
                    <span>{product.brand.name}</span>
                  </>
                )}
                {product.updatedAt && (
                  <>
                    <span className="text-[#cbd5e1] hidden sm:inline">·</span>
                    <span className="tabular-nums hidden sm:inline">
                      Cập nhật {dayjs(product.updatedAt).format('DD/MM/YYYY')}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          'Chi tiết sản phẩm'
        )
      }
      footer={
        product ? (
          <div className="adm-pd-footer">
            <Link
              to={`/product/${product._id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="adm-expand-ext-link"
            >
              <span>Xem trên cửa hàng</span>
              <HiOutlineArrowTopRightOnSquare size={14} />
            </Link>

            <div className="flex items-center gap-8 ml-auto">
              <Button
                className="adm-btn-default"
                style={{ height: 36 }}
                onClick={onClose}
              >
                Đóng
              </Button>
              {canUpdate && onEdit && (
                <Button
                  type="primary"
                  className="adm-btn-primary"
                  style={{ height: 36 }}
                  icon={<HiOutlinePencilSquare size={15} />}
                  onClick={() => {
                    onClose();
                    onEdit(product);
                  }}
                >
                  Chỉnh sửa
                </Button>
              )}
            </div>
          </div>
        ) : null
      }
    >
      {product && (
        <div className="adm-pd-shell">
          {/* Pinned Underline Tabs (zero height jump across tabs) */}
          <div className="adm-pd-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={currentTab === 'variants'}
              onClick={() => setActiveTab('variants')}
              className={`adm-exp-tab${
                currentTab === 'variants' ? ' is-active' : ''
              }`}
            >
              <span>Phiên bản & Giá</span>
              <span className="adm-exp-tab-count">{variants.length}</span>
            </button>

            {totalSpecCount > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={currentTab === 'specs'}
                onClick={() => setActiveTab('specs')}
                className={`adm-exp-tab${
                  currentTab === 'specs' ? ' is-active' : ''
                }`}
              >
                <span>Thông số kỹ thuật</span>
                <span className="adm-exp-tab-count">{totalSpecCount}</span>
              </button>
            )}

            {hasMediaTab && (
              <button
                type="button"
                role="tab"
                aria-selected={currentTab === 'media'}
                onClick={() => setActiveTab('media')}
                className={`adm-exp-tab${
                  currentTab === 'media' ? ' is-active' : ''
                }`}
              >
                <span>Mô tả & Hình ảnh</span>
                {galleryImages.length > 0 && (
                  <span className="adm-exp-tab-count">
                    {galleryImages.length}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Single Smooth Scrollable Drawer Body */}
          <div className="adm-pd-body">
            {currentTab === 'variants' && (
              <div className="flex flex-col gap-12">
                {variants.length === 0 ? (
                  <div className="py-32 text-center text-[13.5px] text-[#64748b]">
                    Sản phẩm chưa có phiên bản nào
                  </div>
                ) : (
                  variants.map((variant, index) => {
                    const vKey = variant._id || String(index);
                    const colors = Array.isArray(variant.color)
                      ? variant.color
                      : [];
                    const activeColorIdx = activeColorByVariant[vKey] ?? 0;
                    const activeColor = colors[activeColorIdx] || colors[0];
                    const thumb =
                      activeColor?.images?.[0] || colors[0]?.images?.[0];

                    const basePrice = Number(variant.price) || 0;
                    const finalPrice =
                      discount > 0
                        ? Math.max(
                            0,
                            Math.round(basePrice * (1 - discount / 100)),
                          )
                        : basePrice;
                    const memoryLabel = [
                      variant.memory?.ram && `RAM ${variant.memory.ram}`,
                      variant.memory?.storage &&
                        `Bộ nhớ ${variant.memory.storage}`,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <div key={vKey} className="adm-pd-var-row">
                        <div className="flex items-start gap-14">
                          <div className="adm-pd-var-thumb">
                            {thumb ? (
                              <Image
                                src={thumb}
                                alt={variant.name}
                                width={54}
                                height={54}
                                style={{ objectFit: 'contain' }}
                                preview={{ mask: <HiOutlineEye size={14} /> }}
                              />
                            ) : (
                              <HiOutlinePhoto
                                size={20}
                                className="text-[#cbd5e1]"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="adm-pd-var-top">
                              <div className="min-w-0">
                                <div className="text-[14px] font-semibold text-[#111827] leading-snug">
                                  {variant.name || `Phiên bản ${index + 1}`}
                                </div>
                                {memoryLabel && (
                                  <div className="text-[12.5px] text-[#64748b] mt-2">
                                    {memoryLabel}
                                  </div>
                                )}
                              </div>

                              <div className="adm-pd-var-prices tabular-nums">
                                <span className="text-[14.5px] font-semibold text-[#cb1c22]">
                                  {formatCurrency(finalPrice)}₫
                                </span>
                                {discount > 0 && (
                                  <span className="text-[12px] text-[#94a3b8] line-through">
                                    {formatCurrency(basePrice)}₫
                                  </span>
                                )}
                                {hasCost && Number(variant.cost) > 0 && (
                                  <span className="text-[11.5px] text-[#64748b] w-full sm:w-auto">
                                    Giá vốn: {formatCurrency(variant.cost)}₫
                                  </span>
                                )}
                              </div>
                            </div>

                            {colors.length > 0 && (
                              <div className="flex items-center gap-6 flex-wrap mt-10">
                                {colors.map((color, cIdx) => {
                                  const isSelected =
                                    colors.length > 1 &&
                                    cIdx === activeColorIdx;
                                  return (
                                    <button
                                      key={color.id || color._id || cIdx}
                                      type="button"
                                      onClick={() =>
                                        setActiveColorByVariant((prev) => ({
                                          ...prev,
                                          [vKey]: cIdx,
                                        }))
                                      }
                                      className={`adm-color-pill${
                                        colors.length > 1
                                          ? ' is-interactive'
                                          : ''
                                      }${isSelected ? ' is-active' : ''}`}
                                    >
                                      {color.colorHex && (
                                        <span
                                          className="adm-color-dot"
                                          style={{
                                            backgroundColor: color.colorHex,
                                          }}
                                        />
                                      )}
                                      <span>{color.colorName}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {currentTab === 'specs' && (
              <div className="flex flex-col gap-16">
                {specSections.length > 1 && (
                  <div className="adm-pd-pill-bar">
                    <button
                      type="button"
                      onClick={() => setSelectedSpecGroup('ALL')}
                      className={`adm-pd-pill-tab${
                        activeGroup === 'ALL' ? ' is-active' : ''
                      }`}
                    >
                      Tất cả ({totalSpecCount})
                    </button>
                    {specSections.map((sec) => (
                      <button
                        key={sec.title}
                        type="button"
                        onClick={() => setSelectedSpecGroup(sec.title)}
                        className={`adm-pd-pill-tab${
                          activeGroup === sec.title ? ' is-active' : ''
                        }`}
                      >
                        {sec.title} ({sec.rows.length})
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-18">
                  {visibleSpecSections.map((section) => (
                    <div key={section.title}>
                      {(activeGroup === 'ALL' ||
                        specSections.length === 1) && (
                        <h3 className="m-0! mb-8! text-[13.5px]! font-semibold! text-[#111827]!">
                          {section.title}
                        </h3>
                      )}
                      <div className="adm-pd-spec-list">
                        {section.rows.map((row) => (
                          <div key={row.key} className="adm-pd-spec-row">
                            <span className="adm-spec-label">{row.label}</span>
                            <span className="adm-spec-val">{row.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currentTab === 'media' && (
              <div className="flex flex-col gap-20">
                {galleryImages.length > 0 && (
                  <div>
                    <h3 className="m-0! mb-10! text-[13.5px]! font-semibold! text-[#111827]!">
                      Thư viện hình ảnh ({galleryImages.length})
                    </h3>
                    <Image.PreviewGroup>
                      <div className="adm-pd-gallery-grid">
                        {galleryImages.map((src, idx) => (
                          <div
                            key={`${src}-${idx}`}
                            className="adm-exp-gallery-item"
                          >
                            <Image
                              src={src}
                              alt={`${product.name} ${idx + 1}`}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'contain',
                              }}
                              preview={{ mask: <HiOutlineEye size={15} /> }}
                            />
                          </div>
                        ))}
                      </div>
                    </Image.PreviewGroup>
                  </div>
                )}

                {hasDescription && (
                  <div>
                    <h3 className="m-0! mb-8! text-[13.5px]! font-semibold! text-[#111827]!">
                      Mô tả sản phẩm
                    </h3>
                    <div
                      className="adm-prod-prose"
                      dangerouslySetInnerHTML={{ __html: product.description }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}

export default ProductDetailDrawer;
