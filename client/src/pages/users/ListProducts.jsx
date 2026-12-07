import { useAppContext } from '@contexts';
import { ListProducts } from '@components/products';
import { useEffect, useState } from 'react';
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

const getBrandKey = (brand) => {
  if (!brand || brand === 'Tất cả') return '';
  return typeof brand === 'object' ? brand._id || brand.name || '' : brand;
};

const extractFacets = (productList = []) => {
  const uniqueBrands = Object.values(
    productList.reduce((acc, product) => {
      if (product.brand && product.brand._id) {
        acc[product.brand._id] = product.brand;
      }
      return acc;
    }, {}),
  );
  const allRams = productList.flatMap(
    (product) =>
      product.variants?.map((v) => v.memory?.ram).filter(Boolean) || [],
  );
  const allStorages = productList.flatMap(
    (product) =>
      product.variants?.map((v) => v.memory?.storage).filter(Boolean) || [],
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

  const brandKey = getBrandKey(currentBrand);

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
    queryKey: queryKeys.categoryProducts(id, currentPage, brandKey),
    queryFn: async () => {
      const response = await callFetchProducts(
        currentPage,
        10,
        category.name,
        currentBrand,
      );
      return response?.data?.data?.result || [];
    },
    enabled: Boolean(category?.name),
    staleTime: STALE_TIME.PRODUCTS,
  });

  const initialFacets = extractFacets(products);
  const [rams, setRams] = useState(
    () => initialSaved?.rams ?? initialFacets.rams,
  );
  const [brands, setBrands] = useState(
    () => initialSaved?.brands ?? initialFacets.brands,
  );
  const [storages, setStorages] = useState(
    () => initialSaved?.storages ?? initialFacets.storages,
  );

  const loading =
    isCategoryPending || (Boolean(category?.name) && isProductsPending);
  const filteredProducts = products.filter((product) => {
    if (currentBrand && currentBrand !== 'Tất cả') {
      if (product.brand.name !== currentBrand.name) {
        return false;
      }
    }

    let matchPrice = true;
    const realPrice =
      product?.variants?.[0]?.price -
      product?.variants?.[0]?.price * (product?.discount / 100);
    if (filter.price && Array.isArray(filter.price)) {
      const [minPrice, maxPrice] = filter.price;
      matchPrice = realPrice >= minPrice && realPrice <= maxPrice;
    }
    if (filter.priceRange && Array.isArray(filter.priceRange)) {
      const [minPrice, maxPrice] = filter.priceRange;
      matchPrice = realPrice >= minPrice && realPrice <= maxPrice;
    }

    const matchesFilter = (product, key, value) => {
      const data =
        product.variants?.[0]?.memory?.[key] ?? product?.attributes?.[key];

      if (typeof data === 'boolean') {
        if (typeof value === 'boolean') {
          return data === value;
        }
        if (typeof value.label === 'boolean') {
          return data === value.label;
        }
        if (typeof value.label === 'string') {
          return data === (value.label.trim().toLowerCase() === 'true');
        }
      }

      return (
        data &&
        data
          ?.toString()
          .toLowerCase()
          .includes(value.label?.trim().toLowerCase())
      );
    };

    const keys = Object.keys(filter).filter(
      (key) => filter[key] && key !== 'price' && key !== 'priceRange',
    );

    const allOtherFiltersMatch = keys.every((key) => {
      return matchesFilter(product, key, filter[key]);
    });

    return matchPrice && allOtherFiltersMatch;
  });

  const sortedAndFilteredProducts = [...filteredProducts].sort((a, b) => {
    if (sort === 1) {
      const priceA =
        a.variants[0].price - a.variants[0].price * (a.discount / 100);
      const priceB =
        b.variants[0].price - b.variants[0].price * (b.discount / 100);
      return priceA - priceB;
    } else if (sort === 2) {
      const priceA =
        a.variants[0].price - a.variants[0].price * (a.discount / 100);
      const priceB =
        b.variants[0].price - b.variants[0].price * (b.discount / 100);
      return priceB - priceA;
    }
    return 0;
  });

  useEffect(() => {
    if (products.length > 0 && brands.length === 0) {
      const facets = extractFacets(products);
      setBrands(facets.brands);
      setRams(facets.rams);
      setStorages(facets.storages);
    }
  }, [products, brands.length]);

  useEffect(() => {
    savePageState(location.key, {
      sort,
      filter,
      currentPage,
      currentBrand,
      productType,
      brands,
      rams,
      storages,
    });
  }, [
    location.key,
    sort,
    filter,
    currentPage,
    currentBrand,
    productType,
    brands,
    rams,
    storages,
  ]);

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
    document.title = category?.name ? category.name : 'Danh mục sản phẩm';
  }, [category?.name]);
  if (loading) {
    return (
      <div className="w-full h-[calc(100vh-60px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }
  return (
    <div className="w-full mt-10">
      <ListProducts
        rams={rams}
        sort={sort}
        brands={brands}
        filter={filter}
        setSort={setSort}
        // loading={loading}
        products={products}
        storages={storages}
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
      />
    </div>
  );
}

function ProductsList() {
  const { id } = useParams();
  return <ProductsListContent key={id} id={id} />;
}

export default ProductsList;
