import { Spin, Drawer } from 'antd';
import {
  IoCallOutline,
  IoCartOutline,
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
import '@styles/product-detail.css';
import Products from '@services/products';
import { useState, useEffect } from 'react';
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

  const loading = isProductPending;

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

      {/* Top Hero: Gallery + Store Availability (Left) | Buy Box (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[12px] lg:gap-[16px] items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 flex flex-col gap-[12px] lg:gap-[16px]">
          {/* Gallery Card */}
          <div className="pd-card p-[14px] sm:p-[20px]">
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

          {/* Store Availability Card */}
          {branchs.length > 0 && (
            <div className="pd-card p-[16px] sm:p-[20px]">
              <div className="flex flex-wrap items-center justify-between gap-[8px] mb-[14px]">
                <div className="flex items-center gap-[8px]">
                  <IoStorefrontOutline
                    size={18}
                    className="text-[#cb1c22] shrink-0"
                  />
                  <h2 className="m-0! text-[16px] font-semibold text-[#111827] leading-none">
                    Chọn cửa hàng có sẵn
                  </h2>
                  {Object.keys(branchStocks).length > 0 && (
                    <span className="inline-flex items-center text-[12px] font-medium text-gray-500 bg-gray-100 px-[8px] h-[22px] rounded-full leading-none">
                      {inStockBranchCount}/{branchs.length} còn hàng
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setDrawerAddessVisible(true)}
                  className="pd-inline-link"
                >
                  <IoLocationOutline size={15} />
                  <span>Chỉ đường cửa hàng</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px]">
                {branchs.map((branch) => {
                  const inStock = branchStocks[branch._id];
                  const isSelected = selectBranchs === branch._id;
                  const isOut = inStock === false;

                  return (
                    <button
                      type="button"
                      key={branch._id}
                      onClick={() => setSelectBranchs(branch._id)}
                      className={`pd-option-chip p-[12px] sm:p-[14px] flex flex-col justify-between gap-[6px] ${
                        isSelected ? 'is-selected' : ''
                      }`}
                    >
                      {isSelected && (
                        <span className="pd-option-check" aria-hidden="true">
                          <IoCheckmark size={11} />
                        </span>
                      )}

                      <div className="flex items-center justify-between gap-[8px]">
                        <span
                          className={`text-[14px] font-semibold leading-snug truncate ${
                            isSelected
                              ? 'text-[#cb1c22]'
                              : isOut
                                ? 'text-gray-500'
                                : 'text-[#111827]'
                          }`}
                        >
                          {branch.name}
                        </span>
                        <span className="shrink-0">
                          {inStock === undefined ? (
                            <span className="pd-status-tag is-checking">
                              <span className="pd-status-dot" />
                              <span>Đang tra...</span>
                            </span>
                          ) : inStock ? (
                            <span className="pd-status-tag is-in-stock">
                              <span className="pd-status-dot" />
                              <span>Còn hàng</span>
                            </span>
                          ) : (
                            <span className="pd-status-tag is-out-of-stock">
                              <span className="pd-status-dot" />
                              <span>Hết hàng</span>
                            </span>
                          )}
                        </span>
                      </div>

                      <p className="m-0! text-[12.5px] text-gray-500 leading-relaxed line-clamp-2">
                        {branch.address}
                      </p>

                      {branch.phone && (
                        <span className="text-[12px] font-medium text-gray-600">
                          {branch.phone}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column — Buy Box */}
        <div className="lg:col-span-5 lg:sticky lg:top-[84px]">
          <div className="pd-card p-[16px] sm:p-[22px] flex flex-col gap-[16px]">
            {/* Title & Rating Meta */}
            <div>
              <h1 className="m-0! text-[21px] sm:text-[24px] font-bold text-[#111827] leading-snug">
                {product.name}
              </h1>

              <div className="mt-[8px] flex flex-wrap items-center gap-x-[10px] gap-y-[6px] text-[13px] text-gray-500">
                <button
                  type="button"
                  onClick={scrollToReviews}
                  className="inline-flex items-center gap-[4px] bg-transparent border-none p-0 cursor-pointer text-gray-600 hover:text-[#cb1c22] transition-colors"
                >
                  <IoStar size={14} className="text-[#f59e0b]" />
                  <span className="font-semibold text-[#111827]">
                    {stats?.averageRating
                      ? Number(stats.averageRating).toFixed(1)
                      : '0.0'}
                  </span>
                  <span>({stats?.totalComments || 0} đánh giá)</span>
                </button>

                {product?.brand?.name && (
                  <>
                    <span className="text-gray-300">|</span>
                    <span>
                      Thương hiệu:{' '}
                      <strong className="font-medium text-[#111827]">
                        {product.brand.name}
                      </strong>
                    </span>
                  </>
                )}

                <span className="text-gray-300">|</span>
                <button
                  type="button"
                  onClick={() => setDetailDrawerSpecsVisible(true)}
                  className="pd-inline-link"
                >
                  <IoListOutline size={15} />
                  <span>Thông số kỹ thuật</span>
                </button>
              </div>
            </div>

            {/* Price Block */}
            <div className="rounded-[12px] bg-[#fafafa] border border-gray-200/80 px-[16px] py-[14px]">
              <div className="flex flex-wrap items-baseline gap-x-[10px] gap-y-[4px]">
                <span className="text-[24px] sm:text-[28px] font-bold text-[#cb1c22] leading-none">
                  {formatCurrency(finalPrice)}₫
                </span>

                {discountPercent > 0 && (
                  <>
                    <span className="text-[14.5px] text-gray-400 line-through">
                      {formatCurrency(originalPrice)}₫
                    </span>
                    <span className="inline-flex items-center px-[8px] py-[2px] rounded-full bg-[#fee2e2] text-[#cb1c22] text-[12px] font-semibold">
                      -{discountPercent}%
                    </span>
                  </>
                )}
              </div>

              {discountPercent > 0 && savedAmount > 0 && (
                <div className="mt-[6px] text-[12.5px] font-medium text-[#059669]">
                  Tiết kiệm {formatCurrency(savedAmount)}₫
                </div>
              )}

              {selectedWarrantyObj && selectedWarrantyObj.price > 0 && (
                <div className="mt-[6px] pt-[6px] border-t border-gray-200/70 text-[12.5px] text-gray-600 flex items-center justify-between">
                  <span>{selectedWarrantyObj.name}</span>
                  <span className="font-semibold text-[#111827]">
                    +{formatCurrency(selectedWarrantyObj.price)}₫
                  </span>
                </div>
              )}
            </div>

            {/* Memory Selector */}
            {uniqueMemoryVariants.length > 0 && (
              <div>
                <div className="text-[13.5px] font-semibold text-[#374151] mb-[10px]">
                  Phiên bản bộ nhớ
                </div>
                <div className="flex flex-wrap gap-[10px]">
                  {uniqueMemoryVariants.map((variant, index) => {
                    const isSelected =
                      selectedMemory?.ram === variant.memory?.ram &&
                      selectedMemory?.storage === variant.memory?.storage;
                    const label =
                      variant.memory?.storage && variant.memory?.ram
                        ? `${variant.memory.storage} - ${variant.memory.ram}`
                        : variant.memory?.storage ||
                          variant.memory?.ram ||
                          'Tiêu chuẩn';

                    return (
                      <button
                        type="button"
                        key={`memory-${index}`}
                        onClick={() => {
                          setSelectedMemory(variant.memory);
                          setSelectedColor(variant.color?.[0]?.colorName || '');
                        }}
                        className={`pd-option-chip px-[14px] h-[40px] flex items-center justify-center text-[13.5px] font-medium ${
                          isSelected ? 'is-selected' : ''
                        }`}
                      >
                        {isSelected && (
                          <span className="pd-option-check" aria-hidden="true">
                            <IoCheckmark size={11} />
                          </span>
                        )}
                        <span
                          className={
                            isSelected
                              ? 'text-[#cb1c22] font-semibold'
                              : 'text-[#111827]'
                          }
                        >
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Color Selector */}
            {selectedVariant?.color?.length > 0 && (
              <div>
                <div className="text-[13.5px] text-[#374151] mb-[10px]">
                  <span className="font-semibold">Màu sắc:</span>{' '}
                  <span className="text-[#111827] font-medium">
                    {selectedColor || 'Chưa chọn'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-[10px]">
                  {selectedVariant.color.map((color, index) => {
                    const isSelected = selectedColor === color.colorName;
                    return (
                      <button
                        type="button"
                        key={`color-${index}`}
                        onClick={() => setSelectedColor(color.colorName)}
                        className={`pd-option-chip p-[8px] flex items-center gap-[10px] ${
                          isSelected ? 'is-selected' : ''
                        }`}
                      >
                        {isSelected && (
                          <span className="pd-option-check" aria-hidden="true">
                            <IoCheckmark size={11} />
                          </span>
                        )}

                        <div className="w-[42px] h-[42px] rounded-[6px] bg-white border border-gray-100 p-[2px] flex items-center justify-center shrink-0 overflow-hidden">
                          <img
                            src={
                              color.images?.[0] ||
                              'https://dummyimage.com/100x100/f3f4f6/9ca3af&text=No+Image'
                            }
                            alt={color.colorName}
                            className="w-full h-full object-contain"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-[13px] font-semibold truncate leading-snug ${
                              isSelected ? 'text-[#cb1c22]' : 'text-[#111827]'
                            }`}
                          >
                            {color.colorName}
                          </div>
                          <div className="text-[12px] text-gray-500 mt-[2px]">
                            {formatCurrency(finalPrice)}₫
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Extended Warranty (only when paid options exist) */}
            {paidWarranties.length > 0 && (
              <div>
                <div className="text-[13.5px] font-semibold text-[#374151] mb-[8px]">
                  Bảo hành mở rộng (Tùy chọn)
                </div>
                <div className="flex flex-col gap-[8px]">
                  <button
                    type="button"
                    onClick={() => setSelectedWarranty(null)}
                    className={`pd-option-chip px-[12px] py-[10px] flex items-center justify-between text-[13px] ${
                      selectedWarranty === null ? 'is-selected' : ''
                    }`}
                  >
                    <span className="font-medium text-[#111827]">
                      Bảo hành tiêu chuẩn (Mặc định)
                    </span>
                    <span className="text-[12px] text-gray-500">Miễn phí</span>
                  </button>

                  {paidWarranties.map((warranty) => {
                    const isSelected = selectedWarranty === warranty._id;
                    return (
                      <button
                        type="button"
                        key={warranty._id}
                        onClick={() => setSelectedWarranty(warranty._id)}
                        className={`pd-option-chip px-[12px] py-[10px] flex items-center justify-between gap-[8px] text-[13px] ${
                          isSelected ? 'is-selected' : ''
                        }`}
                      >
                        {isSelected && (
                          <span className="pd-option-check" aria-hidden="true">
                            <IoCheckmark size={11} />
                          </span>
                        )}
                        <span className="font-medium text-[#111827] pr-[8px]">
                          {warranty.name}
                        </span>
                        <span className="text-[12.5px] font-semibold text-[#cb1c22] shrink-0 pr-[10px]">
                          +{formatCurrency(warranty.price || 0)}₫
                        </span>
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

            {/* Primary CTA Buttons inside Buy Box */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[10px]">
              <button
                type="button"
                disabled={!canPurchase}
                onClick={onAddToCartClick}
                className="pd-btn-outline w-full"
              >
                <IoCartOutline size={19} />
                <span>Thêm vào giỏ</span>
              </button>

              <button
                type="button"
                disabled={!canPurchase}
                onClick={onBuyNowClick}
                className="pd-btn-primary w-full"
              >
                <span>Mua ngay</span>
              </button>
            </div>

            {/* Promotions Section */}
            {promotions && promotions.length > 0 ? (
              <div className="rounded-[10px] border border-gray-200 overflow-hidden">
                <div className="px-[14px] py-[10px] bg-[#fef2f2] border-b border-[#fee2e2] flex items-center justify-between gap-[8px]">
                  <div className="flex items-center gap-[7px] text-[13.5px] font-semibold text-[#cb1c22]">
                    <IoGiftOutline size={17} />
                    <span>Ưu đãi & Khuyến mãi</span>
                  </div>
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

                <div className="p-[12px] flex flex-col gap-[8px] bg-white">
                  {getDisplayedPromotions().map((promotion, index) => (
                    <div
                      key={promotion._id || index}
                      className="flex items-start gap-[8px] text-[13px] text-[#374151] leading-snug"
                    >
                      <span className="w-[18px] h-[18px] rounded-full bg-[#cb1c22] text-white text-[11px] font-semibold flex items-center justify-center shrink-0 mt-[1px]">
                        {index + 1}
                      </span>
                      <span>{promotion?.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-[10px] border border-gray-200/80 bg-[#fafafa] px-[14px] py-[11px] flex items-center gap-[8px] text-[13px] text-gray-500">
                <IoGiftOutline size={16} className="text-gray-400 shrink-0" />
                <span>Hiện chưa có chương trình khuyến mãi cho sản phẩm này.</span>
              </div>
            )}

            {/* Warranty Policy Section */}
            {warranties && warranties.length > 0 ? (
              <div className="rounded-[10px] border border-gray-200 overflow-hidden">
                <div className="px-[14px] py-[10px] bg-[#fafafa] border-b border-gray-200 flex items-center justify-between gap-[8px]">
                  <div className="flex items-center gap-[7px] text-[13.5px] font-semibold text-[#111827]">
                    <IoShieldCheckmarkOutline
                      size={17}
                      className="text-[#cb1c22]"
                    />
                    <span>Chính sách bảo hành</span>
                  </div>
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

                <div className="p-[12px] flex flex-col gap-[8px] bg-white">
                  {getDisplayedWarranties().map((warranty, index) => (
                    <div
                      key={warranty._id || index}
                      className="flex items-start gap-[8px] text-[13px] text-[#374151] leading-snug"
                    >
                      <IoCheckmarkCircle
                        size={16}
                        className="text-[#cb1c22] shrink-0 mt-[1px]"
                      />
                      <span>{warranty?.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-[10px] border border-gray-200/80 bg-[#fafafa] px-[14px] py-[11px] flex items-center gap-[8px] text-[13px] text-gray-500">
                <IoShieldCheckmarkOutline
                  size={16}
                  className="text-gray-400 shrink-0"
                />
                <span>Bảo hành chính hãng theo tiêu chuẩn nhà sản xuất.</span>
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

      {/* Flat Sticky Bottom Purchase Bar */}
      <div className="pd-sticky-bar">
        <div className="w-full lg:w-5/6 mx-auto px-[12px] sm:px-[16px] lg:px-0 py-[10px] flex items-center justify-between gap-[12px]">
          {/* Product summary (Desktop) */}
          <div className="hidden lg:flex items-center gap-[12px] min-w-0 flex-1">
            <img
              src={variantImages?.[0] || product?.thumbnail}
              alt={product?.name}
              className="w-[46px] h-[46px] object-contain rounded-[8px] border border-gray-100 bg-white p-[2px] shrink-0"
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
            <span className="text-[#cb1c22] font-bold text-[17px] sm:text-[20px] leading-tight">
              {formatCurrency(finalPrice)}₫
            </span>
            {discountPercent > 0 && (
              <span className="line-through text-gray-400 text-[12px] sm:text-[13px] leading-tight">
                {formatCurrency(originalPrice)}₫
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-[8px] sm:gap-[10px] shrink-0">
            <button
              type="button"
              disabled={!canPurchase}
              onClick={onAddToCartClick}
              className="pd-btn-outline h-[42px]! px-[12px]! sm:px-[18px]! text-[13.5px]! sm:text-[14px]!"
            >
              <IoCartOutline size={18} />
              <span className="hidden sm:inline">Thêm vào giỏ</span>
            </button>

            <button
              type="button"
              disabled={!canPurchase}
              onClick={onBuyNowClick}
              className="pd-btn-primary h-[42px]! px-[18px]! sm:px-[26px]! text-[13.5px]! sm:text-[14.5px]!"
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
                    className={`bg-white rounded-[12px] p-[15px] border transition-colors ${
                      isSelected
                        ? 'border-[#cb1c22] bg-[#fffafa]'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-[10px]">
                      <div className="min-w-0">
                        <div
                          className={`text-[15px] font-semibold leading-snug ${
                            isSelected ? 'text-[#cb1c22]' : 'text-[#111827]'
                          }`}
                        >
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
                          <span className="pd-status-dot" />
                          <span>{inStock ? 'Còn hàng' : 'Hết hàng'}</span>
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
