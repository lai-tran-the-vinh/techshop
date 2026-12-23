import { useAppContext } from '@contexts';
import { ListProducts } from '@components/products';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigationType, useParams } from 'react-router-dom';
import Categories from '@services/categories';
import { callFetchProducts } from '@services/apis';
import { Spin } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import { getPageState, savePageState } from '@/utils/pageState';

const DEFAULT_FILTER = {
  price: null,
  color: null,
  ram: null,
  storage: null,
  priceRange: null,
};

const getEffectivePrice = (product) => {
  const basePrice = Number(product?.variants?.[0]?.price) || 0;
  const discount = Number(product?.discount) || 0;
  return Math.max(0, basePrice - (basePrice * discount) / 100);
};

const isSameBrand = (a, b) => {
  if (!a || !b) return false;
  if (typeof a === 'object' && typeof b === 'object') {
    if (a._id && b._id) return a._id === b._id;
    return (a.name || '').toLowerCase() === (b.name || '').toLowerCase();
  }
  const nameA = typeof a === 'object' ? a.name : a;
  const nameB = typeof b === 'object' ? b.name : b;
  return (nameA || '').toLowerCase() === (nameB || '').toLowerCase();
};

const extractFacets = (productList = []) => {
  const uniqueBrands = Object.values(
    productList.reduce((acc, product) => {
      if (product?.brand?._id) {
        acc[product.brand._id] = product.brand;
      }
      return acc;
    }, {}),
  );
  const allRams = productList.flatMap(
    (product) =>
      product?.variants?.map((v) => v?.memory?.ram).filter(Boolean) || [],
  );
  const allStorages = productList.flatMap(
    (product) =>
      product?.variants?.map((v) => v?.memory?.storage).filter(Boolean) || [],
  );
  return {
    brands: uniqueBrands,
    rams: [...new Set(allRams)],
    storages: [...new Set(allStorages)],
  };
};

function ProductsListContent({ id }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { message } = useAppContext();

  const initialSaved =
    navigationType === 'POP' ? getPageState(location.key) : null;

  const [sort, setSort] = useState(() => initialSaved?.sort ?? null);
  const [filter, setFilter] = useState(
    () => initialSaved?.filter ?? DEFAULT_FILTER,
  );
  const [currentPage, setCurrentPage] = useState(
    () => initialSaved?.currentPage ?? 1,
  );
  const [currentBrand, setCurrentBrand] = useState(
    () => initialSaved?.currentBrand ?? '',
  );
  const [productType, setProductType] = useState(
    () => initialSaved?.productType ?? 'phone',
  );

  const { data: allCategories = [] } = useQuery({
    queryKey: queryKeys.homeCategories,
    queryFn: async () => (await Categories.getAll()) || [],
    staleTime: STALE_TIME.CATALOG,
  });

  const {
    data: category = null,
    isPending: isCategoryPending,
    isError: isCategoryError,
  } = useQuery({
    queryKey: queryKeys.category(id),
    queryFn: async () => {
      const categoriesService = new Categories();
      const response = await categoriesService.findOne(id);
      return response?.data?.data || null;
    },
    staleTime: STALE_TIME.CATALOG,
  });

  const {
    data: products = [],
    isPending: isProductsPending,
    isError: isProductsError,
  } = useQuery({
    queryKey: queryKeys.categoryProducts(id, 1, ''),
    queryFn: async () => {
      const response = await callFetchProducts(1, 100, category.name, '');
      return response?.data?.data?.result || [];
    },
    enabled: Boolean(category?.name),
    staleTime: STALE_TIME.PRODUCTS,
  });

  const facets = useMemo(() => extractFacets(products), [products]);

  const loading =
    isCategoryPending || (Boolean(category?.name) && isProductsPending);

  const sortedAndFilteredProducts = useMemo(() => {
    const filtered = products.filter((product) => {
      if (currentBrand && currentBrand !== 'Tất cả') {
        if (!isSameBrand(product?.brand, currentBrand)) {
          return false;
        }
      }

      const realPrice = getEffectivePrice(product);
      let matchPrice = true;

      if (Array.isArray(filter.price)) {
        const [minPrice, maxPrice] = filter.price;
        matchPrice = realPrice >= minPrice && realPrice <= maxPrice;
      } else if (Array.isArray(filter.priceRange)) {
        const [minPrice, maxPrice] = filter.priceRange;
        matchPrice = realPrice >= minPrice && realPrice <= maxPrice;
      }

      if (!matchPrice) return false;

      const matchesFilter = (key, value) => {
        const targetLabel = value?.label;
        if (targetLabel === undefined || targetLabel === null) return true;

        if (key === 'ram' || key === 'storage') {
          const normalizedTarget = String(targetLabel).trim().toLowerCase();
          return Boolean(
            product?.variants?.some((variant) => {
              const memVal = variant?.memory?.[key];
              return (
                memVal !== undefined &&
                memVal !== null &&
                String(memVal).trim().toLowerCase() === normalizedTarget
              );
            }),
          );
        }

        const data = product?.attributes?.[key];

        if (typeof data === 'boolean') {
          if (typeof targetLabel === 'boolean') return data === targetLabel;
          if (typeof targetLabel === 'string') {
            return data === (targetLabel.trim().toLowerCase() === 'true');
          }
        }

        if (data === undefined || data === null) return false;

        return String(data)
          .trim()
          .toLowerCase()
          .includes(String(targetLabel).trim().toLowerCase());
      };

      const activeKeys = Object.keys(filter).filter(
        (key) => filter[key] && key !== 'price' && key !== 'priceRange',
      );

      return activeKeys.every((key) => matchesFilter(key, filter[key]));
    });

    if (sort === 1) {
      return [...filtered].sort(
        (a, b) => getEffectivePrice(a) - getEffectivePrice(b),
      );
    }
    if (sort === 2) {
      return [...filtered].sort(
        (a, b) => getEffectivePrice(b) - getEffectivePrice(a),
      );
    }
    return filtered;
  }, [products, currentBrand, filter, sort]);

  useEffect(() => {
    savePageState(location.key, {
      sort,
      filter,
      currentPage,
      currentBrand,
      productType,
    });
  }, [location.key, sort, filter, currentPage, currentBrand, productType]);

  useEffect(() => {
    if (isCategoryError) {
      message.error('Không thể lấy thể loại');
    }
  }, [isCategoryError]);

  useEffect(() => {
    if (isProductsError) {
      message.error('Không thể lấy danh sách sản phẩm');
    }
  }, [isProductsError]);

  useEffect(() => {
    document.title = category?.name ? `${category.name} | TechShop` : 'Danh mục sản phẩm';
  }, [category?.name]);

  if (loading) {
    return (
      <div className="w-full min-h-[calc(100vh-80px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="w-full">
      <ListProducts
        rams={facets.rams}
        sort={sort}
        brands={facets.brands}
        filter={filter}
        setSort={setSort}
        products={products}
        storages={facets.storages}
        setFilter={setFilter}
        title={category?.name}
        currentPage={currentPage}
        currentBrand={currentBrand}
        setCurrentPage={setCurrentPage}
        setCurrentBrand={setCurrentBrand}
        filteredProducts={sortedAndFilteredProducts}
        productType={productType}
        setProductType={setProductType}
        categoryConfig={category}
        allCategories={allCategories}
        currentCategoryId={id}
      />
    </div>
  );
}

function ProductsList() {
  const { id } = useParams();
  return <ProductsListContent key={id} id={id} />;
}

export default ProductsList;
