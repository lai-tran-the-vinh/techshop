import {
  Spin,
  Row,
  Col,
  Typography,
  Button,
  Card,
  Rate,
  Space,
  Tabs,
  Image,
  Carousel,
  Flex,
  Drawer,
  Slider,
  Tag,
  Radio,
} from 'antd';
import {
  BsShop,
  BsSignTurnRightFill,
  BsCartPlusFill,
  BsFillGeoAltFill,
  BsFillGiftFill,
  BsCheckCircleFill,
} from 'react-icons/bs';
import '@styles/product-detail.css';
import { BsFillTelephoneFill } from 'react-icons/bs';
import {
  ShoppingCartOutlined,
  CheckCircleOutlined,
  GiftOutlined,
  CreditCardOutlined,
  RightOutlined,
} from '@ant-design/icons';
import Products from '@services/products';
import { useState, useEffect } from 'react';
import {
  useLocation,
  useNavigate,
  useNavigationType,
  useParams,
} from 'react-router-dom';

import { useAppContext } from '@contexts';
import { Comments } from '@components/products';
import 'react-loading-skeleton/dist/skeleton.css';
import { ProductSpecification } from '@components/products';
import { ProductDescription } from '@components/products';
import { callFetchBranches, callFetchStats } from '@/services/apis';
import { formatCurrency } from '@/helpers';
import CartServices from '@/services/carts';

import SliderProduct from '@/components/app/ImagesSlider';
import Recomment from '@/services/recommend';
import Inventory from '@/services/inventories';
import { PreviewListProducts } from '@components/products';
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

