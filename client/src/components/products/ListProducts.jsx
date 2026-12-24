import { useMemo, useState } from 'react';
import { Drawer, Pagination, Slider } from 'antd';
import { Link, useSearchParams } from 'react-router-dom';
import {
  HiOutlineAdjustmentsHorizontal,
  HiOutlineArrowPath,
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlineXMark,
} from 'react-icons/hi2';
import CardProduct from './Card';
import { BannerSlot } from '@/components/app';
import '@styles/category-list.css';

const PRICE_RANGES = [
  { label: 'Dưới 2 triệu', value: [0, 2000000] },
  { label: '2 – 4 triệu', value: [2000000, 4000000] },
  { label: '4 – 7 triệu', value: [4000000, 7000000] },
  { label: '7 – 13 triệu', value: [7000000, 13000000] },
  { label: '13 – 20 triệu', value: [13000000, 20000000] },
  { label: '20 – 30 triệu', value: [20000000, 30000000] },
  { label: 'Trên 30 triệu', value: [30000000, 100000000] },
];

const SORT_OPTIONS = [
  { key: null, label: 'Nổi bật' },
  { key: 1, label: 'Giá thấp đến cao' },
  { key: 2, label: 'Giá cao đến thấp' },
];

const SLIDER_MIN = 0;
const SLIDER_MAX = 100000000;

const DEFAULT_FILTER = {
  price: null,
  color: null,
  ram: null,
  storage: null,
  priceRange: null,
};

const formatVnd = (amount) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);

const isSameBrand = (a, b) => {
  if (!a || !b) return false;
  if (typeof a === 'object' && typeof b === 'object') {
    if (a._id && b._id) return a._id === b._id;
    return (a.name || '').toLowerCase() === (b.name || '').toLowerCase();
  }
  const nameA = typeof a === 'object' ? a.name : a;
  const nameB = typeof b === 'object' ? b.name : b;
  return (nameA || '').toLowerCase() === (nameB || '').toLowerCase();
};

const isSamePriceTuple = (a, b) =>
  Array.isArray(a) && Array.isArray(b) && a[0] === b[0] && a[1] === b[1];

