import { Spin, Drawer, Tooltip } from 'antd';
import {
  IoCallOutline,
  IoCheckmark,
  IoCheckmarkCircle,
  IoChevronForward,
  IoGiftOutline,
  IoListOutline,
  IoLocationOutline,
  IoRefreshOutline,
  IoSearch,
  IoShieldCheckmarkOutline,
  IoStar,
  IoStorefrontOutline,
  IoAlertCircleOutline,
} from 'react-icons/io5';
import { BsTruck } from 'react-icons/bs';
import { FiArrowUpRight } from 'react-icons/fi';
import { LuShoppingCart } from 'react-icons/lu';
import {
  HiChevronDown,
  HiChevronRight,
  HiChevronUp,
  HiOutlineAdjustmentsHorizontal,
  HiOutlineMapPin,
  HiStar,
} from 'react-icons/hi2';
import '@styles/product-detail.css';
import Products from '@services/products';
import { useState, useEffect, useRef } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
  useParams,
} from 'react-router-dom';

import { useAppContext } from '@contexts';
import {
  Comments,
  PreviewListProducts,
  ProductDescription,
  ProductSpecification,
} from '@components/products';
import { callFetchBranches, callFetchStats } from '@/services/apis';
import { formatCurrency } from '@/helpers';
import CartServices from '@/services/carts';
import SliderProduct from '@/components/app/ImagesSlider';
import { BannerSlot } from '@/components/app';
import Recomment from '@/services/recommend';
import Inventory from '@/services/inventories';
import PromotionService from '@/services/promotions';
import WarrantyService from '@/services/warranties';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import {
  getPageState,
  hasRecordedProductView,
  markProductViewRecorded,
  savePageState,
} from '@/utils/pageState';

const ITEMS_TO_SHOW = 4;

