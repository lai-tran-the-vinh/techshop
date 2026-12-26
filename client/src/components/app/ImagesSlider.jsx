import React, { useEffect, useState } from 'react';
import {
  HiChevronLeft,
  HiChevronRight,
  HiOutlinePhoto,
} from 'react-icons/hi2';

const SliderProduct = ({ images = [] }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);

  const imagesSignature = images.join('|');
  useEffect(() => {
    setCurrentSlide(0);
  }, [imagesSignature]);

  const minSwipeDistance = 50;

  const onTouchStart = (e) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e) => setTouchEnd(e.targetTouches[0].clientX);

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd || images.length <= 1) return;
    const distance = touchStart - touchEnd;
    if (distance > minSwipeDistance) nextSlide();
    if (distance < -minSwipeDistance) prevSlide();
  };

  const nextSlide = () => {
    if (images.length <= 1) return;
    setCurrentSlide((prev) => (prev + 1) % images.length);
  };

  const prevSlide = () => {
    if (images.length <= 1) return;
    setCurrentSlide((prev) => (prev - 1 + images.length) % images.length);
  };

  const goToSlide = (index) => {
    setCurrentSlide(index);
  };

  if (images.length === 0) {
    return (
      <div className="w-full h-[300px] sm:h-[380px] flex flex-col items-center justify-center gap-[8px] bg-white text-[#9ca3af]">
        <HiOutlinePhoto size={36} />
        <span className="text-[13.5px]">Chưa có hình ảnh sản phẩm</span>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Main Image Stage (seamless on white card — no nested gray box) */}
      <div className="relative w-full bg-white overflow-hidden group">
        <div
          className="overflow-hidden"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <div
            className="flex transition-transform duration-300 ease-out"
            style={{ transform: `translateX(-${currentSlide * 100}%)` }}
          >
            {images.map((url, index) => (
              <div
                key={`${url}-${index}`}
                className="w-full flex-shrink-0 flex items-center justify-center py-[12px] px-[16px] sm:py-[20px] sm:px-[36px]"
              >
                <img
                  src={url}
                  alt={`Ảnh sản phẩm ${index + 1}`}
                  className="w-full h-[260px] sm:h-[360px] lg:h-[400px] object-contain select-none"
                  draggable={false}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Navigation Arrows */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Ảnh trước"
              className="pd-slider-arrow absolute left-[4px] top-1/2 -translate-y-1/2 hidden sm:inline-flex"
            >
              <HiChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Ảnh tiếp theo"
              className="pd-slider-arrow absolute right-[4px] top-1/2 -translate-y-1/2 hidden sm:inline-flex"
            >
              <HiChevronRight size={18} />
            </button>

            {/* Subtle Counter Pill */}
            <div className="absolute bottom-[8px] right-[4px] px-[10px] py-[3px] rounded-full bg-[#f3f4f6] text-[#4b5563] text-[12px] font-medium tabular-nums">
              {currentSlide + 1} / {images.length}
            </div>
          </>
        )}
      </div>

      {/* Thumbnail Strip */}
      {images.length > 1 && (
        <div className="mt-[12px] flex items-center justify-center gap-[8px] overflow-x-auto pb-[2px]">
          {images.map((url, index) => (
            <button
              type="button"
              key={`thumb-${index}`}
              onClick={() => goToSlide(index)}
              aria-label={`Xem ảnh ${index + 1}`}
              className={`pd-thumb-btn ${index === currentSlide ? 'is-active' : ''}`}
            >
              <img
                src={url}
                alt={`Thu nhỏ ${index + 1}`}
                className="w-full h-full object-contain"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default SliderProduct;
