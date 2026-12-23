import React, { useState, useEffect, useRef } from 'react';
import { Pagination, Spin } from 'antd';
import {
  IoChatbubbleEllipsesOutline,
  IoChatbubbleOutline,
  IoStar,
} from 'react-icons/io5';
import dayjs from 'dayjs';
import {
  callCreateReview,
  callFetchReviewByProduct,
  callReplyReview,
} from '@/services/apis';
import { useAppContext } from '@/contexts';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import { UserAvatar } from '@/components/app';

const RATING_LABELS = {
  1: 'Rất tệ',
  2: 'Chưa hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Rất hài lòng',
};

const formatReviewTime = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const diffInMinutes = Math.floor((Date.now() - date.getTime()) / 60000);

  if (diffInMinutes < 1) return 'Vừa xong';
  if (diffInMinutes < 60) return `${diffInMinutes} phút trước`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} giờ trước`;
  const days = Math.floor(diffInMinutes / 1440);
  if (days <= 30) return `${days} ngày trước`;
  return dayjs(date).format('DD/MM/YYYY');
};

const StarRow = ({ value = 0, size = 14 }) => {
  const rounded = Math.round(Number(value) || 0);
  return (
    <span className="inline-flex items-center gap-[2px]">
      {[1, 2, 3, 4, 5].map((star) => (
        <IoStar
          key={star}
          size={size}
          className={star <= rounded ? 'text-[#f59e0b]' : 'text-gray-200'}
        />
      ))}
    </span>
  );
};

function Comments({
  className = '',
  product,
  loading: initialLoading,
  stats = {},
}) {
  const [comment, setComment] = useState('');
  const commentInputRef = useRef(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [replyInputs, setReplyInputs] = useState({});
  const [replyLoading, setReplyLoading] = useState({});
  const [showReplyInput, setShowReplyInput] = useState({});
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const { user, message } = useAppContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!product?._id) return;
    setPage(1);
  }, [product?._id]);

  const {
    data: reviewsData,
    isPending: isReviewsPending,
    isError: isReviewsError,
  } = useQuery({
    queryKey: queryKeys.productReviews(product?._id, page, pageSize),
    queryFn: async () => {
      const response = await callFetchReviewByProduct(
        product._id,
        page,
        pageSize,
      );
      const { comments = [], meta } = response.data.data.data;
      return { comments, total: meta.totalItems };
    },
    enabled: Boolean(product?._id),
    staleTime: STALE_TIME.REVIEWS,
  });

  useEffect(() => {
    if (isReviewsError) {
      message.error('Không thể tải bình luận');
    }
  }, [isReviewsError]);

  const reviews = reviewsData?.comments || [];
  const total = reviewsData?.total || 0;
  const loading = initialLoading || (Boolean(product?._id) && isReviewsPending);

  const handleSubmitComment = async () => {
    if (!comment.trim()) {
      message.warning('Vui lòng nhập nội dung bình luận');
      return;
    }
    if (!user) {
      message.warning('Vui lòng đăng nhập để đánh giá');
      navigate('/login');
      return;
    }

    setSubmitting(true);
    try {
      const reviewData = {
        productId: product._id,
        userId: user._id,
        userName: user.name,
        content: comment.trim(),
        rating,
      };

      await callCreateReview(reviewData);
      setComment('');
      setRating(5);
      setPage(1);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.productReviewsPrefix(product._id),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.productStats(product._id),
        }),
      ]);
      message.success('Đã gửi đánh giá của bạn');
    } catch (error) {
      message.error('Không thể thêm bình luận');
      console.error('Error creating review:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (commentId) => {
    if (!user) {
      message.warning('Vui lòng đăng nhập để trả lời bình luận');
      navigate('/login');
      return;
    }

    const replyContent = replyInputs[commentId];
    if (!replyContent?.trim()) {
      message.warning('Vui lòng nhập nội dung trả lời');
      return;
    }

    setReplyLoading((prev) => ({ ...prev, [commentId]: true }));
    try {
      const replyData = {
        userId: user._id,
        userName: user.name,
        content: replyContent.trim(),
      };

      await callReplyReview(commentId, replyData);
      setReplyInputs((prev) => ({ ...prev, [commentId]: '' }));
      setShowReplyInput((prev) => ({ ...prev, [commentId]: false }));

      await queryClient.invalidateQueries({
        queryKey: queryKeys.productReviewsPrefix(product._id),
      });
    } catch (error) {
      message.error('Không thể thêm trả lời');
      console.error('Error adding reply:', error);
    } finally {
      setReplyLoading((prev) => ({ ...prev, [commentId]: false }));
    }
  };

  const toggleReplyInput = (commentId) => {
    if (!user) {
      message.warning('Vui lòng đăng nhập để trả lời bình luận');
      navigate('/login');
      return;
    }
    setShowReplyInput((prev) => ({ ...prev, [commentId]: !prev[commentId] }));
  };

  const ratingCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  if (stats?.ratings && Array.isArray(stats.ratings)) {
    stats.ratings.forEach((r) => {
      const rounded = Math.round(r);
      if (rounded >= 1 && rounded <= 5) {
        ratingCounts[rounded] += 1;
      }
    });
  }

  const totalComments = stats?.totalComments || 0;
  const averageRating = stats?.averageRating ? Number(stats.averageRating) : 0;
  const activeRating = hoverRating || rating;

  return (
    <div className={className}>
      <div className="pd-card p-[18px] sm:p-[24px]">
        {/* Section Title */}
        <div className="mb-[18px]">
          <h2 className="pd-section-title">Đánh giá & Bình luận</h2>
        </div>

        {/* Rating Summary (flat, no nested gray box) */}
        <div className="pb-[22px] border-b border-[#f1f5f9] grid grid-cols-1 md:grid-cols-12 gap-[20px] items-center">
          {/* Score Overview */}
          <div className="md:col-span-4 md:border-r md:border-[#f1f5f9] md:pr-[24px] flex flex-col items-center text-center gap-[6px]">
            <div className="flex items-baseline gap-[4px]">
              <span className="text-[38px] font-semibold text-[#111827] tracking-[-0.02em] tabular-nums leading-none">
                {averageRating.toFixed(1)}
              </span>
              <span className="text-[15px] text-[#9ca3af] font-normal">/ 5</span>
            </div>

            <StarRow value={averageRating} size={17} />

            <span className="text-[13px] text-[#6b7280] mt-[2px]">
              {totalComments} lượt đánh giá
            </span>
          </div>

          {/* Star Breakdown Bars */}
          <div className="md:col-span-8 md:pl-[12px] flex flex-col gap-[8px] max-w-[460px]">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = ratingCounts[star] || 0;
              const percent =
                totalComments > 0 ? Math.round((count / totalComments) * 100) : 0;

              return (
                <div
                  key={star}
                  className="flex items-center gap-[10px] text-[13px]"
                >
                  <div className="w-[32px] flex items-center justify-end gap-[4px] shrink-0 text-[#4b5563] tabular-nums">
                    <span>{star}</span>
                    <IoStar size={12.5} className="text-[#f59e0b]" />
                  </div>

                  <div className="flex-1 h-[6px] rounded-full bg-[#f3f4f6] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#f59e0b] transition-all duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <span className="w-[26px] text-right text-[12.5px] text-[#6b7280] tabular-nums shrink-0">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Review Composer (clean standalone form) */}
        <div className="py-[20px] border-b border-[#f1f5f9] flex items-start gap-[12px]">
          <UserAvatar
            name={user?.name || 'Khách'}
            src={user?.avatar}
            size={36}
            className="hidden! sm:inline-flex! mt-[2px]"
          />

          <div className="flex-1 flex flex-col gap-[10px]">
            <div className="flex flex-wrap items-center justify-between gap-[8px]">
              <div className="flex items-center gap-[8px]">
                <span className="text-[13.5px] text-[#4b5563]">
                  Đánh giá của bạn:
                </span>
                <div
                  className="inline-flex items-center gap-[2px]"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onClick={() => setRating(star)}
                      aria-label={`Đánh giá ${star} sao`}
                      className="pd-star-btn"
                    >
                      <IoStar
                        size={19}
                        className={
                          star <= activeRating
                            ? 'text-[#f59e0b]'
                            : 'text-[#e5e7eb]'
                        }
                      />
                    </button>
                  ))}
                </div>
                <span className="text-[13px] text-[#6b7280]">
                  {RATING_LABELS[activeRating]}
                </span>
              </div>
            </div>

            <textarea
              ref={commentInputRef}
              value={comment}
              maxLength={1000}
              disabled={submitting}
              rows={3}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Viết nhận xét về sản phẩm này..."
              className="w-full rounded-[8px] border border-[#e5e7eb] bg-white px-[14px] py-[11px] text-[14px] text-[#111827] placeholder:text-[#9ca3af] outline-none focus:border-[#9ca3af] transition-colors resize-none! leading-relaxed block"
            />

            <div className="flex items-center justify-between gap-[10px]">
              <span className="text-[12px] text-[#9ca3af] tabular-nums">
                {comment.length}/1000
              </span>

              <div className="flex items-center gap-[8px]">
                {comment.trim() && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setComment('')}
                    className="pd-btn-cancel"
                  >
                    Hủy
                  </button>
                )}
                <button
                  type="button"
                  disabled={!comment.trim() || submitting}
                  onClick={handleSubmitComment}
                  className="pd-btn-primary h-[40px]! px-[20px]! text-[14px]!"
                >
                  {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Review List */}
        <div>
          {loading && reviews.length === 0 ? (
            <div className="py-[36px] flex justify-center items-center">
              <Spin />
            </div>
          ) : reviews.length === 0 ? (
            <div className="py-[28px] text-center text-[13.5px] text-[#9ca3af]">
              Chưa có đánh giá nào cho sản phẩm này
            </div>
          ) : (
            <div className="divide-y divide-[#f1f5f9]">
              {reviews.map((review) => {
                const reviewerName = review.userId?.name || 'Người dùng';
                return (
                  <div
                    key={review._id}
                    className="py-[18px] flex items-start gap-[12px]"
                  >
                    {/* Avatar */}
                    <UserAvatar
                      name={reviewerName}
                      src={review.userId?.avatar}
                      size={36}
                      className="mt-[2px]"
                    />

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[2px]">
                        <span className="text-[14px] font-medium text-[#111827] leading-snug">
                          {reviewerName}
                        </span>
                        <span className="text-[12.5px] text-[#9ca3af] tabular-nums">
                          {formatReviewTime(review.createdAt)}
                        </span>
                      </div>

                      <div className="mt-[4px] flex items-center gap-[6px]">
                        <StarRow value={review.rating} size={13.5} />
                        {RATING_LABELS[Math.round(review.rating)] && (
                          <span className="text-[12.5px] text-[#6b7280]">
                            {RATING_LABELS[Math.round(review.rating)]}
                          </span>
                        )}
                      </div>

                      <p className="m-0! mt-[8px]! text-[14px] text-[#374151] leading-[1.65] whitespace-pre-line break-words">
                        {review.content}
                      </p>

                      <div className="mt-[8px]">
                        <button
                          type="button"
                          onClick={() => toggleReplyInput(review._id)}
                          className="pd-reply-trigger"
                        >
                          <IoChatbubbleOutline size={14} />
                          <span>Trả lời</span>
                        </button>
                      </div>

                      {/* Replies Thread (clean left border, no nested card box) */}
                      {review.replies && review.replies.length > 0 && (
                        <div className="mt-[12px] pl-[14px] border-l-2 border-[#f1f5f9] flex flex-col gap-[12px]">
                          {review.replies.map((reply, index) => (
                            <div
                              key={reply._id || index}
                              className="flex items-start gap-[10px]"
                            >
                              <UserAvatar
                                name={reply.userName}
                                size={28}
                                className="mt-[1px]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[2px]">
                                  <span className="text-[13.5px] font-medium text-[#111827]">
                                    {reply.userName}
                                  </span>
                                  <span className="text-[12px] text-[#9ca3af] tabular-nums">
                                    {formatReviewTime(reply.createdAt)}
                                  </span>
                                </div>
                                <p className="m-0! mt-[3px]! text-[13.5px] text-[#374151] leading-relaxed whitespace-pre-line break-words">
                                  {reply.content}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Inline Reply Composer */}
                      {showReplyInput[review._id] && (
                        <div className="mt-[12px] flex flex-col gap-[8px]">
                          <textarea
                            rows={2}
                            placeholder={`Trả lời ${reviewerName}...`}
                            value={replyInputs[review._id] || ''}
                            onChange={(e) =>
                              setReplyInputs((prev) => ({
                                ...prev,
                                [review._id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleReply(review._id);
                              }
                            }}
                            className="w-full rounded-[8px] border border-[#e5e7eb] bg-white px-[12px] py-[9px] text-[13.5px] text-[#111827] placeholder:text-[#9ca3af] outline-none focus:border-[#9ca3af] transition-colors resize-none! block"
                          />
                          <div className="flex items-center justify-end gap-[8px]">
                            <button
                              type="button"
                              onClick={() => toggleReplyInput(review._id)}
                              className="pd-btn-cancel h-[36px]! px-[16px]! text-[13.5px]!"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={
                                !replyInputs[review._id]?.trim() ||
                                replyLoading[review._id]
                              }
                              onClick={() => handleReply(review._id)}
                              className="pd-btn-primary h-[36px]! px-[18px]! text-[13.5px]!"
                            >
                              {replyLoading[review._id] ? 'Đang gửi...' : 'Gửi'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pagination */}
        {!loading && total > pageSize && (
          <div className="mt-[16px] pt-[14px] border-t border-[#f1f5f9] flex justify-center">
            <Pagination
              current={page}
              pageSize={pageSize}
              total={total}
              onChange={(nextPage) => setPage(nextPage)}
              showSizeChanger={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default Comments;