function ProductDetailContent({ id }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const queryClient = useQueryClient();
  const { user, message } = useAppContext();
  const navigate = useNavigate();

  const initialSaved =
    navigationType === 'POP' ? getPageState(location.key) : null;

  const { data: productData, isPending: isProductPending } = useQuery({
    queryKey: queryKeys.product(id),
    queryFn: () => Products.get(id),
    staleTime: STALE_TIME.PRODUCTS,
  });

  const { data: branchs = [] } = useQuery({
    queryKey: queryKeys.branches,
    queryFn: async () => {
      const res = await callFetchBranches();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.BRANCHES,
  });

  const { data: stats = {} } = useQuery({
    queryKey: queryKeys.productStats(id),
    queryFn: async () => {
      const res = await callFetchStats(id);
      return res?.data?.data?.data || {};
    },
    staleTime: STALE_TIME.REVIEWS,
  });

  const { data: recommnentProducts = [] } = useQuery({
    queryKey: queryKeys.productRecommendations(id),
    queryFn: async () => (await Recomment.getRecommendedProducts(id)) || [],
    staleTime: STALE_TIME.PRODUCTS,
  });

  const product = productData || {};
  const categoryId = product?.category?._id;

  const { data: promotions = null } = useQuery({
    queryKey: queryKeys.promotions(categoryId),
    queryFn: async () => {
      const response = await PromotionService.getAll(categoryId);
      return response.status === 200 ? response.data.data : [];
    },
    enabled: Boolean(categoryId),
    staleTime: STALE_TIME.CATALOG,
  });

  const { data: warranties = null } = useQuery({
    queryKey: queryKeys.warranties(categoryId),
    queryFn: async () => {
      const response = await WarrantyService.getAll(categoryId);
      return response.status === 200 ? response.data.data : [];
    },
    enabled: Boolean(categoryId),
    staleTime: STALE_TIME.CATALOG,
  });

  const firstVariant = productData?.variants?.[0];
  const [comment, setComment] = useState('');
  const [selectedColor, setSelectedColor] = useState(
    () =>
      initialSaved?.selectedColor ?? firstVariant?.color?.[0]?.colorName ?? '',
  );
  const [selectedMemory, setSelectedMemory] = useState(
    () => initialSaved?.selectedMemory ?? firstVariant?.memory ?? {},
  );
  const [selectBranchs, setSelectBranchs] = useState(
    () => initialSaved?.selectBranchs ?? branchs?.[0]?._id ?? '',
  );
  const [selectedWarranty, setSelectedWarranty] = useState(
    () => initialSaved?.selectedWarranty ?? null,
  );
  const [detailDrawerSpecsVisible, setDetailDrawerSpecsVisible] =
    useState(false);
  const [drawerAddressVisible, setDrawerAddessVisible] = useState(false);
  const [storeFilter, setStoreFilter] = useState('all');
  const [storeSearch, setStoreSearch] = useState('');
  const [showAllPromotions, setShowAllPromotions] = useState(
    () => initialSaved?.showAllPromotions ?? false,
  );
  const [showAllWarranties, setShowAllWarranties] = useState(
    () => initialSaved?.showAllWarranties ?? false,
  );
  const [showAllVariants, setShowAllVariants] = useState(false);
  const buyBoxCtaRef = useRef(null);
  const [showStickyBar, setShowStickyBar] = useState(false);

  useEffect(() => {
    setShowAllVariants(false);
  }, [product?._id]);

  const loading = isProductPending;

  useEffect(() => {
    if (loading) return;
    const target = buyBoxCtaRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting);
      },
      {
        rootMargin: '-68px 0px 0px 0px',
        threshold: 0.05,
      },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [loading, product?._id]);

  // Đồng bộ trạng thái ẩn/hiện thanh mua hàng cố định với nút Chat tư vấn
  useEffect(() => {
    document.documentElement.dataset.pdStickyBar = showStickyBar
      ? 'visible'
      : 'hidden';
    window.dispatchEvent(
      new CustomEvent('techshop:sticky-bar-change', {
        detail: { visible: showStickyBar },
      }),
    );
  }, [showStickyBar]);

  useEffect(() => {
    return () => {
      document.documentElement.dataset.pdStickyBar = 'hidden';
      window.dispatchEvent(
        new CustomEvent('techshop:sticky-bar-change', {
          detail: { visible: false },
        }),
      );
    };
  }, []);

  useEffect(() => {
    if (productData?.variants?.length > 0) {
      const firstVar = productData.variants[0];
      setSelectedMemory((prev) =>
        prev && (prev.ram || prev.storage) ? prev : firstVar.memory,
      );
      if (firstVar.color?.length > 0) {
        setSelectedColor((prev) => prev || firstVar.color[0].colorName);
      }
    }
  }, [productData]);

  useEffect(() => {
    if (branchs.length > 0) {
      setSelectBranchs((prev) =>
        typeof prev === 'string' && prev ? prev : branchs[0]._id,
      );
    }
  }, [branchs]);

  useEffect(() => {
    savePageState(location.key, {
      selectedMemory,
      selectedColor,
      selectBranchs,
      selectedWarranty,
      showAllPromotions,
      showAllWarranties,
    });
  }, [
    location.key,
    selectedMemory,
    selectedColor,
    selectBranchs,
    selectedWarranty,
    showAllPromotions,
    showAllWarranties,
  ]);

  useEffect(() => {
    document.title = product?.name
      ? `${product.name} | TechShop`
      : 'TechShop | Chi tiết sản phẩm';
  }, [product?.name]);

  useEffect(() => {
    if (!product?._id) return;
    if (hasRecordedProductView(product._id)) return;
    markProductViewRecorded(product._id);

    const record = async () => {
      if (product._id && user?._id) {
        try {
          await Promise.all([
            Products.upViewCount(product._id),
            Recomment.recordViewHistory({
              productId: product._id,
              userId: user._id,
            }),
          ]);
        } catch (err) {
          console.error('Failed to record view history', err);
        }
      }
    };

    if (!user && product?._id) {
      const viewed = JSON.parse(localStorage.getItem('viewedProducts') || '[]');
      const updated = [
        product._id,
        ...viewed.filter((viewedId) => viewedId !== product._id),
      ].slice(0, 20);
      localStorage.setItem('viewedProducts', JSON.stringify(updated));
    }

    record();
  }, [product?._id, user?._id]);

  // Biến thể & màu đang chọn
  const selectedVariant = product?.variants?.find(
    (variant) =>
      variant.memory?.ram === selectedMemory?.ram &&
      variant.memory?.storage === selectedMemory?.storage,
  );

  const selectedColorData = selectedVariant?.color?.find(
    (color) => color.colorName === selectedColor,
  );

  const { data: branchStocks = {} } = useQuery({
    queryKey: queryKeys.stock(id, selectedVariant?._id),
    queryFn: async () => {
      const result = {};
      await Promise.all(
        branchs.map(async (branch) => {
          try {
            const res = await Inventory.getStockProduct(
              branch._id,
              selectedVariant._id,
              id,
            );
            result[branch._id] = res.data.data;
          } catch {
            result[branch._id] = false;
          }
        }),
      );
      return result;
    },
    enabled: Boolean(selectedVariant?._id && id && branchs.length > 0),
    staleTime: STALE_TIME.STOCK,
    refetchOnMount: 'always',
  });

  const handleAddItemsToCart = async (items) => {
    const cartServices = new CartServices();
    try {
      message.loading({
        content: 'Đang thêm sản phẩm vào giỏ hàng...',
        key: 'loading',
      });

      const itemsWithWarranty = items.map((item) => ({
        ...item,
        warranty: selectedWarranty,
      }));

      const response = await cartServices.add(itemsWithWarranty);
      if (response.status === 201) {
        queryClient.invalidateQueries({ queryKey: ['cart'] });
        message.success({
          content: 'Thêm sản phẩm vào giỏ hàng thành công',
          key: 'loading',
        });
      }
    } catch (error) {
      console.error('Error adding items to cart:', error);
      message.error('Đã có lỗi xảy ra khi thêm sản phẩm vào giỏ hàng');
    }
  };

  const handleBuy = async (items) => {
    try {
      const populatedBuyNowItems = items.map((item) => ({
        ...item,
        product: {
          _id: product._id,
          name: product.name,
          images: product.images,
          discount: product.discount || 0,
        },
        variant: {
          _id: selectedVariant._id,
          name: selectedVariant.name,
          price: selectedVariant.price,
          memory: selectedVariant.memory,
          color: selectedVariant.color,
        },
        price: selectedVariant.price,
        warranty: warranties?.find((w) => w._id === selectedWarranty),
        warrantyPrice:
          warranties?.find((w) => w._id === selectedWarranty)?.price || 0,
      }));

      navigate('/order', { state: { buyNowItems: populatedBuyNowItems } });
    } catch (error) {
      console.error('Lỗi khi mua ngay:', error);
      message.error('Đã có lỗi xảy ra');
    }
  };

  const openBranchDirection = (branch) => {
    const coords = branch?.location?.coordinates;
    const destination =
      Array.isArray(coords) && coords.length === 2
        ? `${coords[1]},${coords[0]}`
        : encodeURIComponent(`${branch?.name || ''}, ${branch?.address || ''}`);

    const openWithoutOrigin = () => {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${destination}`,
        '_blank',
        'noopener,noreferrer',
      );
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const origin = `${position.coords.latitude},${position.coords.longitude}`;
          window.open(
            `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`,
            '_blank',
            'noopener,noreferrer',
          );
        },
        openWithoutOrigin,
        { timeout: 4000 },
      );
    } else {
      openWithoutOrigin();
    }
  };

  const variantImages = selectedColorData?.images || [];
  const galleryImages = product.galleryImages || [];
  const allImages = [...variantImages, ...galleryImages];

  const currentStock = branchStocks[selectBranchs];
  const hasStockResult = currentStock !== undefined;
  const isOutOfStock = hasStockResult && !currentStock;
  const canPurchase = Boolean(currentStock && selectedColor && selectedVariant);

  const originalPrice = selectedVariant?.price || 0;
  const discountPercent = product?.discount || 0;
  const finalPrice = originalPrice - originalPrice * (discountPercent / 100);
  const savedAmount = originalPrice - finalPrice;

  const selectedWarrantyObj = warranties?.find(
    (w) => w._id === selectedWarranty,
  );
  const paidWarranties = (warranties || []).filter((w) => w.price > 0);
  const inStockBranchCount = branchs.filter((b) => branchStocks[b._id]).length;
  const filteredDrawerBranches = branchs.filter((branch) => {
    if (storeFilter === 'in_stock' && !branchStocks[branch._id]) return false;
    if (!storeSearch.trim()) return true;
    const q = storeSearch.trim().toLowerCase();
    return (
      branch.name?.toLowerCase().includes(q) ||
      branch.address?.toLowerCase().includes(q)
    );
  });

  const uniqueMemoryVariants = [
    ...new Map(
      (product.variants || [])
        .filter((v) => v.memory?.ram || v.memory?.storage)
        .map((v) => {
          const key = `${v.memory?.ram || 'no-ram'}-${v.memory?.storage || 'no-storage'}`;
          return [key, v];
        }),
    ).values(),
  ];

  const memoryLabel =
    selectedVariant?.memory?.storage && selectedVariant?.memory?.ram
      ? `${selectedVariant.memory.storage} - ${selectedVariant.memory.ram}`
      : selectedVariant?.memory?.storage || selectedVariant?.memory?.ram || '';

  const getDisplayedPromotions = () => {
    if (!promotions) return [];
    return showAllPromotions ? promotions : promotions.slice(0, ITEMS_TO_SHOW);
  };

  const getDisplayedWarranties = () => {
    if (!warranties) return [];
    return showAllWarranties ? warranties : warranties.slice(0, ITEMS_TO_SHOW);
  };

  const onAddToCartClick = async () => {
    if (!user) {
      message.warning('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng');
      navigate('/login');
      return;
    }
    if (!selectedColor) {
      message.warning('Vui lòng chọn màu sắc');
      return;
    }
    if (!currentStock) {
      message.error('Sản phẩm đã hết hàng tại chi nhánh này');
      return;
    }
    await handleAddItemsToCart([
      {
        product: product._id,
        variant: selectedVariant?._id,
        branch: selectBranchs,
        color: selectedColor,
        quantity: 1,
      },
    ]);
  };

  const onBuyNowClick = async () => {
    if (!user) {
      message.warning('Vui lòng đăng nhập để đặt hàng!!');
      navigate('/login');
      return;
    }
    if (!selectedColor) {
      message.warning('Vui lòng chọn màu sắc');
      return;
    }
    if (!currentStock) {
      message.error('Sản phẩm đã hết hàng tại chi nhánh này');
      return;
    }
    await handleBuy([
      {
        product: product._id,
        variant: selectedVariant._id,
        color: selectedColor,
        branch: selectBranchs,
        quantity: 1,
      },
    ]);
  };

  const scrollToReviews = () => {
    document
      .getElementById('product-reviews')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (loading) {
    return (
      <div className="w-full min-h-[calc(100vh-80px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="pd-page w-full pb-[96px] sm:pb-[104px]">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-[6px] text-[13px] text-gray-500 py-[12px] px-[12px] sm:px-0 overflow-x-auto whitespace-nowrap"
      >
        <Link to="/" className="pd-breadcrumb-link">
          Trang chủ
        </Link>
        {product?.category?._id && (
          <>
            <IoChevronForward size={13} className="text-gray-400 shrink-0" />
            <Link
              to={`/product/all/${product.category._id}`}
              className="pd-breadcrumb-link"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <IoChevronForward size={13} className="text-gray-400 shrink-0" />
        <span className="text-[#111827] font-medium truncate">
          {product?.name}
        </span>
      </nav>

      {/* Product Detail Top Banner */}
      <BannerSlot
        position="PRODUCT_DETAIL_TOP"
        variant="page-strip"
        className="mb-[14px] px-[12px] sm:px-0"
      />

      {/* Top Hero: Gallery (Left) | Buy Box with Branch Picker (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[12px] lg:gap-[16px] items-stretch">
        {/* Left Column */}
        <div className="lg:col-span-7 flex flex-col">
          {/* Gallery Card */}
          <div className="pd-card p-[14px] sm:p-[20px] flex-1 flex flex-col justify-between">
            <SliderProduct images={allImages} />

            {/* Subtle Store Guarantees Strip */}
            <div className="mt-[16px] pt-[14px] border-t border-gray-100 grid grid-cols-1 sm:grid-cols-3 gap-[10px]">
              <div className="flex items-center gap-[8px] text-[12.5px] text-gray-600">
                <IoShieldCheckmarkOutline
                  size={18}
                  className="text-[#cb1c22] shrink-0"
                />
                <span>Hàng chính hãng 100%</span>
              </div>
              <div className="flex items-center gap-[8px] text-[12.5px] text-gray-600">
                <BsTruck size={17} className="text-[#cb1c22] shrink-0" />
                <span>Giao hàng nhanh toàn quốc</span>
              </div>
              <div className="flex items-center gap-[8px] text-[12.5px] text-gray-600">
                <IoRefreshOutline
                  size={18}
                  className="text-[#cb1c22] shrink-0"
                />
                <span>Hỗ trợ đổi trả theo chính sách</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column — Buy Box */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="pd-card p-[16px] sm:p-[22px] flex-1 flex flex-col gap-[18px]">
            {/* Title, Brand Eyebrow & Rating */}
            <div>
              <div className="flex items-center justify-between gap-[10px] mb-[6px]">
                {product?.brand?.name ? (
                  <span className="text-[12.5px] font-medium text-[#64748b]">
                    {product.brand.name}
                  </span>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => setDetailDrawerSpecsVisible(true)}
                  className="pd-spec-trigger"
                >
                  <HiOutlineAdjustmentsHorizontal size={14} />
                  <span>Thông số kỹ thuật</span>
                  <HiChevronRight size={13} />
                </button>
              </div>

              <h1 className="pd-page-title">{product.name}</h1>

              <div className="mt-[8px] flex flex-wrap items-center gap-x-[8px] gap-y-[4px] text-[13px]">
                <button
                  type="button"
                  onClick={scrollToReviews}
                  className="pd-rating-trigger"
                >
                  <span className="inline-flex items-center gap-[2px]" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <HiStar
                        key={star}
                        size={14}
                        className={
                          star <= Math.round(Number(stats?.averageRating) || 0)
                            ? 'text-[#f59e0b]'
                            : 'text-[#e2e8f0]'
                        }
                      />
                    ))}
                  </span>
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {stats?.averageRating
                      ? Number(stats.averageRating).toFixed(1)
                      : '0.0'}
                  </span>
                  <span className="pd-rating-count text-[#64748b]">
                    ({stats?.totalComments || 0} đánh giá)
                  </span>
                </button>
              </div>
            </div>

            {/* Price Section (open & unboxed directly on the white card) */}
            <div className="pd-price-section">
              <div className="flex flex-wrap items-baseline gap-x-[10px] gap-y-[6px]">
                <span className="text-[26px] sm:text-[30px] font-bold text-[#111827] leading-tight">
                  {formatCurrency(finalPrice)}đ
                </span>

                {discountPercent > 0 && (
                  <>
                    <span className="text-[15px] text-[#9ca3af] line-through">
                      {formatCurrency(originalPrice)}đ
                    </span>
                    <span className="text-[13px] font-semibold text-[#cb1c22]">
                      -{discountPercent}%
                    </span>
                  </>
                )}
              </div>

              <div className="mt-[6px] flex flex-wrap items-center gap-x-[8px] gap-y-[2px] text-[12.5px]">
                {discountPercent > 0 && savedAmount > 0 && (
                  <>
                    <span className="font-medium text-[#059669]">
                      Giảm {formatCurrency(savedAmount)}đ
                    </span>
                    <span className="text-[#cbd5e1]" aria-hidden="true">
                      ·
                    </span>
                  </>
                )}
                <span className="text-[#6b7280]">Đã bao gồm thuế VAT</span>
              </div>

              {selectedWarrantyObj && selectedWarrantyObj.price > 0 && (
                <div className="mt-[8px] pt-[8px] border-t border-[#f1f5f9] text-[12.5px] text-[#334155] flex items-center justify-between gap-[8px]">
                  <span className="truncate">{selectedWarrantyObj.name}</span>
                  <span className="font-semibold text-[#111827] shrink-0">
                    +{formatCurrency(selectedWarrantyObj.price)}đ
                  </span>
                </div>
              )}
            </div>

            {/* Memory / Edition Selector — Adaptive Apple-Inspired Layout (1 / 2-4 / 5+) */}
            {uniqueMemoryVariants.length > 0 &&
              (() => {
                const MAX_VISIBLE_VARIANTS = 4;
                const totalVariants = uniqueMemoryVariants.length;
                const isSingleVariant = totalVariants === 1;
                const hasMoreVariants = totalVariants > MAX_VISIBLE_VARIANTS;
                const selectedVariantIdx = uniqueMemoryVariants.findIndex(
                  (v) =>
                    selectedMemory?.ram === v.memory?.ram &&
                    selectedMemory?.storage === v.memory?.storage,
                );
                const visibleVariants =
                  hasMoreVariants && !showAllVariants
                    ? selectedVariantIdx >= MAX_VISIBLE_VARIANTS
                      ? [
                          ...uniqueMemoryVariants.slice(
                            0,
                            MAX_VISIBLE_VARIANTS - 1,
                          ),
                          uniqueMemoryVariants[selectedVariantIdx],
                        ]
                      : uniqueMemoryVariants.slice(0, MAX_VISIBLE_VARIANTS)
                    : uniqueMemoryVariants;
                const hiddenCount = totalVariants - MAX_VISIBLE_VARIANTS;

                return (
                  <div>
                    <div className="flex items-center justify-between gap-[8px] mb-[10px]">
                      <span className="text-[13px] font-semibold text-[#111827]">
                        Phiên bản
                      </span>
                      {hasMoreVariants && (
                        <span className="text-[12px] text-[#6b7280] tabular-nums">
                          {totalVariants} cấu hình
                        </span>
                      )}
                    </div>

                    <div
                      className={
                        isSingleVariant
                          ? 'grid grid-cols-1'
                          : `grid grid-cols-2 gap-[10px] ${
                              showAllVariants && totalVariants > 6
                                ? 'pd-variant-scroll'
                                : ''
                            }`
                      }
                    >
                      {visibleVariants.map((variant, index) => {
                        const isSelected =
                          selectedMemory?.ram === variant.memory?.ram &&
                          selectedMemory?.storage === variant.memory?.storage;
                        const storageText =
                          variant.memory?.storage?.trim() || '';
                        const rawRam = variant.memory?.ram?.trim() || '';
                        const ramText = rawRam
                          ? /^ram\b/i.test(rawRam)
                            ? rawRam
                            : `RAM ${rawRam}`
                          : '';
                        const primaryLabel =
                          storageText || ramText || 'Tiêu chuẩn';
                        const secondaryLabel =
                          storageText && ramText ? ramText : '';
                        const compactRam = rawRam
                          ? rawRam.replace(/^ram\s*/i, '')
                          : '';
                        const variantFinalPrice =
                          (variant.price || 0) -
                          (variant.price || 0) * (discountPercent / 100);

                        if (isSingleVariant) {
                          return (
                            <button
                              type="button"
                              key={`memory-${index}`}
                              onClick={() => {
                                setSelectedMemory(variant.memory);
                                setSelectedColor(
                                  variant.color?.[0]?.colorName || '',
                                );
                              }}
                              className={`pd-variant-tile is-single ${
                                isSelected ? 'is-selected' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-[14.5px] font-semibold leading-tight tracking-[-0.015em] text-[#111827] truncate">
                                  {primaryLabel}
                                </div>
                                {secondaryLabel && (
                                  <div className="text-[12px] text-[#6b7280] leading-snug mt-[3px]">
                                    {secondaryLabel}
                                  </div>
                                )}
                              </div>

                              {variant.price > 0 && (
                                <span className="text-[13.5px] font-semibold text-[#cb1c22] tabular-nums shrink-0">
                                  {formatCurrency(variantFinalPrice)}đ
                                </span>
                              )}
                            </button>
                          );
                        }

                        return (
                          <button
                            type="button"
                            key={`memory-${index}`}
                            onClick={() => {
                              setSelectedMemory(variant.memory);
                              setSelectedColor(
                                variant.color?.[0]?.colorName || '',
                              );
                            }}
                            className={`pd-variant-tile is-compact ${
                              isSelected ? 'is-selected' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-baseline gap-x-[5px] gap-y-[1px] min-w-0">
                              <span
                                className={`text-[13.5px] leading-snug tracking-[-0.01em] ${
                                  isSelected
                                    ? 'font-semibold text-[#111827]'
                                    : 'font-medium text-[#1f2937]'
                                }`}
                              >
                                {primaryLabel}
                              </span>
                              {storageText && compactRam && (
                                <span className="text-[12px] text-[#6b7280] whitespace-nowrap">
                                  · {compactRam}
                                </span>
                              )}
                            </div>

                            {variant.price > 0 && (
                              <div
                                className={`text-[12.5px] tabular-nums mt-[4px] ${
                                  isSelected
                                    ? 'font-semibold text-[#cb1c22]'
                                    : 'font-medium text-[#4b5563]'
                                }`}
                              >
                                {formatCurrency(variantFinalPrice)}đ
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {hasMoreVariants && (
                      <button
                        type="button"
                        onClick={() => setShowAllVariants((prev) => !prev)}
                        className="pd-variant-more-btn mt-[10px]"
                      >
                        {showAllVariants ? (
                          <>
                            <span>Thu gọn phiên bản</span>
                            <HiChevronUp size={14} />
                          </>
                        ) : (
                          <>
                            <span>Xem thêm {hiddenCount} phiên bản</span>
                            <HiChevronDown size={14} />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })()}

            {/* Color Selector — Apple Circular Swatches with Brand Ring */}
            {selectedVariant?.color?.length > 0 && (
              <div>
                <div className="flex items-baseline gap-[6px] text-[13px] mb-[10px]">
                  <span className="font-semibold text-[#111827]">Màu sắc</span>
                  <span className="text-[#cbd5e1]" aria-hidden="true">
                    —
                  </span>
                  <span className="font-medium text-[#4b5563]">
                    {selectedColor || 'Chưa chọn'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-[10px]">
                  {selectedVariant.color.map((color, index) => {
                    const isSelected = selectedColor === color.colorName;
                    const hasHex =
                      typeof color.colorHex === 'string' &&
                      color.colorHex.trim().length > 0;

                    return (
                      <Tooltip
                        key={`color-${index}`}
                        title={color.colorName}
                        placement="top"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedColor(color.colorName)}
                          aria-label={color.colorName}
                          aria-pressed={isSelected}
                          className={`pd-swatch-btn ${
                            isSelected ? 'is-selected' : ''
                          }`}
                        >
                          {hasHex ? (
                            <span
                              className="pd-swatch-fill is-hex"
                              style={{ backgroundColor: color.colorHex.trim() }}
                            />
                          ) : color.images?.[0] ? (
                            <span className="pd-swatch-fill is-img">
                              <img
                                src={color.images[0]}
                                alt={color.colorName}
                                className="w-full h-full object-contain block"
                              />
                            </span>
                          ) : (
                            <span className="pd-swatch-fill is-hex bg-[#e5e7eb]" />
                          )}
                        </button>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Extended Warranty (only when paid options exist) */}
            {paidWarranties.length > 0 && (
              <div>
                <div className="text-[13px] font-medium text-[#6b7280] mb-[8px]">
                  Bảo hành mở rộng
                </div>
                <div className="flex flex-col gap-[8px]">
                  <button
                    type="button"
                    onClick={() => setSelectedWarranty(null)}
                    className={`pd-option-chip px-[12px] py-[10px] flex items-center justify-between gap-[10px] text-[13px] ${
                      selectedWarranty === null ? 'is-selected' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-[8px] font-medium text-[#111827]">
                      <span
                        className={`pd-radio ${selectedWarranty === null ? 'is-checked' : ''}`}
                        aria-hidden="true"
                      />
                      Bảo hành tiêu chuẩn
                    </span>
                    <span className="text-[12px] text-[#6b7280]">Miễn phí</span>
                  </button>

                  {paidWarranties.map((warranty) => {
                    const isSelected = selectedWarranty === warranty._id;
                    return (
                      <button
                        type="button"
                        key={warranty._id}
                        onClick={() => setSelectedWarranty(warranty._id)}
                        className={`pd-option-chip px-[12px] py-[10px] flex items-center justify-between gap-[10px] text-[13px] ${
                          isSelected ? 'is-selected' : ''
                        }`}
                      >
                        <span className="inline-flex items-center gap-[8px] font-medium text-[#111827]">
                          <span
                            className={`pd-radio ${isSelected ? 'is-checked' : ''}`}
                            aria-hidden="true"
                          />
                          {warranty.name}
                        </span>
                        <span className="text-[12.5px] font-semibold text-[#cb1c22] tabular-nums shrink-0">
                          +{formatCurrency(warranty.price || 0)}đ
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Branch Selector inside Buy Box */}
            {branchs.length > 0 && (
              <div className="pt-[14px] border-t border-[#f1f5f9]">
                <div className="flex items-center justify-between gap-[8px] mb-[10px]">
                  <div className="flex items-baseline gap-[6px]">
                    <span className="text-[13px] font-semibold text-[#111827]">
                      Chi nhánh nhận hàng
                    </span>
                    {Object.keys(branchStocks).length > 0 && (
                      <span className="text-[12px] text-[#6b7280] tabular-nums">
                        ({inStockBranchCount}/{branchs.length} còn hàng)
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDrawerAddessVisible(true)}
                    className="pd-btn-soft-sm"
                  >
                    <HiOutlineMapPin size={13.5} />
                    <span>Chỉ đường</span>
                  </button>
                </div>

                <div className="flex flex-col gap-[8px] max-h-[210px] overflow-y-auto">
                  {branchs.map((branch) => {
                    const inStock = branchStocks[branch._id];
                    const isSelected = selectBranchs === branch._id;
                    const isOut = inStock === false;

                    return (
                      <button
                        type="button"
                        key={branch._id}
                        onClick={() => setSelectBranchs(branch._id)}
                        className={`pd-branch-item flex flex-col gap-[3px] ${
                          isSelected ? 'is-selected' : ''
                        } ${isOut && !isSelected ? 'is-out' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-[8px]">
                          <div className="flex items-center gap-[8px] min-w-0">
                            <span
                              className={`pd-radio ${isSelected ? 'is-checked' : ''}`}
                              aria-hidden="true"
                            />
                            <span
                              className={`text-[13.5px] font-medium leading-snug truncate ${
                                isOut ? 'text-[#6b7280]' : 'text-[#111827]'
                              }`}
                            >
                              {branch.name}
                            </span>
                          </div>

                          <span className="shrink-0">
                            {inStock === undefined ? (
                              <span className="pd-status-tag is-checking">
                                Đang kiểm tra...
                              </span>
                            ) : inStock ? (
                              <span className="pd-status-tag is-in-stock">
                                Còn hàng
                              </span>
                            ) : (
                              <span className="pd-status-tag is-out-of-stock">
                                Hết hàng
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="pl-[24px] text-[12px] text-[#6b7280] truncate">
                          {branch.address}
                          {branch.phone ? ` · ${branch.phone}` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Availability / Selection Alert */}
            {!selectedColor && selectedVariant && (
              <div className="rounded-[10px] bg-[#fffbeb] border border-[#fde68a] px-[12px] py-[10px] flex items-center gap-[8px] text-[13px] text-[#b45309]">
                <IoAlertCircleOutline size={18} className="shrink-0" />
                <span>Vui lòng chọn màu sắc để tiếp tục đặt mua.</span>
              </div>
            )}

            {isOutOfStock && selectedColor && (
              <div className="rounded-[10px] bg-[#fef2f2] border border-[#fecaca] px-[12px] py-[10px] flex items-center gap-[8px] text-[13px] text-[#cb1c22]">
                <IoAlertCircleOutline size={18} className="shrink-0" />
                <span>
                  Sản phẩm đang tạm hết hàng tại chi nhánh này. Vui lòng chọn
                  cửa hàng khác!
                </span>
              </div>
            )}

            {/* Primary CTA Buttons inside Buy Box (sticky bar only appears when scrolled past this) */}
            <div
              ref={buyBoxCtaRef}
              className="mt-auto pt-[14px] border-t border-[#f1f5f9] flex items-stretch gap-[8px]"
            >
              <Tooltip
                title={
                  !selectedColor
                    ? 'Vui lòng chọn màu sắc'
                    : isOutOfStock
                      ? 'Chi nhánh này tạm hết hàng'
                      : 'Thêm vào giỏ hàng'
                }
                placement="top"
              >
                <span className="inline-flex shrink-0">
                  <button
                    type="button"
                    disabled={!canPurchase}
                    onClick={onAddToCartClick}
                    aria-label="Thêm vào giỏ hàng"
                    className="pd-btn-outline pd-btn-cart-hero"
                  >
                    <LuShoppingCart size={20} strokeWidth={1.9} />
                  </button>
                </span>
              </Tooltip>

              <button
                type="button"
                disabled={!canPurchase}
                onClick={onBuyNowClick}
                className="pd-btn-primary pd-btn-buy-hero flex-1"
              >
                <span className="text-[14px] font-semibold leading-tight">
                  Mua ngay
                </span>
                <span className="text-[11px] font-normal text-white/85 leading-tight">
                  Giao tận nơi hoặc nhận tại cửa hàng
                </span>
              </button>
            </div>

            {/* Promotions Section (only show when promotions exist) */}
            {promotions && promotions.length > 0 && (
              <div className="pt-[14px] border-t border-[#f1f5f9]">
                <div className="flex items-center justify-between gap-[8px] mb-[10px]">
                  <span className="text-[13.5px] font-semibold text-[#111827]">
                    Ưu đãi & Khuyến mãi
                  </span>
                  {promotions.length > ITEMS_TO_SHOW && (
                    <button
                      type="button"
                      onClick={() => setShowAllPromotions(!showAllPromotions)}
                      className="pd-inline-link text-[12px]!"
                    >
                      {showAllPromotions
                        ? 'Thu gọn'
                        : `Xem thêm (${promotions.length - ITEMS_TO_SHOW})`}
                    </button>
                  )}
                </div>

                <ul className="m-0 p-0 list-none flex flex-col gap-[8px]">
                  {getDisplayedPromotions().map((promotion, index) => (
                    <li
                      key={promotion._id || index}
                      className="flex items-start gap-[8px] text-[13px] text-[#374151] leading-snug"
                    >
                      <span className="w-[5px] h-[5px] rounded-full bg-[#cb1c22] shrink-0 mt-[7px]" />
                      <span>{promotion?.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Warranty Policy Section (only show when policies exist) */}
            {warranties && warranties.length > 0 && (
              <div className="pt-[14px] border-t border-[#f1f5f9]">
                <div className="flex items-center justify-between gap-[8px] mb-[10px]">
                  <span className="text-[13.5px] font-semibold text-[#111827]">
                    Chính sách bảo hành
                  </span>
                  {warranties.length > ITEMS_TO_SHOW && (
                    <button
                      type="button"
                      onClick={() => setShowAllWarranties(!showAllWarranties)}
                      className="pd-inline-link text-[12px]!"
                    >
                      {showAllWarranties
                        ? 'Thu gọn'
                        : `Xem thêm (${warranties.length - ITEMS_TO_SHOW})`}
                    </button>
                  )}
                </div>

                <ul className="m-0 p-0 list-none flex flex-col gap-[8px]">
                  {getDisplayedWarranties().map((warranty, index) => (
                    <li
                      key={warranty._id || index}
                      className="flex items-start gap-[8px] text-[13px] text-[#374151] leading-snug"
                    >
                      <IoCheckmarkCircle
                        size={15}
                        className="text-[#15803d] shrink-0 mt-[2px]"
                      />
                      <span>{warranty?.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lower Content: Description & Specifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[12px] lg:gap-[16px] items-start mt-[16px]">
        <div className="lg:col-span-7">
          <div className="pd-card p-[16px] sm:p-[22px]">
            <ProductDescription product={product} loading={loading} />
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="pd-card p-[16px] sm:p-[22px]">
            <ProductSpecification
              product={product}
              compact
              onOpenDetail={() => setDetailDrawerSpecsVisible(true)}
            />
          </div>
        </div>
      </div>

      {/* Related Products */}
      {recommnentProducts && recommnentProducts.length > 0 && (
        <div className="mt-[16px]">
          <PreviewListProducts
            viewAll={false}
            title="Sản phẩm liên quan"
            products={recommnentProducts}
          />
        </div>
      )}

      {/* Comments & Ratings */}
      <div id="product-reviews" className="mt-[16px] scroll-mt-[84px]">
        <Comments
          stats={stats}
          product={product}
          loading={loading}
          comment={comment}
          setComment={setComment}
        />
      </div>

      {/* Product Detail Bottom Banner */}
      <BannerSlot
        position="PRODUCT_DETAIL_BOTTOM"
        variant="page-strip"
        heading="Ưu đãi dành cho bạn"
        className="mt-[20px] px-[12px] sm:px-0"
      />

      {/* Scroll-aware Flat Sticky Bottom Purchase Bar */}
      <div
        className={`pd-sticky-bar ${showStickyBar ? '' : 'is-hidden'}`}
        aria-hidden={!showStickyBar}
      >
        <div className="w-full lg:w-5/6 mx-auto px-[12px] sm:px-[16px] lg:px-0 flex items-center justify-between gap-[12px]">
          {/* Product summary (Desktop) */}
          <div className="hidden lg:flex items-center gap-[12px] min-w-0 flex-1">
            <img
              src={variantImages?.[0] || product?.thumbnail}
              alt={product?.name}
              className="w-[44px] h-[44px] object-contain rounded-[8px] border border-gray-100 bg-white p-[2px] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-[#111827] truncate">
                {product?.name}
              </div>
              <div className="text-[12.5px] text-gray-500 truncate">
                {[memoryLabel, selectedColor].filter(Boolean).join(' • ')}
              </div>
            </div>
          </div>

          {/* Price (Mobile + Desktop) */}
          <div className="flex flex-col items-start lg:items-end shrink-0">
            <span className="text-[#111827] font-bold text-[17px] sm:text-[20px] leading-tight">
              {formatCurrency(finalPrice)}đ
            </span>
            {discountPercent > 0 && (
              <span className="line-through text-gray-400 text-[12px] sm:text-[13px] leading-tight">
                {formatCurrency(originalPrice)}đ
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-[8px] shrink-0">
            <button
              type="button"
              disabled={!canPurchase}
              onClick={onAddToCartClick}
              className="pd-btn-outline px-[14px]! sm:px-[16px]!"
            >
              <LuShoppingCart size={16} strokeWidth={1.9} />
              <span className="hidden sm:inline">Thêm vào giỏ</span>
            </button>

            <button
              type="button"
              disabled={!canPurchase}
              onClick={onBuyNowClick}
              className="pd-btn-primary px-[20px]! sm:px-[24px]!"
            >
              <span>Mua ngay</span>
            </button>
          </div>
        </div>
      </div>

      {/* Full Specifications Drawer */}
      <Drawer
        title={
          <span className="font-semibold text-[16px] text-[#111827]">
            Thông số kỹ thuật
          </span>
        }
        open={detailDrawerSpecsVisible}
        placement="right"
        width={
          typeof window !== 'undefined' && window.innerWidth > 768 ? 560 : '92%'
        }
        onClose={() => setDetailDrawerSpecsVisible(false)}
      >
        <ProductSpecification product={product} />
      </Drawer>

      {/* Store Directions Drawer */}
      <Drawer
        title={
          <div className="flex items-center justify-between gap-[8px] pr-[8px]">
            <span className="inline-flex items-center gap-[8px] font-semibold text-[15.5px] text-[#111827]">
              <IoStorefrontOutline size={18} className="text-[#cb1c22]" />
              <span>Hệ thống cửa hàng</span>
            </span>
            <span className="text-[12px] font-semibold text-[#cb1c22] bg-[#fef2f2] px-[10px] py-[2px] rounded-full">
              {inStockBranchCount}/{branchs.length} còn hàng
            </span>
          </div>
        }
        open={drawerAddressVisible}
        placement="right"
        onClose={() => setDrawerAddessVisible(false)}
        width={
          typeof window !== 'undefined' && window.innerWidth > 768 ? 440 : '92%'
        }
        className="custom-drawer-body"
      >
        <div className="flex flex-col h-full">
          {/* Top Filter & Search Strip */}
          <div className="bg-white border-b border-gray-200/80 px-[16px] py-[12px] flex flex-col gap-[10px]">
            <div className="flex items-center gap-[8px]">
              <button
                type="button"
                onClick={() => setStoreFilter('all')}
                className={`pd-drawer-filter-pill ${
                  storeFilter === 'all' ? 'is-active' : ''
                }`}
              >
                Tất cả ({branchs.length})
              </button>
              <button
                type="button"
                onClick={() => setStoreFilter('in_stock')}
                className={`pd-drawer-filter-pill ${
                  storeFilter === 'in_stock' ? 'is-active' : ''
                }`}
              >
                Còn hàng ({inStockBranchCount})
              </button>
            </div>

            {branchs.length >= 4 && (
              <div className="flex items-center gap-[8px] px-[12px] h-[36px] rounded-full bg-[#f3f4f6] border border-transparent focus-within:bg-white focus-within:border-gray-300 transition-colors">
                <IoSearch size={15} className="text-gray-400 shrink-0" />
                <input
                  type="text"
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  placeholder="Tìm theo tên hoặc địa chỉ cửa hàng..."
                  className="w-full bg-transparent border-none outline-none text-[13px] text-[#111827] placeholder:text-gray-400"
                />
              </div>
            )}
          </div>

          {/* Store List */}
          <div className="flex-1 overflow-y-auto p-[16px] flex flex-col gap-[12px]">
            {filteredDrawerBranches.length > 0 ? (
              filteredDrawerBranches.map((branch) => {
                const inStock = branchStocks[branch._id];
                const isSelected = selectBranchs === branch._id;
                return (
                  <div
                    key={branch._id || branch.id}
                    className={`rounded-[10px] p-[14px] border transition-colors ${
                      isSelected
                        ? 'bg-[#fff8f8] border-[#cb1c22]'
                        : 'bg-white border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-[10px]">
                      <div className="min-w-0">
                        <div className="text-[15px] font-semibold leading-snug text-[#111827]">
                          {branch.name}
                        </div>
                        <div className="mt-[4px] flex items-start gap-[5px] text-[13px] text-[#6b7280] leading-relaxed">
                          <IoLocationOutline
                            size={15}
                            className="text-gray-400 shrink-0 mt-[2px]"
                          />
                          <span>{branch.address}</span>
                        </div>
                      </div>

                      {inStock !== undefined && (
                        <span
                          className={`pd-status-tag shrink-0 mt-[3px] ${
                            inStock ? 'is-in-stock' : 'is-out-of-stock'
                          }`}
                        >
                          {inStock ? 'Còn hàng' : 'Hết hàng'}
                        </span>
                      )}
                    </div>

                    <div className="mt-[12px] pt-[10px] border-t border-gray-100 flex flex-wrap items-center justify-between gap-[8px]">
                      {branch.phone ? (
                        <a
                          href={`tel:${branch.phone}`}
                          className="pd-store-phone"
                        >
                          <IoCallOutline size={14} className="text-gray-400" />
                          <span>{branch.phone}</span>
                        </a>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-[8px]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectBranchs(branch._id);
                            setDrawerAddessVisible(false);
                          }}
                          className={`pd-select-store-btn ${
                            isSelected ? 'is-active' : ''
                          }`}
                        >
                          {isSelected && <IoCheckmark size={13} />}
                          <span>{isSelected ? 'Đang chọn' : 'Chọn mua'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openBranchDirection(branch)}
                          className="pd-dir-pill"
                        >
                          <span>Chỉ đường</span>
                          <FiArrowUpRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-[40px] text-center text-[13.5px] text-gray-400">
                Không có cửa hàng nào phù hợp
              </div>
            )}
          </div>
        </div>
      </Drawer>
    </div>
  );
}

function ProductDetail() {
  const { id } = useParams();
  const location = useLocation();
  return <ProductDetailContent key={`${id}-${location.key}`} id={id} />;
}

export default ProductDetail;
