import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  HiMagnifyingGlass,
  HiOutlineClock,
  HiOutlineXMark,
  HiChevronRight,
  HiOutlineSquares2X2,
} from 'react-icons/hi2';
import { Spin } from 'antd';
import Products from '@/services/products';
import Categories from '@/services/categories';
import { useNavigate } from 'react-router-dom';
import Recomment from '@/services/recommend';
import { useAppContext } from '@/contexts';
import { formatCurrency } from '@/helpers';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const IS_MAC =
  typeof navigator !== 'undefined' &&
  /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');

function SearchBox() {
  const triggerRef = useRef(null);
  const inputRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const navigate = useNavigate();
  const { user } = useAppContext();

  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      const saved = localStorage.getItem('recentSearches');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setDebouncedQuery('');
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 240);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.homeCategories,
    queryFn: async () => (await Categories.getAll()) || [],
    staleTime: STALE_TIME.CATALOG,
  });

  const { data: recommentProducts = [] } = useQuery({
    queryKey: queryKeys.recommendations(user?._id),
    queryFn: async () => {
      const res = user?._id
        ? await Recomment.getRecommendationsByUser(user._id)
        : await Recomment.getRecommendationsPopular();
      return res || [];
    },
    staleTime: STALE_TIME.PRODUCTS,
  });

  const { data: searchResult, isPending: isSearchPending } = useQuery({
    queryKey: queryKeys.search(debouncedQuery),
    queryFn: () => Products.search(debouncedQuery),
    enabled: Boolean(debouncedQuery),
    staleTime: STALE_TIME.PRODUCTS,
  });

  const filteredResults = useMemo(
    () => (debouncedQuery && Array.isArray(searchResult) ? searchResult : []),
    [debouncedQuery, searchResult],
  );
  const loading = Boolean(debouncedQuery) && isSearchPending;

  const visibleProducts = useMemo(() => {
    if (query.trim()) {
      return filteredResults.slice(0, 6);
    }
    return recommentProducts.slice(0, 4);
  }, [query, filteredResults, recommentProducts]);

  const activeCategories = useMemo(
    () =>
      (Array.isArray(categories) ? categories : [])
        .filter((cat) => cat?.isActive !== false)
        .slice(0, 6),
    [categories],
  );

  // Global Ctrl+K / Cmd+K & "/" shortcut (only the currently visible SearchBox instance responds)
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (!triggerRef.current || triggerRef.current.offsetParent === null) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        return;
      }

      if (e.key === '/' && !isOpen) {
        const tag = e.target?.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          e.target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        setIsOpen(true);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen]);

  // Lock body scroll & autofocus input when Spotlight opens
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Reset active highlight when query changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [query, debouncedQuery]);

  const closeSpotlight = () => {
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const addToRecentSearches = (term) => {
    const clean = term.trim();
    if (!clean) return;
    const updated = [clean, ...recentSearches.filter((t) => t !== clean)].slice(
      0,
      5,
    );
    setRecentSearches(updated);
    localStorage.setItem('recentSearches', JSON.stringify(updated));
  };

  const handleRemoveRecent = (e, term) => {
    e.stopPropagation();
    const updated = recentSearches.filter((t) => t !== term);
    setRecentSearches(updated);
    localStorage.setItem('recentSearches', JSON.stringify(updated));
  };

  const handleClearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem('recentSearches');
  };

  const handleSearch = (e) => {
    e?.preventDefault?.();
    const trimmed = query.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    addToRecentSearches(trimmed);
    closeSpotlight();
    navigate(`/search/${encodeURIComponent(trimmed)}`);
  };

  const handleItemClick = (item) => {
    if (query.trim()) {
      addToRecentSearches(query.trim());
    }
    closeSpotlight();
    navigate(`/product/${item._id || item.id}`);
  };

  const handleCategoryClick = (cat) => {
    closeSpotlight();
    navigate(`/product/all/${cat._id}`);
  };

  const handleRecentClick = (term) => {
    setQuery(term);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSpotlight();
      return;
    }

    if (e.key === 'ArrowDown') {
      if (visibleProducts.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) =>
        prev < visibleProducts.length - 1 ? prev + 1 : 0,
      );
      return;
    }

    if (e.key === 'ArrowUp') {
      if (visibleProducts.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : visibleProducts.length - 1,
      );
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && visibleProducts[activeIndex]) {
        handleItemClick(visibleProducts[activeIndex]);
      } else {
        handleSearch();
      }
    }
  };

  const getProductPricing = (item) => {
    const original = Number(item?.variants?.[0]?.price || 0);
    const discount = Number(item?.discount || 0);
    const finalPrice =
      discount > 0 ? Math.round(original * (1 - discount / 100)) : original;
    return { original, discount, finalPrice };
  };

  const getProductImage = (item) =>
    item?.variants?.[0]?.color?.[0]?.images?.[0] || item?.thumbnail || '';

  const renderProductRow = (item, index) => {
    const img = getProductImage(item);
    const { original, discount, finalPrice } = getProductPricing(item);
    const isActive = index === activeIndex;

    return (
      <button
        type="button"
        key={item._id || item.id || index}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => handleItemClick(item)}
        className={`ts-spotlight-item ${isActive ? 'is-active' : ''}`}
      >
        <div className="w-[44px] h-[44px] rounded-[9px] border border-[#e5e7eb] bg-white p-[3px] flex items-center justify-center shrink-0 overflow-hidden">
          {img ? (
            <img
              src={img}
              alt={item.name}
              className="w-full h-full object-contain"
            />
          ) : (
            <span className="text-[11px] text-[#9ca3af]">—</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="ts-spotlight-item-name text-[14px] font-medium text-[#0f172a] truncate transition-colors">
            {item.name}
          </div>
          {(item?.brand?.name || discount > 0) && (
            <div className="flex items-center gap-[6px] text-[12px] text-[#6b7280] mt-[2px]">
              {item?.brand?.name && (
                <span className="truncate">{item.brand.name}</span>
              )}
              {item?.brand?.name && discount > 0 && (
                <span className="text-[#d1d5db]" aria-hidden="true">
                  ·
                </span>
              )}
              {discount > 0 && (
                <span className="text-[#cb1c22] font-medium">
                  Giảm {discount}%
                </span>
              )}
            </div>
          )}
        </div>

        <div className="text-right shrink-0">
          {finalPrice > 0 ? (
            <>
              <div className="text-[13.5px] font-semibold text-[#0f172a] tabular-nums whitespace-nowrap">
                {formatCurrency(finalPrice)}đ
              </div>
              {discount > 0 && original > finalPrice && (
                <div className="text-[11.5px] text-[#9ca3af] line-through tabular-nums whitespace-nowrap">
                  {formatCurrency(original)}đ
                </div>
              )}
            </>
          ) : (
            <span className="text-[13px] font-medium text-[#4b5563]">
              Liên hệ
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div ref={triggerRef} className="w-full">
      {/* Crisp White Spotlight Trigger Capsule inside Header */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Mở tìm kiếm sản phẩm"
        className="ts-spotlight-trigger"
      >
        <HiMagnifyingGlass
          size={17}
          className="ts-spotlight-trigger-icon"
          aria-hidden="true"
        />
        <span className="ts-spotlight-trigger-placeholder">
          {query.trim() || 'Tìm điện thoại, laptop, phụ kiện...'}
        </span>
        <kbd className="ts-spotlight-kbd-pill">
          {IS_MAC ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>

      {/* Spotlight Command Modal via Portal */}
      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="ts-spotlight-backdrop"
            onClick={closeSpotlight}
            role="dialog"
            aria-modal="true"
            aria-label="Tìm kiếm sản phẩm TechShop"
          >
            <div
              className="ts-spotlight-dialog"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Input Row */}
              <div className="ts-spotlight-input-row">
                <HiMagnifyingGlass
                  size={20}
                  className="text-[#cb1c22] shrink-0"
                  aria-hidden="true"
                />

                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Tìm điện thoại, laptop, phụ kiện..."
                  aria-label="Nhập từ khóa tìm kiếm"
                  className="ts-spotlight-input"
                />

                {query && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa"
                    onClick={() => {
                      setQuery('');
                      setDebouncedQuery('');
                      inputRef.current?.focus();
                    }}
                    className="ts-spotlight-clear"
                  >
                    <HiOutlineXMark size={17} />
                  </button>
                )}

                {query.trim() ? (
                  <button
                    type="button"
                    onClick={handleSearch}
                    className="ts-spotlight-submit-btn"
                  >
                    Tìm
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeSpotlight}
                    aria-label="Đóng tìm kiếm"
                    className="ts-spotlight-esc-btn"
                  >
                    <span className="hidden sm:inline">ESC</span>
                    <HiOutlineXMark size={15} className="sm:hidden" />
                  </button>
                )}
              </div>

              {/* Scrollable Results & Discovery Body */}
              <div className="ts-spotlight-body">
                {/* Empty Query: Recent + Quick Categories + Recommendations */}
                {!query.trim() && (
                  <div className="p-[14px] sm:p-[16px] flex flex-col gap-[16px]">
                    {recentSearches.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between px-[4px] mb-[8px]">
                          <span className="ts-spotlight-section-label">
                            Tìm kiếm gần đây
                          </span>
                          <button
                            type="button"
                            onClick={handleClearRecentSearches}
                            className="ts-spotlight-text-btn"
                          >
                            Xóa lịch sử
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-[7px] px-[4px]">
                          {recentSearches.slice(0, 5).map((term) => (
                            <div
                              key={term}
                              role="button"
                              tabIndex={0}
                              onClick={() => handleRecentClick(term)}
                              onKeyDown={(e) =>
                                e.key === 'Enter' && handleRecentClick(term)
                              }
                              className="ts-spotlight-chip"
                            >
                              <HiOutlineClock
                                size={13}
                                className="text-[#6b7280] shrink-0"
                              />
                              <span className="max-w-[200px] truncate">
                                {term}
                              </span>
                              <button
                                type="button"
                                aria-label={`Xóa ${term}`}
                                onClick={(e) => handleRemoveRecent(e, term)}
                                className="ts-spotlight-chip-del"
                              >
                                <HiOutlineXMark size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeCategories.length > 0 && (
                      <div
                        className={
                          recentSearches.length > 0
                            ? 'pt-[12px] border-t border-[#f1f5f9]'
                            : ''
                        }
                      >
                        <div className="ts-spotlight-section-label px-[4px] mb-[8px]">
                          Danh mục nhanh
                        </div>
                        <div className="flex flex-wrap gap-[7px] px-[4px]">
                          {activeCategories.map((cat) => (
                            <button
                              type="button"
                              key={cat._id}
                              onClick={() => handleCategoryClick(cat)}
                              className="ts-spotlight-chip is-cat"
                            >
                              <HiOutlineSquares2X2
                                size={13}
                                className="opacity-70 shrink-0"
                              />
                              <span>{cat.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {visibleProducts.length > 0 && (
                      <div
                        className={
                          recentSearches.length > 0 ||
                          activeCategories.length > 0
                            ? 'pt-[12px] border-t border-[#f1f5f9]'
                            : ''
                        }
                      >
                        <div className="ts-spotlight-section-label px-[4px] mb-[6px]">
                          Gợi ý cho bạn
                        </div>
                        <div className="flex flex-col gap-[2px]">
                          {visibleProducts.map((item, idx) =>
                            renderProductRow(item, idx),
                          )}
                        </div>
                      </div>
                    )}

                    {recentSearches.length === 0 &&
                      activeCategories.length === 0 &&
                      visibleProducts.length === 0 && (
                        <div className="py-[28px] text-center text-[13.5px] text-[#6b7280]">
                          Nhập tên sản phẩm hoặc thương hiệu bạn cần tìm
                        </div>
                      )}
                  </div>
                )}

                {/* Loading */}
                {loading && query.trim() && (
                  <div className="py-[52px] flex items-center justify-center">
                    <Spin size="default" />
                  </div>
                )}

                {/* Live Search Results */}
                {filteredResults.length > 0 && !loading && query.trim() && (
                  <div className="p-[14px] sm:p-[16px]">
                    <div className="flex items-center justify-between px-[6px] pb-[8px] mb-[6px] border-b border-[#f1f5f9]">
                      <span className="text-[12.5px] text-[#4b5563]">
                        Tìm thấy{' '}
                        <strong className="text-[#0f172a] font-semibold">
                          {filteredResults.length}
                        </strong>{' '}
                        sản phẩm
                      </span>
                      <button
                        type="button"
                        onClick={handleSearch}
                        className="ts-spotlight-text-btn is-primary"
                      >
                        <span>Xem tất cả</span>
                        <HiChevronRight size={14} />
                      </button>
                    </div>

                    <div className="flex flex-col gap-[2px]">
                      {visibleProducts.map((item, idx) =>
                        renderProductRow(item, idx),
                      )}
                    </div>
                  </div>
                )}

                {/* Empty Results */}
                {filteredResults.length === 0 && !loading && query.trim() && (
                  <div className="px-[20px] py-[44px] text-center">
                    <p className="m-0 text-[15px] font-semibold text-[#0f172a]">
                      Không tìm thấy &ldquo;{query.trim()}&rdquo;
                    </p>
                    <p className="m-0 mt-[5px] text-[13px] text-[#4b5563]">
                      Thử nhập từ khóa ngắn hơn hoặc kiểm tra lại chính tả.
                    </p>
                  </div>
                )}
              </div>

              {/* Keyboard Hints Footer */}
              <div className="ts-spotlight-footer">
                <div className="flex items-center gap-[14px]">
                  <span className="inline-flex items-center gap-[5px]">
                    <kbd className="ts-spotlight-kbd">↑</kbd>
                    <kbd className="ts-spotlight-kbd">↓</kbd>
                    <span>di chuyển</span>
                  </span>
                  <span className="inline-flex items-center gap-[5px]">
                    <kbd className="ts-spotlight-kbd">Enter</kbd>
                    <span>chọn</span>
                  </span>
                </div>
                <span className="inline-flex items-center gap-[5px]">
                  <kbd className="ts-spotlight-kbd">Esc</kbd>
                  <span>đóng</span>
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default SearchBox;
