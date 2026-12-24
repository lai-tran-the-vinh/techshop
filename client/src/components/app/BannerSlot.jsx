import { useEffect, useRef } from 'react';
import { Carousel } from 'antd';
import { useNavigate } from 'react-router-dom';
import { HiChevronLeft, HiChevronRight } from 'react-icons/hi2';
import { useBannersByPosition } from '@/hooks/useBanners';
import { callTrackBannerClick, callTrackBannerView } from '@/services/apis';

const trackedViewIds = new Set();

export const trackBannerViewOnce = (bannerId) => {
  if (!bannerId || trackedViewIds.has(bannerId)) return;
  trackedViewIds.add(bannerId);
  callTrackBannerView(bannerId).catch(() => {});
};

export const navigateFromBanner = (banner, navigate) => {
  if (!banner) return;
  if (banner._id) {
    callTrackBannerClick(banner._id).catch(() => {});
  }
  const rawLink = banner.linkTo?.trim();
  if (!rawLink) return;

  if (rawLink.startsWith('/')) {
    navigate(rawLink);
    return;
  }

  const targetUrl = /^https?:\/\//i.test(rawLink)
    ? rawLink
    : `https://${rawLink}`;
  window.open(targetUrl, '_blank', 'noopener,noreferrer');
};

const VARIANT_HEIGHT = {
  horizontal: 'h-[116px] sm:h-[168px] md:h-[210px] lg:h-[240px]',
  'category-hero': 'h-[126px] sm:h-[180px] md:h-[215px] lg:h-[248px]',
  'page-strip': 'h-[100px] sm:h-[136px] md:h-[165px]',
  compact: 'h-[88px] sm:h-[115px] md:h-[136px]',
  footer: 'h-[96px] sm:h-[136px] md:h-[168px]',
};

function BannerImageCard({
  banner,
  heightClass,
  extraClass = '',
}) {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => navigateFromBanner(banner, navigate)}
      title={banner.title || ''}
      className={`banner-slot-card group ${heightClass} ${extraClass}`}
    >
      <img
        src={banner.imageUrl}
        alt={banner.title || 'Banner quảng cáo'}
        loading="lazy"
        className="w-full h-full object-cover block transition-transform duration-300 ease-out group-hover:scale-[1.015]"
      />
    </button>
  );
}

function FeatureBannerCard({ banner }) {
  const navigate = useNavigate();
  const shouldShowOverlay =
    banner.showOverlay !== false &&
    Boolean(banner.title?.trim() || banner.description?.trim());

  return (
    <button
      type="button"
      onClick={() => navigateFromBanner(banner, navigate)}
      title={banner.title || ''}
      className="banner-feature-card group h-[230px] sm:h-[280px] lg:h-[320px]"
    >
      <img
        src={banner.imageUrl}
        alt={banner.title || 'Banner nổi bật'}
        loading="lazy"
        className="w-full h-full object-cover object-bottom block transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
      {shouldShowOverlay && (
        <>
          <div className="banner-feature-scrim" />
          <div className="absolute inset-x-0 top-0 p-[18px] sm:p-[22px] lg:p-[24px] z-[1]">
            {banner.title && (
              <h3 className="m-0! text-[17px]! sm:text-[20px]! lg:text-[22px]! font-semibold! leading-[1.3]! tracking-[-0.015em]! text-[#991b1b]! line-clamp-2 max-w-[92%]">
                {banner.title}
              </h3>
            )}
            {banner.description && (
              <p className="m-0! mt-[5px]! text-[13px]! sm:text-[14px]! leading-[1.45]! text-[#374151]! line-clamp-2 max-w-[85%]">
                {banner.description}
              </p>
            )}
            {banner.linkTo && (
              <span className="banner-feature-cta">Xem chi tiết</span>
            )}
          </div>
        </>
      )}
    </button>
  );
}

function BannerSlot({
  position,
  categoryId = null,
  variant = 'page-strip',
  maxItems,
  heading,
  className = '',
}) {
  const carouselRef = useRef(null);
  const { banners } = useBannersByPosition(position, categoryId);

  const visibleBanners = maxItems ? banners.slice(0, maxItems) : banners;

  useEffect(() => {
    visibleBanners.forEach((banner) => trackBannerViewOnce(banner._id));
  }, [visibleBanners]);

  if (visibleBanners.length === 0) {
    return null;
  }

  const resolvedHeading =
    visibleBanners.find((b) => b.sectionTitle?.trim())?.sectionTitle?.trim() ||
    heading ||
    '';

  const sectionHeadingEl = resolvedHeading ? (
    <h2 className="m-0! mb-[12px]! sm:mb-[14px]! text-[19px]! sm:text-[21px]! lg:text-[24px]! font-semibold! tracking-[-0.015em]! text-[#111827]! leading-snug!">
      {resolvedHeading}
    </h2>
  ) : null;

  // Multi-card editorial showcase (HOME_FEATURE — FPT Shop pattern)
  if (variant === 'feature') {
    const gridCols =
      visibleBanners.length === 1
        ? 'grid-cols-1'
        : visibleBanners.length === 2
          ? 'grid-cols-1 md:grid-cols-2'
          : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

    return (
      <section className={`w-full ${className}`}>
        {sectionHeadingEl}
        <div className={`grid ${gridCols} gap-[14px] sm:gap-[16px]`}>
          {visibleBanners.map((banner) => (
            <FeatureBannerCard
              key={banner._id || banner.imageUrl}
              banner={banner}
            />
          ))}
        </div>
      </section>
    );
  }

  // Vertical sidebar banner stack (CATEGORY_SIDEBAR, SIDEBAR_BANNER)
  if (variant === 'sidebar') {
    return (
      <div className={`flex flex-col gap-[10px] ${className}`}>
        {resolvedHeading && (
          <h3 className="m-0! text-[14px]! font-medium! text-[#111827]! leading-snug!">
            {resolvedHeading}
          </h3>
        )}
        {visibleBanners.map((banner) => (
          <BannerImageCard
            key={banner._id || banner.imageUrl}
            banner={banner}
            heightClass="h-[160px]"
            extraClass="is-sidebar"
          />
        ))}
      </div>
    );
  }

  // Horizontal / Page-strip / Compact / Footer single or carousel
  const heightClass = VARIANT_HEIGHT[variant] || VARIANT_HEIGHT['page-strip'];

  if (visibleBanners.length === 1) {
    return (
      <section className={`w-full ${className}`}>
        {sectionHeadingEl}
        <BannerImageCard
          banner={visibleBanners[0]}
          heightClass={heightClass}
        />
      </section>
    );
  }

  return (
    <section className={`w-full ${className}`}>
      {sectionHeadingEl}
      <div className="banner-slot-carousel group">
        <Carousel ref={carouselRef} autoplay autoplaySpeed={5000} infinite dots>
          {visibleBanners.map((banner) => (
            <div key={banner._id || banner.imageUrl}>
              <BannerImageCard
                banner={banner}
                heightClass={heightClass}
                extraClass="is-inside-carousel"
              />
            </div>
          ))}
        </Carousel>

        <button
          type="button"
          onClick={() => carouselRef.current?.prev()}
          aria-label="Banner trước"
          className="banner-carousel-arrow is-prev"
        >
          <HiChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => carouselRef.current?.next()}
          aria-label="Banner tiếp theo"
          className="banner-carousel-arrow is-next"
        >
          <HiChevronRight size={18} />
        </button>
      </div>
    </section>
  );
}

export default BannerSlot;
