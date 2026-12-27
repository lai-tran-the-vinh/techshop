import { Carousel, Image, Spin, Typography, Row, Col } from 'antd';
import Products from '@services/products';
import { useState, useEffect, useMemo } from 'react';
import Categories from '@services/categories';
import { PreviewListProducts } from '@components/products';
import BannerSlot, {
  navigateFromBanner,
  trackBannerViewOnce,
} from '@/components/app/BannerSlot';

import {
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
} from 'react-icons/hi2';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '@/contexts';
import Recomment from '@/services/recommend';
import { StoreLocatorSection } from '@/components/app';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import { useAllActiveBanners } from '@/hooks/useBanners';

function Home() {
  const { user } = useAppContext();
  const navigate = useNavigate();
  const [isHovered, setIsHovered] = useState(false);

  const { data: categories = [], isPending: isCategoriesPending } = useQuery({
    queryKey: queryKeys.homeCategories,
    queryFn: async () => (await Categories.getAll()) || [],
    staleTime: STALE_TIME.CATALOG,
  });

  const { data: products = [], isPending: isProductsPending } = useQuery({
    queryKey: queryKeys.homeProducts,
    queryFn: async () => {
      const response = await Products.getAll();
      return response?.result || [];
    },
    staleTime: STALE_TIME.PRODUCTS,
  });

  const { banners: activeBanners, isPending: isBannersPending } =
    useAllActiveBanners();

  const mainBanners = useMemo(
    () => activeBanners.filter((b) => b.position === 'HOME_MAIN'),
    [activeBanners],
  );

  useEffect(() => {
    mainBanners.forEach((b) => trackBannerViewOnce(b._id));
  }, [mainBanners]);

  const { data: recommentProducts = [], isPending: isRecommendPending } =
    useQuery({
      queryKey: queryKeys.recommendations(user?._id),
      queryFn: async () => {
        const res = user?._id
          ? await Recomment.getRecommendationsByUser(user._id)
          : await Recomment.getRecommendationsPopular();
        return res || [];
      },
      staleTime: STALE_TIME.PRODUCTS,
    });

  const loading =
    isCategoriesPending ||
    isProductsPending ||
    isBannersPending ||
    isRecommendPending;

  useEffect(() => {
    document.title = 'Trang chủ';
  }, []);

  const CustomNextArrow = ({ onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className={`absolute -right-5 lg:-right-1 h-[60px] w-[60px] rounded-l-full flex items-center justify-center hover:opacity-80 bg-white/30 backdrop-filter backdrop-blur-md top-1/2 -translate-y-1/2 z-10 text-white cursor-pointer shadow-lg transition-all duration-300 ${
        isHovered ? 'opacity-100' : 'opacity-0'
      }`}
      aria-label="Next slide"
    >
      <HiOutlineChevronRight size={22} />
    </button>
  );

  const CustomPrevArrow = ({ onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className={`absolute -left-5 lg:-left-1 h-[60px] w-[60px] rounded-r-full flex items-center justify-center hover:opacity-80 bg-white/30 backdrop-filter backdrop-blur-md top-1/2 -translate-y-1/2 z-10 text-white cursor-pointer shadow-lg transition-all duration-300 ${
        isHovered ? 'opacity-100' : 'opacity-0'
      }`}
      aria-label="Previous slide"
    >
      <HiOutlineChevronLeft size={22} />
    </button>
  );

  const handleBannerClick = (banner) => {
    navigateFromBanner(banner, navigate);
  };
  if (loading) {
    return (
      <div className="w-full min-h-[calc(100vh-80px)] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen px-4 sm:px-8 lg:px-0">
      {mainBanners.length > 0 && (
        <section className="w-full my-[14px]">
          <div
            className="banner-slot-carousel relative"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <Carousel
              arrows
              autoplay={{ dotDuration: true }}
              autoplaySpeed={5000}
              infinite
              slidesToShow={1}
              dots
              nextArrow={<CustomNextArrow />}
              prevArrow={<CustomPrevArrow />}
              dotPosition="bottom"
            >
              {mainBanners.map((banner, index) => (
                <div
                  key={banner._id || index}
                  className="relative h-[200px] sm:h-[320px] md:h-[400px] lg:h-[480px] cursor-pointer"
                  onClick={() => handleBannerClick(banner)}
                >
                  <img
                    src={banner.imageUrl}
                    alt={banner.title || `Banner ${index}`}
                    className="w-full h-full object-cover block"
                  />
                </div>
              ))}
            </Carousel>
          </div>
        </section>
      )}

      {!loading && recommentProducts.length > 0 && (
        <>
          <PreviewListProducts
            key="recommended_products"
            loading={false}
            products={recommentProducts}
            viewAll={false}
            title={'Sản phẩm có thể phù hợp với bạn'}
            className="mt-4 sm:mt-8"
          />
        </>
      )}

      {/* Danh sách danh mục */}
      <section className="w-full mt-12">
        <div className="mx-auto ">
          <Row justify="center" gutter={[10]} className="flex! flex-1/2">
            {categories?.map((category, index) => {
              return (
                <Col
                  key={index}
                  xs={12}
                  sm={12}
                  md={8}
                  lg={6}
                  xl={4}
                  className="mb-6"
                >
                  <div
                    key={index}
                    onClick={() => {
                      const id = category._id;
                      navigate(`/product/all/${id}`);
                    }}
                    className={`bg-white group cursor-pointer flex w-full h-full p-16 rounded-xl sm:border sm:border-gray-200 hover:shadow-md transition-shadow`}
                  >
                    <div className="w-[50%] flex justify-start">
                      <Typography.Text
                        strong
                        className="text-base! font-bold! w-[100%]!"
                      >
                        {category.name}
                      </Typography.Text>
                    </div>
                    <div className="flex-1">
                      <Image
                        preview={false}
                        className="group-hover:scale-105! transition-all! rounded-2xl"
                        src={category.logo || 'https://via.placeholder.com/150'}
                      />
                    </div>
                  </div>
                </Col>
              );
            })}
          </Row>
        </div>
      </section>

      <BannerSlot
        position="HOME_FEATURE"
        variant="feature"
        heading="Ưu đãi nổi bật"
        maxItems={3}
        className="mt-[20px] mb-[8px]"
      />

      <section className="w-full pb-12">
        <div className="mx-auto space-y-12">
          {(() => {
            const visibleSections = (categories || [])
              .map((category) => ({
                category,
                filteredProducts: products.filter(
                  (product) =>
                    product.category?.name === category.name &&
                    product.isActive === true,
                ),
              }))
              .filter((section) => section.filteredProducts.length > 0);

            if (visibleSections.length === 0) {
              return (
                <BannerSlot
                  position="HORIZONTAL_BANNER"
                  variant="horizontal"
                  heading="Chương trình khuyến mãi"
                  className="mt-[20px]"
                />
              );
            }

            return visibleSections.map(({ category, filteredProducts }, idx) => (
              <div key={category._id}>
                <PreviewListProducts
                  loading={false}
                  category={category}
                  products={filteredProducts}
                  title={category.name}
                  className="mt-4 sm:mt-8"
                />
                {idx === 0 && (
                  <BannerSlot
                    position="HORIZONTAL_BANNER"
                    variant="horizontal"
                    heading="Chương trình khuyến mãi"
                    className="mt-[20px]"
                  />
                )}
              </div>
            ));
          })()}
        </div>
      </section>
      {/* Hệ thống cửa hàng TechShop (Interactive Split Sheet + Live Map) */}
      <StoreLocatorSection />
    </div>
  );
}

export default Home;
