import { Link } from 'react-router-dom';
import { Card, Image, Tooltip } from 'antd';
import { formatCurrency } from '@/helpers';

const getPlainDescription = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  const withoutTags = raw.replace(/<[^>]*>/g, ' ');
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(withoutTags, 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return withoutTags.replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
};

function CardProduct({ product = {}, className = '', loading = false }) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl h-full min-h-[260px] flex items-center justify-center p-12">
        <div className="w-[24px] h-[24px] rounded-full border-2 border-gray-200 border-t-[#cb1c22] animate-spin" />
      </div>
    );
  }

  const basePrice = Number(product?.variants?.[0]?.price) || 0;
  const discount = Number(product?.discount) || 0;
  const hasDiscount = basePrice > 0 && discount > 0;
  const savedAmount = hasDiscount ? Math.round((basePrice * discount) / 100) : 0;
  const finalPrice = Math.max(0, basePrice - savedAmount);
  const shortDescription = getPlainDescription(product?.description);

  return (
    <Link to={`/product/${product._id}`} className="block h-full no-underline!">
      <Card
        styles={{
          body: {
            padding: '10px 12px 14px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
          },
        }}
        cover={
          <div className="flex items-center justify-center pt-[12px] sm:pt-[16px] pb-[4px] px-[8px]">
            <Image
              preview={false}
              alt={product?.name || 'Product Image'}
              className="product-card-img object-contain! aspect-square! mx-auto! w-[82%]! sm:w-[74%]! lg:w-[66%]! border-none!"
              src={
                product?.variants?.[0]?.color?.[0]?.images?.[0] ||
                'https://cdn.tgdd.vn/Products/Images/42/329138/iphone-16-plus-hong-thumb-1-600x600.jpg'
              }
            />
          </div>
        }
        className={`product-card group ${className} rounded-xl! h-full! overflow-hidden! flex flex-col`}
      >
        {/* Cụm giá theo nhịp tinh tế kiểu FPT Shop */}
        <div className="flex flex-col items-start gap-[2px] sm:gap-[3px]">
          {hasDiscount && (
            <div className="flex items-center gap-[5px] sm:gap-[6px] flex-wrap">
              <span className="text-[11px] sm:text-[12px] text-[#9ca3af] line-through leading-tight font-inter">
                {formatCurrency(basePrice)}đ
              </span>
              <span className="text-[11px] sm:text-[12px] font-semibold text-[#cb1c22] leading-tight">
                -{discount}%
              </span>
            </div>
          )}

          <div className="text-[14.5px] sm:text-[16.5px] font-bold text-[#111827] leading-snug font-inter">
            {basePrice > 0 ? `${formatCurrency(finalPrice)}đ` : 'Liên hệ'}
          </div>

          {hasDiscount && (
            <div className="text-[10.5px] sm:text-[12px] font-medium text-[#059669] leading-tight font-inter">
              Giảm {formatCurrency(savedAmount)}đ
            </div>
          )}
        </div>

        {/* Tên sản phẩm */}
        <Tooltip title={product?.name}>
          <h3 className="product-card-title m-0! mt-[8px]! sm:mt-[10px]! text-[13px]! sm:text-[14.5px]! font-semibold! text-[#111827]! leading-[1.35]! line-clamp-2!">
            {product.name || 'Sản phẩm mới'}
          </h3>
        </Tooltip>

        {/* Mô tả ngắn thay thế phần đánh giá sao */}
        {shortDescription && (
          <p className="m-0! mt-[5px]! text-[11.5px]! sm:text-[12.5px]! text-[#6b7280]! leading-[1.45]! line-clamp-2!">
            {shortDescription}
          </p>
        )}
      </Card>
    </Link>
  );
}

export default CardProduct;
