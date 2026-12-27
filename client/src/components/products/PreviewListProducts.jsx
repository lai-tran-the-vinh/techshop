import CardProduct from './Card';
import Slider from 'react-slick';
import { useNavigate } from 'react-router-dom';
import { Typography, Empty, Flex } from 'antd';
import { HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi2';
import { useState } from 'react';

function PreviewListProducts({
  title,
  loading,
  products = [],
  category = {},
  viewAll = true,
  className = '',
}) {
  const navigate = useNavigate();
  const [isHovered, setIsHovered] = useState(false);

  const settings = {
    speed: 500,
    infinite: products.length > 5,
    slidesToShow: 5,
    slidesToScroll: 1,
    nextArrow: <CustomNextArrow isVisible={isHovered} />,
    prevArrow: <CustomPrevArrow isVisible={isHovered} />,
    responsive: [
      {
        breakpoint: 1600,
        settings: {
          slidesToShow: 5,
          slidesToScroll: 1,
        },
      },
      {
        breakpoint: 1400,
        settings: {
          slidesToShow: 4,
          slidesToScroll: 1,
        },
      },
      {
        breakpoint: 1024,
        settings: {
          slidesToShow: 3,
          slidesToScroll: 1,
        },
      },
      {
        breakpoint: 768,
        settings: {
          slidesToShow: 3.5,
          slidesToScroll: 1,
        },
      },
      {
        breakpoint: 640,
        settings: {
          slidesToShow: products.length > 2 ? 2.15 : 2,
          slidesToScroll: 1,
          arrows: false,
        },
      },
    ],
  };

  function CustomNextArrow(properties) {
    return (
      <button
        type="button"
        onClick={properties.onClick}
        className={`absolute -right-4 sm:-right-6 lg:-right-8 xl:-right-12 h-[50px] w-[50px] sm:h-[60px] sm:w-[60px] rounded-l-full flex items-center justify-center hover:opacity-80 bg-white/50 backdrop-filter backdrop-blur-md top-1/2 -translate-y-1/2 z-10 text-white cursor-pointer shadow-2xl p-4 sm:p-6 lg:p-7 transition-all text-base sm:text-lg ${
          isHovered ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <HiOutlineChevronRight size={20} />
      </button>
    );
  }

  function CustomPrevArrow(properties) {
    return (
      <button
        type="button"
        onClick={properties.onClick}
        className={`absolute -left-4 sm:-left-6 lg:-left-8 xl:-left-19 h-[50px] w-[50px] sm:h-[60px] sm:w-[60px] rounded-r-full flex items-center justify-center hover:opacity-80 bg-white/50 drop-filter backdrop-blur-md top-1/2 -translate-y-1/2 z-10 text-white cursor-pointer shadow-2xl p-4 sm:p-6 lg:p-7 transition-all text-base sm:text-lg ${
          isHovered ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <HiOutlineChevronLeft size={20} />
      </button>
    );
  }

  return (
    <div
      className={`w-full bg-white border-y border-[#e5e7eb] rounded-none sm:rounded-[12px] sm:border sm:border-gray-200 sm:pb-[10px] overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between gap-[10px] px-[16px] sm:px-[22px] pt-[16px] sm:pt-[22px] pb-[10px] sm:pb-[6px]">
        <h2 className="m-0! text-[17px]! sm:text-[21px]! lg:text-[24px]! font-semibold! tracking-[-0.015em]! text-[#111827]! leading-snug!">
          {title}
        </h2>

        {viewAll && (
          <span
            onClick={() => {
              const id = category._id;
              navigate(`/product/all/${id}`);
            }}
            className="cursor-pointer text-[13px] sm:text-[14px] font-medium text-[#cb1c22] hover:underline shrink-0"
          >
            Xem tất cả
          </span>
        )}
      </div>

      <Flex justify="center">
        {products.length === 0 && (
          <div className="w-full">
            <Empty
              className="mx-auto"
              description={
                <Typography.Text className="font-inter text-gray-400">
                  Không tìm thấy sản phẩm
                </Typography.Text>
              }
            />
          </div>
        )}

        <div
          className="w-full relative"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <Slider
            {...settings}
            className="bg-white px-[11px]! sm:px-[14px]! pt-[2px]! pb-[16px]! sm:py-[12px]! w-full sm:rounded-xl! h-full [&_.slick-track]:!ml-0 [&_.slick-track]:!flex [&_.slick-slide]:!h-auto [&_.slick-slide>div]:!h-full [&_.slick-list]:!py-2 sm:[&_.slick-list]:!py-4"
          >
            {products.map((product, index) => {
              return (
                <div key={index} className="px-[5px] sm:px-[8px] h-full">
                  <CardProduct
                    product={product}
                    loading={loading}
                    className="w-full!"
                  />
                </div>
              );
            })}
          </Slider>
        </div>
      </Flex>
    </div>
  );
}

export default PreviewListProducts;
