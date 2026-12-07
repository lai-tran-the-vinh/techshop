import { Carousel, Image, Spin, Typography, Row, Col } from 'antd';
import Products from '@services/products';
import { useState, useEffect } from 'react';
import Categories from '@services/categories';
import { PreviewListProducts } from '@components/products';

import {
  ArrowRightOutlined,
  LeftOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { callFetchBanners } from '@/services/apis';
import { useAppContext } from '@/contexts';
import Recomment from '@/services/recommend';
import CardProduct from '@/components/products/Card';

function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const navigate = useNavigate();
  const [mainBanners, setMainBanners] = useState([]);
  const [promoBanners, setPromoBanners] = useState([]);
  const [featureBanners, setFeatureBanners] = useState([]);
  const [isHovered, setIsHovered] = useState(false);
  const [recommentProducts, setRecommentProducts] = useState([]);
  const { user } = useAppContext();

  const fetchCategories = async () => {
    try {
      const categories = await Categories.getAll();
      setCategories(categories);
    } catch (error) {
      console.error('Error fetching categories:', error.message);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await Products.getAll();
      setProducts(response.result || []);
    } catch (error) {
      console.error('Error fetching products:', error.message);
    }
  };

  const fetchBanners = async () => {
    try {
      const response = await callFetchBanners();
      const allBanners = response?.data?.data || [];

      const now = new Date();
      const validBanners = allBanners.filter((banner) => {
        const start = new Date(banner.startDate);
        const end = new Date(banner.endDate);
        return (
          banner.isActive && !banner.isDeleted && now >= start && now <= end
        );
      });

      const mainBanners = validBanners.filter(
        (b) => b.position === 'HOME_MAIN',
      );
      const promoBanners = validBanners.filter(
        (b) => b.position === 'HOME_PROMO',
      );
      const featureBanners = validBanners.filter(
        (b) => b.position === 'HOME_FEATURE',
      );

      setMainBanners(mainBanners);

      setPromoBanners(promoBanners);
      setFeatureBanners(featureBanners);
    } catch (error) {
      console.error('Error fetching banners:', error.message);
      setMainBanners([]);
      setPromoBanners([]);
      setFeatureBanners([]);
    }
  };
  const fetchRecommendations = async (userId) => {
    try {
      const res = userId
        ? await Recomment.getRecommendationsByUser(userId)
        : await Recomment.getRecommendationsPopular();
      setRecommentProducts(res || []);
    } catch (error) {
      console.error('Error fetching recommendations:', error);
      setRecommentProducts([]);
    }
  };

  useEffect(() => {
    document.title = 'Trang chủ';
    let isMounted = true;

    const initializeData = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchCategories(),
          fetchProducts(),
          fetchBanners(),
          fetchRecommendations(user?._id),
        ]);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initializeData();

    return () => {
      isMounted = false;
    };
  }, [user?._id]);

  const CustomNextArrow = ({ onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className={`absolute -right-5 lg:-right-1 h-[60px] w-[60px] rounded-l-full flex items-center justify-center hover:opacity-80 bg-white/30 backdrop-filter backdrop-blur-md top-1/2 -translate-y-1/2 z-10 text-white cursor-pointer shadow-lg transition-all duration-300 ${
        isHovered ? 'opacity-100' : 'opacity-0'
      }`}
      aria-label="Next slide"
    >
      <RightOutlined className="text-lg font-bold" />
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
      <LeftOutlined className="text-lg font-bold" />
    </button>
  );

  const handleBannerClick = (banner) => {
    if (banner.linkTo) {
      window.location.href = banner.linkTo;
    }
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
      <section className="w-full my-15">
        <Row gutter={[10]} className="w-full! h-full! mx-auto!">
          <Col
            xs={24}
            md={24}
            lg={promoBanners?.length > 0 ? 18 : 24}
            xl={promoBanners?.length > 0 ? 19 : 24}
          >
            <div
              className="relative rounded-lg overflow-hidden"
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
                    key={index}
                    className="relative h-[180px] sm:h-[300px] md:h-[400px] lg:h-[500px] xl:h-[600px]   cursor-pointer"
                    onClick={() => handleBannerClick(banner)}
                  >
                    <img
                      src={banner.imageUrl}
                      alt={`Banner ${index}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </Carousel>
            </div>
          </Col>

          {promoBanners?.length > 0 && (
            <Col xs={0} md={0} lg={6} xl={5} className="p-0! ">
              <div className="flex flex-col h-full gap-6">
                {promoBanners.slice(0, 3).map((banner, index) => (
                  <div
                    key={index}
                    className="h-1/3 cursor-pointer "
                    onClick={() => handleBannerClick(banner)}
                  >
                    <div className="relative h-full w-full rounded-xl overflow-hidden">
                      <img
                        src={banner.imageUrl}
                        alt={banner.title}
                        className="w-full! h-full! object-cover! cursor-pointer"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Col>
          )}
        </Row>
      </section>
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
      <section className="w-full pb-12">
        <div className=" mx-auto space-y-12">
          {categories?.map((category) => {
            const filteredProducts = products.filter(
              (product) =>
                product.category?.name === category.name &&
                product.isActive === true,
            );

            if (filteredProducts.length === 0) return null;
            return (
              <PreviewListProducts
                key={category._id}
                loading={false}
                category={category}
                products={filteredProducts}
                title={category.name}
                className="mt-4 sm:mt-8"
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default Home;
