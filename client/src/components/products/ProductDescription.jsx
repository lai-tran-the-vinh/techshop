import { useRef, useState, useEffect } from 'react';
import {
  IoChevronDown,
  IoChevronUp,
  IoDocumentTextOutline,
} from 'react-icons/io5';

function ProductDescription({ className = '', product = {}, loading = false }) {
  const descriptionRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [isOverflow, setIsOverflow] = useState(false);

  useEffect(() => {
    setExpanded(false);
    if (descriptionRef.current && product?.description) {
      setIsOverflow(descriptionRef.current.scrollHeight > 280);
    } else {
      setIsOverflow(false);
    }
  }, [product?.description]);

  return (
    <div className={className}>
      <h2 className="m-0! mb-[14px]! text-[18px] font-bold text-[#111827]">
        Mô tả sản phẩm
      </h2>

      {loading ? null : product?.description ? (
        <>
          <div className="relative">
            <div
              ref={descriptionRef}
              dangerouslySetInnerHTML={{ __html: product.description }}
              className={`pd-description-prose transition-all duration-300 ${
                expanded ? '' : 'overflow-hidden'
              }`}
              style={{
                maxHeight: expanded ? 'none' : '280px',
              }}
            />

            {isOverflow && !expanded && (
              <div className="absolute bottom-0 left-0 right-0 h-[84px] bg-gradient-to-t from-white via-white/90 to-transparent pointer-events-none" />
            )}
          </div>

          {isOverflow && (
            <div className="mt-[14px] flex justify-center">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="pd-btn-secondary"
              >
                <span>{expanded ? 'Thu gọn' : 'Xem thêm nội dung'}</span>
                {expanded ? (
                  <IoChevronUp size={15} />
                ) : (
                  <IoChevronDown size={15} />
                )}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-[10px] border border-gray-200/80 bg-[#fafafa] py-[24px] px-[16px] flex flex-col items-center justify-center gap-[6px] text-center">
          <IoDocumentTextOutline size={24} className="text-gray-400" />
          <p className="m-0 text-[14px] font-medium text-gray-600">
            Sản phẩm chưa có bài mô tả chi tiết
          </p>
        </div>
      )}
    </div>
  );
}

export default ProductDescription;
