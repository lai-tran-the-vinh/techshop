import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { callFetchBanners } from '@/services/apis';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const isBannerCurrentlyActive = (banner, now) => {
  if (!banner || !banner.isActive || banner.isDeleted || !banner.imageUrl) {
    return false;
  }

  if (banner.startDate) {
    const start = new Date(banner.startDate);
    if (!Number.isNaN(start.getTime())) {
      start.setHours(0, 0, 0, 0);
      if (now < start) return false;
    }
  }

  if (banner.endDate) {
    const end = new Date(banner.endDate);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      if (now > end) return false;
    }
  }

  return true;
};

export function useAllActiveBanners() {
  const query = useQuery({
    queryKey: queryKeys.homeBanners,
    queryFn: async () => {
      const response = await callFetchBanners();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.CATALOG,
  });

  const activeBanners = useMemo(() => {
    const raw = Array.isArray(query.data) ? query.data : [];
    const now = new Date();
    return raw
      .filter((banner) => isBannerCurrentlyActive(banner, now))
      .sort((a, b) => {
        const diff = (Number(b.priority) || 0) - (Number(a.priority) || 0);
        if (diff !== 0) return diff;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
  }, [query.data]);

  return {
    ...query,
    banners: activeBanners,
  };
}

const getBannerCategoryId = (banner) => {
  if (!banner?.category) return null;
  if (typeof banner.category === 'object') {
    return banner.category._id ? String(banner.category._id) : null;
  }
  return String(banner.category);
};

export function useBannersByPosition(position, categoryId = null) {
  const { banners, isPending, isError } = useAllActiveBanners();

  const positionBanners = useMemo(() => {
    const normalizedCategoryId = categoryId ? String(categoryId) : null;
    return banners.filter((banner) => {
      if (banner.position !== position) return false;
      if (!normalizedCategoryId) return true;
      const targetCatId = getBannerCategoryId(banner);
      return !targetCatId || targetCatId === normalizedCategoryId;
    });
  }, [banners, position, categoryId]);

  return {
    banners: positionBanners,
    isPending,
    isError,
  };
}