const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;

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
  const [showAllPromotions, setShowAllPromotions] = useState(
    () => initialSaved?.showAllPromotions ?? false,
  );
  const [showAllWarranties, setShowAllWarranties] = useState(
    () => initialSaved?.showAllWarranties ?? false,
  );
  const ITEMS_TO_SHOW = 4; // Số lượng items hiển thị ban đầu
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

  const handleAddItemsToCart = async (items) => {
    const cartServices = new CartServices();
    try {
      message.loading({
        content: 'Đang thêm sản phẩm vào giỏ hàng...',
        key: 'loading',
      });

      // Thêm warranty vào items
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
  // Tìm thông tin màu được chọn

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
        price: selectedVariant.price, // Dùng giá gốc, Order page sẽ tự tính discount nếu cần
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

  // Tìm variant được chọn - chỉ khi đã chọn cả memory và color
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

  const variantImages = selectedColorData?.images || [];
  const galleryImages = product.galleryImages || [];

  const allImages = [...variantImages, ...galleryImages];

  const currentStock = branchStocks[selectBranchs];

  // Helper functions để hiển thị items
  const getDisplayedPromotions = () => {
    if (!promotions) return [];
    return showAllPromotions ? promotions : promotions.slice(0, ITEMS_TO_SHOW);
  };

  const getDisplayedWarranties = () => {
    if (!warranties) return [];
    return showAllWarranties ? warranties : warranties.slice(0, ITEMS_TO_SHOW);
  };

  if (loading) {
    return (
      <div className="w-full h-[calc(100vh-60px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="w-full h-full font-inter md:mt-10 px-0 sm:px-4 md:px-10 pb-[100px]">
      <div className="mx-auto rounded-[10px]">
        <Row
          align="stretch"
          gutter={[
            { xs: 0, sm: 10 },
            { xs: 0, sm: 10 },
          ]}
        >
          <Col xl={14} lg={14} md={24} sm={24} xs={24} className="flex">
            <div className="w-full h-full bg-white rounded-none sm:rounded-xl sm:border sm:border-gray-200 p-4 sm:p-20 flex! flex-col!">
              <div className="relative h-[60%] sm:h-[80%] px-10 sm:px-0">
                <SliderProduct images={allImages} />
              </div>
              <div className="sm:p-4 flex-1 px-4 sm:px-0 mt-4 sm:mt-0">
                {branchs.length > 0 && (
                  <div className="mt-8 sm:mt-12 pt-6 sm:pt-8 border-t border-gray-100">
                    <h3 className="text-[18px] font-semibold text-gray-900 mb-5">
                      Chọn cửa hàng có sẵn
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {branchs.map((branch) => {
                        const inStock = branchStocks[branch._id];
                        const isSelected = selectBranchs === branch._id;

                        return (
                          <div
                            key={branch._id}
                            onClick={() => setSelectBranchs(branch._id)}
                            className={`flex flex-col p-10 rounded-lg border cursor-pointer transition-all duration-200 ${
                              isSelected
                                ? 'border-[#cb1c22] ring-1 ring-[#cb1c22] bg-white'
                                : 'border-gray-300 hover:border-gray-400 bg-white'
                            }`}
                          >
                            <div className="flex justify-between items-start mb-2 gap-3">
                              <Text
                                className={`font-semibold text-[15px] leading-snug ${isSelected ? 'text-[#cb1c22]' : 'text-gray-900'}`}
                              >
                                {branch.name}
                              </Text>
                              <div className="shrink-0">
                                {inStock === undefined ? (
                                  <span className="text-gray-500 text-[12px] font-medium bg-gray-100 border border-gray-200 px-6 py-4 rounded-md">
                                    Đang tra...
                                  </span>
                                ) : inStock ? (
                                  <span className="text-green-700 text-[12px] font-medium bg-green-50 border border-green-200 px-6 py-4 rounded-md">
                                    Còn hàng
                                  </span>
                                ) : (
                                  <span className="text-red-600 text-[12px] font-medium bg-red-50 border border-red-200 px-6 py-4 rounded-md">
                                    Hết hàng
                                  </span>
                                )}
                              </div>
                            </div>

                            <Text className="text-[13px] text-gray-500 leading-relaxed mb-4 flex-1">
                              {branch.address}
                            </Text>

                            {branch.phone && (
                              <Text className="text-[13px] font-medium text-gray-700">
                                {branch.phone}
                              </Text>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Col>

          <Col xl={10} lg={10} md={24} sm={24} xs={24} className="flex">
            <Card
              className="w-full! h-full! rounded-none! sm:rounded-xl! border-none! sm:border-solid! sm:border-gray-200! flex! flex-col!"
              styles={{
                body: { display: 'flex', flexDirection: 'column', flex: 1 },
              }}
            >
              <div className="mb-4">
                <Title
                  level={3}
                  className="mb-2 text-lg sm:text-xl lg:text-2xl"
                >
                  {product.name}
                </Title>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-8 lg:gap-10 mb-6 sm:mb-10">
                  <Rate
                    disabled
                    value={stats?.averageRating || 0}
                    className="text-sm"
                  />
                  <Text type="secondary" className="text-xs sm:text-sm">
                    {stats?.totalComments} lượt đánh giá
                  </Text>
                  <Button
                    type="link"
                    size="small"
                    className="p-0 text-xs text-primary! sm:text-sm"
                    onClick={() => setDetailDrawerSpecsVisible(true)}
                  >
                    Thông số kỹ thuật
                  </Button>
                </div>
              </div>
              <div className="mb-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-baseline gap-10 sm:gap-3 mb-2">
                  <Title level={2} className="text-2xl! sm:text-2xl! mr-6!">
                    {`${formatCurrency(selectedVariant?.price - selectedVariant?.price * (product?.discount / 100))}đ`}
                  </Title>
                  <Text
                    delete
                    className="text-gray-500! text-base! sm:text-base!"
                  >
                    {`${formatCurrency(selectedVariant?.price)}đ`}
                  </Text>
                </div>
              </div>

              {/* Cập nhật phần Bộ nhớ theo cấu trúc mới */}
              {product.variants?.some(
                (v) => v.memory?.ram || v.memory?.storage,
              ) && (
                <div className="mb-6">
                  <Title level={5} className="mb-2 text-sm sm:text-base">
                    Bộ nhớ
                  </Title>
                  <div className="flex flex-wrap gap-3">
                    {[
                      // Tạo map để loại trùng theo `ram-storage`
                      ...new Map(
                        product.variants
                          ?.filter((v) => v.memory?.ram || v.memory?.storage)
                          .map((v) => {
                            const key = `${v.memory?.ram || 'no-ram'}-${v.memory?.storage || 'no-storage'}`;
                            return [key, v];
                          }),
                      ).values(),
                    ].map((variant, index) => {
                      const isSelected =
                        selectedMemory?.ram === variant.memory?.ram &&
                        selectedMemory?.storage === variant.memory?.storage;

                      return (
                        <div
                          key={`memory-${index}`}
                          onClick={() => {
                            setSelectedMemory(variant.memory);
                            setSelectedColor(variant.color[0]?.colorName);
                          }}
                          className={`flex items-center justify-center py-4 px-10 h-[40px] sm:h-[42px] rounded-md border cursor-pointer transition-all duration-200 ${
                            isSelected
                              ? 'border-[#cb1c22] bg-white border-2'
                              : 'border-gray-300 bg-white hover:bg-gray-50'
                          }`}
                        >
                          <Text
                            className={`text-sm! sm:text-sm! font-medium! text-gray-900!`}
                          >
                            {variant.memory?.storage && variant.memory?.ram
                              ? `${variant.memory.storage} - ${variant.memory.ram}`
                              : variant.memory?.storage ||
                                variant.memory?.ram ||
                                'Không có thông số'}
                          </Text>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedVariant && (
                <div className="mb-6">
                  <Title level={5} className="mb-2 text-sm sm:text-base">
                    Màu sắc
                  </Title>
                  <Row gutter={[8, 8]}>
                    {selectedVariant?.color?.map((color, index) => {
                      const isSelected = selectedColor === color.colorName;

                      return (
                        <Col span={12} key={`color-${index}`}>
                          <div
                            onClick={() => setSelectedColor(color.colorName)}
                            className={`flex items-center gap-4 p-8 sm:p-10 rounded-lg border cursor-pointer transition-all duration-200 ${
                              isSelected
                                ? 'border-[#cb1c22] bg-white border-2'
                                : 'border-gray-300 bg-white hover:bg-gray-50'
                            }`}
                          >
                            <div className="w-50 h-50 bg-gray-100 rounded overflow-hidden flex-shrink-0">
                              <Image
                                preview={false}
                                src={
                                  color.images?.[0] ||
                                  'https://dummyimage.com/200x200/ccc/000&text=No+Image'
                                }
                                className="w-full! h-full! object-contain!"
                              />
                            </div>
                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                              <Typography.Text
                                strong
                                className="block text-[13px]! sm:text-sm! truncate mb-1 text-gray-900!"
                              >
                                {color.colorName}
                              </Typography.Text>
                              <Typography.Text className="text-primary! font-medium! text-[12px]! block mb-0.5">
                                {formatCurrency(
                                  selectedVariant?.price -
                                    selectedVariant?.price *
                                      (product?.discount / 100),
                                )}
                                đ
                              </Typography.Text>
                              <Typography.Text
                                type="secondary"
                                className="block text-[12px]! text-gray-400!"
                              >
                                {selectedVariant.memory?.storage &&
                                selectedVariant.memory?.ram
                                  ? `${selectedVariant.memory.storage} - ${selectedVariant.memory.ram}`
                                  : selectedVariant.memory?.storage ||
                                    selectedVariant.memory?.ram}
                              </Typography.Text>
                            </div>
                          </div>
                        </Col>
                      );
                    })}
                  </Row>
                </div>
              )}

              <div className="my-20 flex flex-col gap-10">
                {/* Promotions Section với Show More */}
                <div className="border border-gray-300 rounded-md">
                  <div className="h-35 bg-[#f3f4f6] border-b rounded-t-md flex items-center justify-between border-b-gray-300 px-10">
                    <Typography.Text className="font-medium!">
                      Danh sách khuyến mãi
                    </Typography.Text>
                    {promotions && promotions.length > ITEMS_TO_SHOW && (
                      <Button
                        type="link"
                        size="small"
                        className="p-0 text-primary! text-xs!"
                        onClick={() => setShowAllPromotions(!showAllPromotions)}
                      >
                        {showAllPromotions
                          ? 'Thu gọn'
                          : `Xem thêm (${promotions.length - ITEMS_TO_SHOW})`}
                      </Button>
                    )}
                  </div>
                  <div className="p-10">
                    {promotions && promotions.length > 0 ? (
                      getDisplayedPromotions().map((promotion, index) => {
                        return (
                          <div
                            key={index}
                            className="rounded-md! flex! p-8 gap-8 items-center! shadow-none!"
                          >
                            <BsFillGiftFill className="text-primary!" />
                            <Typography.Text>{promotion?.title}</Typography.Text>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex flex-col items-center justify-center py-6">
                        <img src="/promotion.svg" alt="No promotion" className="w-[100px] h-[100px] mb-2" />
                        <Typography.Text className="text-gray-500! font-medium!">Sản phẩm chưa có khuyến mãi</Typography.Text>
                      </div>
                    )}
                  </div>
                </div>

                <div className="border border-gray-300 rounded-md">
                  <div className="h-35 bg-[#f3f4f6] border-b rounded-t-md flex items-center justify-between border-b-gray-300 px-10">
                    <Typography.Text className="font-medium!">
                      Chính sách bảo hành
                    </Typography.Text>
                    {warranties && warranties.length > ITEMS_TO_SHOW && (
                      <Button
                        type="link"
                        size="small"
                        className="p-0 text-primary! text-xs!"
                        onClick={() => setShowAllWarranties(!showAllWarranties)}
                      >
                        {showAllWarranties
                          ? 'Thu gọn'
                          : `Xem thêm (${warranties.length - ITEMS_TO_SHOW})`}
                      </Button>
                    )}
                  </div>
                  <div className="p-10">
                    {warranties && warranties.length > 0 ? (
                      getDisplayedWarranties().map((warranty, index) => {
                        return (
                          <div
                            key={index}
                            className="rounded-md! flex! p-8 gap-8 items-center! shadow-none!"
                          >
                            <BsCheckCircleFill className="text-primary!" />
                            <Typography.Text>{warranty?.name}</Typography.Text>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex flex-col items-center justify-center py-6">
                        <img src="/warranty.svg" alt="No warranty" className="w-[100px] h-[100px] mb-2" />
                        <Typography.Text className="text-gray-500! font-medium!">Sản phẩm chưa có chính sách bảo hành</Typography.Text>
                      </div>
                    )}
                  </div>
                </div>
                {/* Extended Warranty Selection */}
                {warranties?.some((w) => w.price > 0) && (
                  <div className="border border-gray-300 rounded-md p-4 mt-4">
                    <Typography.Text className="font-medium block mb-3">
                      Bảo hành mở rộng (Tùy chọn)
                    </Typography.Text>
                    <Radio.Group
                      onChange={(e) => setSelectedWarranty(e.target.value)}
                      value={selectedWarranty}
                      className="flex flex-col gap-2"
                    >
                      <Radio value={null}>Không chọn bảo hành mở rộng</Radio>
                      {warranties &&
                        warranties
                          .filter((w) => w.price > 0)
                          .map((warranty) => (
                            <Radio key={warranty._id} value={warranty._id}>
                              <Space>
                                <span>{warranty.name}</span>
                                <Tag color="gold">
                                  +{formatCurrency(warranty.price || 0)}đ
                                </Tag>
                              </Space>
                            </Radio>
                          ))}
                    </Radio.Group>
                  </div>
                )}
              </div>

              <div className="space-y-3 mt-auto!">
                <Row gutter={[8, 8]}>
                  {!selectedColor && selectedVariant && (
                    <Col span={24}>
                      <Text className="text-orange-500! text-sm! sm:text-base! text-center! font-medium!">
                        Vui lòng chọn màu sắc để tiếp tục
                      </Text>
                    </Col>
                  )}
                  {!currentStock && selectedColor && (
                    <Col span={24}>
                      <Text className="text-primary! text-sm! sm:text-base! text-center! font-medium!">
                        Sản phẩm đang tạm hết hàng ở khu vực này. Vui lòng chọn
                        khu vực khác!
                      </Text>
                    </Col>
                  )}
                  
                </Row>
              </div>
            </Card>
          </Col>
        </Row>

        <Row
          gutter={[
            { xs: 0, sm: 10 },
            { xs: 10, sm: 10 },
          ]}
          className="mt-10!"
        >
          <Col lg={14} xs={24}>
            <Card className="p-4! sm:p-10! rounded-none! sm:rounded-xl! border-none! sm:border-solid! sm:border-gray-200!">
              <ProductDescription product={product} loading={loading} />
            </Card>
          </Col>
          <Col lg={10} xs={24}>
            <Card className="p-4! sm:p-10! rounded-none! sm:rounded-xl! border-none! sm:border-solid! sm:border-gray-200!">
              <ProductSpecification product={product} />
            </Card>
          </Col>
        </Row>

        <Row
          gutter={[
            { xs: 0, sm: 10 },
            { xs: 0, sm: 10 },
          ]}
          className="mt-10!"
        >
          <Col lg={24} md={24} sm={24} xs={24}>
            {recommnentProducts && recommnentProducts.length > 0 && (
              <PreviewListProducts
                viewAll={false}
                title="Sản phẩm liên quan"
                products={recommnentProducts}
              />
            )}
          </Col>
        </Row>

        <Row
          gutter={[
            { xs: 0, sm: 10 },
            { xs: 0, sm: 10 },
          ]}
          className="mt-10!"
        >
          <Col span={24} lg={24}>
            <Comments
              stats={stats}
              product={product}
              loading={loading}
              comment={comment}
              setComment={setComment}
            />
          </Col>
        </Row>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 py-6 w-full bg-white shadow-[0_-4px_30px_rgba(0,0,0,0.15)] z-[999]">
        <div className="w-full lg:w-5/6 mx-auto pl-6 pr-16 lg:px-6 py-3 pb-5 sm:pb-3 sm:py-4 flex flex-col lg:flex-row items-center justify-between gap-3 lg:gap-4">
          <div className="hidden lg:flex items-center gap-4 flex-1">
            <Image
              src={variantImages?.[0] || product?.thumbnail}
              width={48}
              height={48}
              className="object-contain rounded"
              preview={false}
            />
            <div>
              <Text className="font-medium block text-sm! lg:text-[14px]!">
                {product?.name}
              </Text>
              <Text className="text-xs!">
                {selectedVariant?.memory?.storage &&
                selectedVariant?.memory?.ram
                  ? `${selectedVariant.memory.storage} - ${selectedVariant.memory.ram}`
                  : ''}{' '}
                {selectedColor ? `- ${selectedColor}` : ''}
              </Text>
            </div>
          </div>

          <div className="hidden lg:flex items-center justify-between lg:justify-end w-full lg:w-auto lg:mr-4">
            <span className="lg:hidden text-gray-600 text-xs font-medium">
              Tạm tính:
            </span>
            <div className="flex items-center gap-3">
              <span className="text-red-600! font-bold! text-base! sm:text-lg!">
                {formatCurrency(
                  selectedVariant?.price -
                    selectedVariant?.price * (product?.discount / 100) || 0,
                )}
                đ
              </span>
              {product?.discount > 0 && (
                <span className="line-through text-gray-400! text-sm! hidden sm:inline-block">
                  {formatCurrency(selectedVariant?.price)}đ
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 w-full lg:w-auto lg:justify-end">
            <Button
              size="large"
              disabled={!currentStock || !selectedColor}
              onClick={async () => {
                if (!user) {
                  message.warning(
                    'Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng',
                  );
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
              }}
              className="flex-1 lg:flex-none md:min-w-120! rounded-full! bg-gray-100! hover:bg-gray-200! text-gray-900! border-none! disabled:bg-gray-50! disabled:text-gray-400! font-medium! md:font-normal! h-[40px]! text-sm! sm:text-base!"
            >
              <span className="text-sm! sm:text-base! md:text-[14px]! font-medium! md:font-semibold!">Thêm vào giỏ</span>
            </Button>
            <Button
              type="primary"
              size="large"
              disabled={!currentStock || !selectedColor}
              className="flex-1 rounded-full! md:min-w-120! lg:flex-none bg-red-600! hover:bg-red-700! disabled:bg-gray-200! disabled:text-gray-400! border-none! font-medium! md:font-semibold! lg:px-8 h-[40px]! text-sm! sm:text-base! md:text-[14px]!"
              onClick={async () => {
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
              }}
            >
              Mua ngay
            </Button>
          </div>
        </div>
      </div>

      <Drawer
        title="Thông số kỹ thuật"
        open={detailDrawerSpecsVisible}
        placement="left"
        width={window.innerWidth > 768 ? 600 : '90%'}
        onClose={() => setDetailDrawerSpecsVisible(false)}
      >
        <ProductSpecification product={product} />
      </Drawer>

      <Drawer
        title="Danh sách cửa hàng"
        open={drawerAddressVisible}
        placement="right"
        onClose={() => setDrawerAddessVisible(false)}
        width={window.innerWidth > 768 ? 600 : '90%'}
        className="custom-drawer-body"
      >
        <Row gutter={[10, 10]}>
          {branchs.map((branch) => (
            <Col span={24} key={branch.id}>
              <Card className="sm:p-4 flex! gap-8!">
                <Title level={5} className="mb-4!">
                  {branch.name}
                </Title>
                <Text className="block! text-sm! sm:text-base mb-8!">
                  {branch.address}
                </Text>
                <Button
                  icon={<BsSignTurnRightFill />}
                  type="primary"
                  className="flex! items-center! justify-center! py-2 sm:py-4 px-4 sm:px-6 w-full sm:w-auto shadow-none! rounded-full! border-none! text-white font-medium!"
                  onClick={() => {
                    navigator.geolocation.getCurrentPosition((position) => {
                      const origin = `${position.coords.latitude},${position.coords.longitude}`;
                      const destination =
                        '16.163951015563573,107.69555685335028';
                      const url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
                      window.open(url, '_blank');
                    });
                  }}
                >
                  Xem chỉ đường
                </Button>
              </Card>
            </Col>
          ))}
        </Row>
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