function FilterSection({ title, isOpen, onToggle, children }) {
  return (
    <div className="cat-filter-section">
      <button
        type="button"
        onClick={onToggle}
        className="cat-filter-toggle"
        aria-expanded={isOpen}
      >
        <span className="cat-filter-title">{title}</span>
        <HiOutlineChevronDown
          size={15}
          className={`text-[#6b7280] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>
      {isOpen && <div className="px-[18px] pb-[14px]">{children}</div>}
    </div>
  );
}

function ListProducts(properties) {
  const {
    brands = [],
    sort,
    filter = DEFAULT_FILTER,
    setSort,
    loading = false,
    setFilter,
    products = [],
    title,
    currentBrand,
    setCurrentBrand,
    filteredProducts = [],
    categoryConfig,
    allCategories = [],
    currentCategoryId,
  } = properties;

  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [openSections, setOpenSections] = useState({
    price: true,
    ram: true,
    storage: true,
  });

  const categoryTitle =
    (typeof title === 'string' ? title : title?.name) ||
    categoryConfig?.name ||
    'Danh mục sản phẩm';

  const categoryDescription =
    categoryConfig?.description?.trim() ||
    `Tổng hợp các sản phẩm ${categoryTitle.toLowerCase()} chính hãng, đa dạng cấu hình và bảo hành uy tín tại TechShop.`;

  const siblingCategories = useMemo(
    () =>
      (Array.isArray(allCategories) ? allCategories : []).filter(
        (cat) => cat?._id && cat?.name && cat?.isActive !== false,
      ),
    [allCategories],
  );

  const _page = Math.max(1, parseInt(searchParams.get('_page') || '1', 10));
  const _limit = Math.max(1, parseInt(searchParams.get('_limit') || '12', 10));

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / _limit));
  const safePage = Math.min(_page, totalPages);
  const startIndex = (safePage - 1) * _limit;
  const paginatedProducts = filteredProducts.slice(
    startIndex,
    startIndex + _limit,
  );

  const resetPageParam = () => {
    if (_page !== 1) {
      setSearchParams(
        { _page: '1', _limit: _limit.toString() },
        { replace: true, preventScrollReset: true },
      );
    }
  };

  const toggleSection = (key, defaultOpen = false) => {
    setOpenSections((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? defaultOpen),
    }));
  };

  const handleBrandClick = (brand) => {
    if (brand === 'Tất cả' || isSameBrand(brand, currentBrand)) {
      setCurrentBrand('');
    } else {
      setCurrentBrand(brand);
    }
    resetPageParam();
  };

  const handleFilterReset = () => {
    setFilter({ ...DEFAULT_FILTER });
    setCurrentBrand('');
    setSort(null);
    resetPageParam();
  };

  const handleSortChange = (value) => {
    setSort(value);
    resetPageParam();
  };

  const handlePriceBracketClick = (rangeValue) => {
    setFilter((prev) => ({
      ...prev,
      price: isSamePriceTuple(prev.price, rangeValue) ? null : rangeValue,
      priceRange: null,
    }));
    resetPageParam();
  };

  const handleClearPrice = () => {
    setFilter((prev) => ({
      ...prev,
      price: null,
      priceRange: null,
    }));
    resetPageParam();
  };

  const handlePriceRangeChange = (value) => {
    const isFullRange = value[0] === SLIDER_MIN && value[1] === SLIDER_MAX;
    setFilter((prev) => ({
      ...prev,
      priceRange: isFullRange ? null : value,
      price: null,
    }));
    resetPageParam();
  };

  const handleToggleFilterValue = (filterType, value) => {
    setFilter((prev) => {
      const currentVal = prev[filterType]?.label;
      const isSame =
        typeof currentVal === 'string' && typeof value === 'string'
          ? currentVal.trim().toLowerCase() === value.trim().toLowerCase()
          : currentVal === value;
      return {
        ...prev,
        [filterType]: isSame ? null : { label: value },
      };
    });
    resetPageParam();
  };

  const handlePaginationChange = (page, pageSize) => {
    setSearchParams(
      { _page: page.toString(), _limit: pageSize.toString() },
      { preventScrollReset: false },
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const memoryOptions = useMemo(() => {
    const ramMap = new Map();
    const storageMap = new Map();

    products.forEach((product) => {
      if (!Array.isArray(product?.variants)) return;
      product.variants.forEach((variant) => {
        const ram = variant?.memory?.ram;
        if (ram && typeof ram === 'string') {
          const norm = ram.trim().toLowerCase();
          if (norm && !ramMap.has(norm)) {
            ramMap.set(norm, ram.trim().toUpperCase());
          }
        }
        const storage = variant?.memory?.storage;
        if (storage && typeof storage === 'string') {
          const norm = storage.trim().toLowerCase();
          if (norm && !storageMap.has(norm)) {
            storageMap.set(norm, storage.trim().toUpperCase());
          }
        }
      });
    });

    const sortBySize = (a, b) => {
      const numA = parseFloat(a) || 0;
      const numB = parseFloat(b) || 0;
      const mulA = a.includes('TB') ? 1024 : 1;
      const mulB = b.includes('TB') ? 1024 : 1;
      return numA * mulA - numB * mulB;
    };

    return {
      ram: Array.from(ramMap.values()).sort(sortBySize),
      storage: Array.from(storageMap.values()).sort(sortBySize),
    };
  }, [products]);

  const filterableExtraFields = useMemo(() => {
    const fields =
      categoryConfig?.configFields?.extraFields?.filter(
        (field) => field.filterable,
      ) || [];

    return fields
      .map((field) => {
        const values = [
          ...new Set(
            products
              .map((p) => p?.attributes?.[field.name])
              .filter((v) => v !== undefined && v !== null && v !== ''),
          ),
        ];
        return { field, values };
      })
      .filter((item) => item.values.length > 0);
  }, [categoryConfig, products]);

  const activeFilterChips = useMemo(() => {
    const chips = [];

    if (currentBrand && currentBrand !== 'Tất cả') {
      const brandLabel =
        typeof currentBrand === 'object' ? currentBrand.name : currentBrand;
      if (brandLabel) {
        chips.push({
          key: 'brand',
          label: `Hãng: ${brandLabel}`,
          onRemove: () => {
            setCurrentBrand('');
            resetPageParam();
          },
        });
      }
    }

    if (Array.isArray(filter.price)) {
      const matched = PRICE_RANGES.find((r) =>
        isSamePriceTuple(r.value, filter.price),
      );
      chips.push({
        key: 'price',
        label: matched
          ? matched.label
          : `${formatVnd(filter.price[0])}đ – ${formatVnd(filter.price[1])}đ`,
        onRemove: handleClearPrice,
      });
    } else if (Array.isArray(filter.priceRange)) {
      chips.push({
        key: 'priceRange',
        label: `${formatVnd(filter.priceRange[0])}đ – ${formatVnd(filter.priceRange[1])}đ`,
        onRemove: handleClearPrice,
      });
    }

    if (filter.ram?.label) {
      chips.push({
        key: 'ram',
        label: `RAM: ${String(filter.ram.label).toUpperCase()}`,
        onRemove: () => handleToggleFilterValue('ram', filter.ram.label),
      });
    }

    if (filter.storage?.label) {
      chips.push({
        key: 'storage',
        label: `Dung lượng: ${String(filter.storage.label).toUpperCase()}`,
        onRemove: () =>
          handleToggleFilterValue('storage', filter.storage.label),
      });
    }

    filterableExtraFields.forEach(({ field }) => {
      const val = filter[field.name]?.label;
      if (val !== undefined && val !== null) {
        const displayVal =
          typeof val === 'boolean' ? (val ? 'Có' : 'Không') : String(val);
        chips.push({
          key: `extra-${field.name}`,
          label: `${field.label}: ${displayVal}`,
          onRemove: () => handleToggleFilterValue(field.name, val),
        });
      }
    });

    return chips;
  }, [currentBrand, filter, filterableExtraFields]);

  const hasActiveFilters = activeFilterChips.length > 0;
  const sliderValues = Array.isArray(filter.priceRange)
    ? filter.priceRange
    : [SLIDER_MIN, SLIDER_MAX];
  const isAllPriceSelected = !filter.price && !filter.priceRange;

  const renderFilterSections = () => (
    <>
      <FilterSection
        title="Mức giá"
        isOpen={openSections.price ?? true}
        onToggle={() => toggleSection('price', true)}
      >
        <div className="grid grid-cols-2 gap-[6px]">
          <button
            type="button"
            onClick={handleClearPrice}
            className={`cat-filter-chip ${
              isAllPriceSelected ? 'is-selected' : ''
            }`}
          >
            Tất cả
          </button>

          {PRICE_RANGES.map((range) => {
            const selected = isSamePriceTuple(filter.price, range.value);
            return (
              <button
                type="button"
                key={range.label}
                onClick={() => handlePriceBracketClick(range.value)}
                className={`cat-filter-chip ${selected ? 'is-selected' : ''}`}
              >
                {range.label}
              </button>
            );
          })}
        </div>

        <div className="mt-[12px] pt-[11px] border-t border-[#f1f5f9]">
          <div className="text-[12px] font-medium text-[#6b7280] mb-[4px]">
            Khoảng giá tùy chọn
          </div>
          <div className="cat-price-slider px-[6px]">
            <Slider
              range
              min={SLIDER_MIN}
              max={SLIDER_MAX}
              value={sliderValues}
              step={500000}
              onChange={handlePriceRangeChange}
              tooltip={{
                formatter: (value) => `${formatVnd(value)}đ`,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11.5px] text-[#6b7280] mt-[4px] tabular-nums">
            <span>{formatVnd(sliderValues[0])}đ</span>
            <span>{formatVnd(sliderValues[1])}đ</span>
          </div>
        </div>
      </FilterSection>

      {memoryOptions.ram.length > 0 && (
        <FilterSection
          title="RAM"
          isOpen={openSections.ram ?? true}
          onToggle={() => toggleSection('ram', true)}
        >
          <div className="flex flex-wrap gap-[6px]">
            {memoryOptions.ram.map((ramLabel) => {
              const selected =
                filter.ram?.label?.toString().trim().toLowerCase() ===
                ramLabel.toLowerCase();
              return (
                <button
                  type="button"
                  key={ramLabel}
                  onClick={() => handleToggleFilterValue('ram', ramLabel)}
                  className={`cat-filter-chip is-spec ${
                    selected ? 'is-selected' : ''
                  }`}
                >
                  {ramLabel}
                </button>
              );
            })}
          </div>
        </FilterSection>
      )}

      {memoryOptions.storage.length > 0 && (
        <FilterSection
          title="Dung lượng"
          isOpen={openSections.storage ?? true}
          onToggle={() => toggleSection('storage', true)}
        >
          <div className="flex flex-wrap gap-[6px]">
            {memoryOptions.storage.map((storageLabel) => {
              const selected =
                filter.storage?.label?.toString().trim().toLowerCase() ===
                storageLabel.toLowerCase();
              return (
                <button
                  type="button"
                  key={storageLabel}
                  onClick={() =>
                    handleToggleFilterValue('storage', storageLabel)
                  }
                  className={`cat-filter-chip is-spec ${
                    selected ? 'is-selected' : ''
                  }`}
                >
                  {storageLabel}
                </button>
              );
            })}
          </div>
        </FilterSection>
      )}

      {filterableExtraFields.map(({ field, values }) => {
        const useRows = values.some(
          (v) => typeof v === 'string' && v.length > 20,
        );
        return (
          <FilterSection
            key={field.name}
            title={field.label}
            isOpen={openSections[field.name] ?? false}
            onToggle={() => toggleSection(field.name, false)}
          >
            {useRows ? (
              <div className="flex flex-col gap-[6px]">
                {values.map((value) => {
                  const selected = filter[field.name]?.label === value;
                  const label =
                    typeof value === 'boolean'
                      ? value
                        ? 'Có'
                        : 'Không'
                      : String(value);
                  return (
                    <button
                      type="button"
                      key={String(value)}
                      onClick={() => handleToggleFilterValue(field.name, value)}
                      className={`cat-option-row ${
                        selected ? 'is-selected' : ''
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap gap-[6px]">
                {values.map((value) => {
                  const selected = filter[field.name]?.label === value;
                  const label =
                    typeof value === 'boolean'
                      ? value
                        ? 'Có'
                        : 'Không'
                      : String(value);
                  return (
                    <button
                      type="button"
                      key={String(value)}
                      onClick={() => handleToggleFilterValue(field.name, value)}
                      className={`cat-filter-chip px-[12px]! ${
                        selected ? 'is-selected' : ''
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </FilterSection>
        );
      })}
    </>
  );

  return (
    <div className="cat-page w-full pb-[40px]">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-[6px] text-[13px] text-[#6b7280] py-[12px] px-[12px] sm:px-0 overflow-x-auto whitespace-nowrap"
      >
        <Link to="/" className="cat-breadcrumb-link">
          Trang chủ
        </Link>
        <HiOutlineChevronRight
          size={13}
          className="text-[#9ca3af] shrink-0"
        />
        <span className="text-[#111827] font-medium truncate">
          {categoryTitle}
        </span>
      </nav>

      {/* Unified Cohesive Catalog Surface */}
      <div className="cat-shell">
        {/* Top Category Header Band */}
        <header className="px-[16px] sm:px-[22px] pt-[18px] pb-[16px] border-b border-[#e5e7eb]">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-[12px]">
            <div className="min-w-0">
              <h1 className="cat-page-title">{categoryTitle}</h1>
              <p className="cat-page-desc">{categoryDescription}</p>
            </div>

            {siblingCategories.length > 1 && (
              <nav
                aria-label="Danh mục khác"
                className="flex items-center gap-[6px] flex-wrap shrink-0"
              >
                {siblingCategories.map((cat) => {
                  const isCurrent =
                    cat._id === (currentCategoryId || categoryConfig?._id);
                  return (
                    <Link
                      key={cat._id}
                      to={`/product/all/${cat._id}`}
                      className={`cat-sibling-tab ${
                        isCurrent ? 'is-active' : ''
                      }`}
                    >
                      {cat.name}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Category Hero Banner (FPT Shop layout: below title & tabs, above brand strip) */}
          <BannerSlot
            position="CATEGORY_TOP"
            categoryId={currentCategoryId || categoryConfig?._id}
            variant="category-hero"
            className="mt-[16px]"
          />

          {brands.length > 0 && (
            <div className="mt-[14px] pt-[14px] border-t border-[#f1f5f9] flex flex-wrap items-center gap-[8px]">
              <span className="text-[12.5px] font-medium text-[#6b7280] mr-[2px]">
                Thương hiệu:
              </span>
              <button
                type="button"
                onClick={() => handleBrandClick('Tất cả')}
                className={`cat-brand-chip ${!currentBrand ? 'is-active' : ''}`}
              >
                Tất cả
              </button>

              {brands.map((brand) => {
                const selected = isSameBrand(brand, currentBrand);
                return (
                  <button
                    type="button"
                    key={brand._id || brand.name}
                    title={brand.name}
                    onClick={() => handleBrandClick(brand)}
                    className={`cat-brand-chip ${selected ? 'is-active' : ''}`}
                  >
                    {brand?.logo ? (
                      <img
                        src={brand.logo}
                        alt={brand.name}
                        className="h-[17px] max-w-[80px] object-contain block"
                      />
                    ) : (
                      <span>{brand.name}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Integrated Two-Column Split Body */}
        <div className="cat-split">
          {/* Desktop Left Filter Column */}
          <aside className="cat-sidebar-pane">
            <div className="cat-sidebar-sticky">
              <div className="px-[18px] h-[48px] shrink-0 border-b border-[#f1f5f9] flex items-center justify-between gap-[8px]">
                <div className="flex items-center gap-[7px]">
                  <HiOutlineAdjustmentsHorizontal
                    size={16}
                    className="text-[#4b5563] shrink-0"
                  />
                  <span className="text-[15px] font-medium text-[#111827]">
                    Bộ lọc
                  </span>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleFilterReset}
                    className="cat-reset-btn"
                  >
                    <HiOutlineArrowPath size={13} />
                    <span>Đặt lại</span>
                  </button>
                )}
              </div>

              <div className="cat-sidebar-scroll">
                {renderFilterSections()}
                <BannerSlot
                  position="CATEGORY_SIDEBAR"
                  categoryId={currentCategoryId || categoryConfig?._id}
                  variant="sidebar"
                  maxItems={2}
                  className="px-[18px] py-[14px] border-t border-[#f1f5f9]"
                />
                <BannerSlot
                  position="SIDEBAR_BANNER"
                  variant="sidebar"
                  maxItems={2}
                  className="px-[18px] py-[14px] border-t border-[#f1f5f9]"
                />
              </div>
            </div>
          </aside>

          {/* Right Catalog Results Column */}
          <section className="cat-results-pane">
            {/* Integrated Sort & Count Subheader (aligned 48px with Filter header) */}
            <div className="px-[16px] sm:px-[20px] min-h-[48px] py-[8px] border-b border-[#f1f5f9] flex flex-wrap items-center justify-between gap-[10px]">
              <div className="flex items-center gap-[10px]">
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(true)}
                  className={`cat-mobile-filter-btn ${
                    hasActiveFilters ? 'has-filters' : ''
                  }`}
                >
                  <HiOutlineAdjustmentsHorizontal size={15} />
                  <span>Bộ lọc</span>
                  {hasActiveFilters && (
                    <span className="tabular-nums">
                      ({activeFilterChips.length})
                    </span>
                  )}
                </button>

                <span className="text-[13.5px] text-[#6b7280] tabular-nums">
                  Hiển thị{' '}
                  <strong className="font-semibold text-[#111827]">
                    {filteredProducts.length}
                  </strong>{' '}
                  sản phẩm
                </span>
              </div>

              <div className="flex items-center gap-[6px] flex-wrap">
                <span className="hidden sm:inline text-[12.5px] text-[#6b7280] mr-[2px]">
                  Sắp xếp:
                </span>
                {SORT_OPTIONS.map((option) => {
                  const isActive = (sort ?? null) === option.key;
                  return (
                    <button
                      type="button"
                      key={option.label}
                      onClick={() => handleSortChange(option.key)}
                      className={`cat-sort-btn ${isActive ? 'is-active' : ''}`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Filters Strip */}
            {hasActiveFilters && (
              <div className="px-[16px] sm:px-[20px] py-[9px] bg-[#fafafa] border-b border-[#f1f5f9] flex flex-wrap items-center gap-[6px]">
                {activeFilterChips.map((chip) => (
                  <span key={chip.key} className="cat-active-tag">
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      aria-label={`Bỏ lọc ${chip.label}`}
                      className="cat-active-tag-close"
                    >
                      <HiOutlineXMark size={13} />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={handleFilterReset}
                  className="cat-reset-btn ml-[2px]"
                >
                  Xóa tất cả
                </button>
              </div>
            )}

            {/* Product Grid Area */}
            <div className="p-[16px] sm:p-[20px] flex-1 flex flex-col">
              {loading ? (
                <div className="cat-product-grid">
                  {Array.from({ length: 8 }).map((_, index) => (
                    <div
                      key={index}
                      className="bg-[#f9fafb] border border-[#edf0f3] rounded-[10px] h-[300px] animate-pulse"
                    />
                  ))}
                </div>
              ) : paginatedProducts.length > 0 ? (
                <>
                  <div className="cat-product-grid">
                    {paginatedProducts.map((product) => (
                      <CardProduct
                        key={product._id || product.name}
                        product={product}
                        loading={false}
                      />
                    ))}
                  </div>

                  {filteredProducts.length > _limit && (
                    <div className="cat-pagination mt-[22px] pt-[16px] border-t border-[#f1f5f9] flex justify-center">
                      <Pagination
                        total={filteredProducts.length}
                        current={safePage}
                        pageSize={_limit}
                        showSizeChanger={false}
                        onChange={handlePaginationChange}
                      />
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center py-[56px] px-[20px] text-center">
                  <p className="m-0 text-[15px] font-medium text-[#111827]">
                    Không tìm thấy sản phẩm phù hợp
                  </p>
                  {hasActiveFilters ? (
                    <>
                      <p className="m-0 mt-[5px] text-[13.5px] text-[#6b7280]">
                        Thử bỏ bớt điều kiện lọc hoặc điều chỉnh lại khoảng giá.
                      </p>
                      <button
                        type="button"
                        onClick={handleFilterReset}
                        className="cat-btn-soft-primary mt-[16px]"
                      >
                        Xóa bộ lọc
                      </button>
                    </>
                  ) : (
                    <p className="m-0 mt-[5px] text-[13.5px] text-[#6b7280]">
                      Danh mục này hiện chưa có sản phẩm nào.
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <Drawer
        title={
          <div className="flex items-center justify-between pr-[8px]">
            <span className="text-[15px] font-semibold text-[#111827]">
              Bộ lọc
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleFilterReset}
                className="cat-reset-btn"
              >
                <HiOutlineArrowPath size={13} />
                <span>Đặt lại</span>
              </button>
            )}
          </div>
        }
        placement="left"
        width={300}
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        rootClassName="cat-filter-drawer"
      >
        {renderFilterSections()}
      </Drawer>
    </div>
  );
}

export default ListProducts;
