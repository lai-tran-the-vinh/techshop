import { useState, useEffect, useMemo } from 'react';
import {
  useQuery,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import { Actions, Subjects } from '@/constants/permissions';
import Products from '@services/products';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import {
  Select,
  Button,
  Modal,
  Input,
  Empty,
  Spin,
  Table,
  Tooltip,
} from 'antd';
import { hasPermission } from '@helpers';
import {
  HiOutlineMagnifyingGlass,
  HiOutlinePlus,
  HiOutlineEye,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineArrowPath,
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlineCube,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineTag,
  HiOutlinePhoto,
  HiOutlineXMark,
} from 'react-icons/hi2';
import {
  callDeleteProduct,
  callFetchBrands,
  callFetchCategories,
} from '@/services/apis';
import { useAppContext } from '@/contexts';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ExpandedRowRender } from '@/components/admin/product/ExpandRowRender';
import ProductDetailDrawer from '@/components/admin/product/ProductDetailDrawer';

const { Option } = Select;

function ListProduct() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [deleteTargetIds, setDeleteTargetIds] = useState([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [viewingProduct, setViewingProduct] = useState(null);
  const { message, notification, permissions } = useAppContext();
  const navigate = useNavigate();
  const _page = Number(searchParams.get('_page') || 1);
  const _limit = Number(searchParams.get('_limit') || 10);

  const canUpdateProduct = hasPermission(
    permissions,
    Subjects.Product,
    Actions.Update,
  );
  const canDeleteProduct = hasPermission(
    permissions,
    Subjects.Product,
    Actions.Delete,
  );
  const canCreateProduct = hasPermission(
    permissions,
    Subjects.Product,
    Actions.Create,
  );

  const [filters, setFilters] = useState({
    category: null,
    brand: null,
  });

  useEffect(() => {
    document.title = 'Danh sách sản phẩm';
  }, []);

  const {
    data: productsPayload,
    isLoading: productsLoading,
    isFetching: productsFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.products({ page: _page, limit: _limit }),
    queryFn: () => Products.getAll(_page, _limit),
    staleTime: STALE_TIME.ADMIN,
    placeholderData: keepPreviousData,
  });

  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.admin.categories,
    queryFn: async () => {
      const response = await callFetchCategories();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: brands = [] } = useQuery({
    queryKey: queryKeys.admin.brands,
    queryFn: async () => {
      const response = await callFetchBrands();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const products = productsPayload?.result || [];
  const total = productsPayload?.meta?.total || 0;
  const loading = productsLoading && !productsPayload;

  const openDeleteConfirm = (ids) => {
    setDeleteTargetIds(ids);
    setOpen(true);
  };

  const handleDeleteProducts = async () => {
    if (deleteTargetIds.length === 0) return;
    setConfirmLoading(true);
    try {
      await Promise.all(deleteTargetIds.map((id) => callDeleteProduct(id)));
      setSelectedRowKeys((prev) =>
        prev.filter((id) => !deleteTargetIds.includes(id)),
      );
      setDeleteTargetIds([]);
      setOpen(false);
      message.success('Xóa sản phẩm thành công');
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.productsPrefix });
      queryClient.invalidateQueries({ queryKey: ['admin', 'product'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.homeProducts });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      queryClient.invalidateQueries({ queryKey: ['category-products'] });
      queryClient.invalidateQueries({ queryKey: ['search'] });
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.dashboardPrefix,
      });
    } catch (error) {
      console.error('Xóa sản phẩm thất bại', error);
      notification.error({
        message: 'Xóa sản phẩm thất bại',
        description: error?.message || 'Vui lòng thử lại.',
      });
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleClearFilters = () => {
    setFilters({ category: null, brand: null });
    setSearchText('');
  };

  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        const matchesSearch = (product.name || '')
          .toLowerCase()
          .includes(searchText.trim().toLowerCase());
        const matchesCategory =
          !filters.category || product.category?.name === filters.category;
        const matchesBrand =
          !filters.brand || product.brand?.name === filters.brand;
        return matchesSearch && matchesCategory && matchesBrand;
      }),
    [products, searchText, filters],
  );

  const stats = useMemo(
    () => ({
      total: total || products.length,
      active: products.filter((p) => p.isActive === true).length,
      inactive: products.filter((p) => p.isActive === false).length,
      discounted: products.filter((p) => Number(p.discount) > 0).length,
    }),
    [products, total],
  );

  const hasActiveFilters = Boolean(
    filters.category || filters.brand || searchText,
  );

  const columns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'name',
      key: 'name',
      width: 300,
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      render: (text, record) => {
        const thumb =
          record.variants?.[0]?.color?.[0]?.images?.[0] ||
          record.galleryImages?.[0];
        return (
          <div className="flex items-center gap-12 min-w-0">
            <div className="adm-thumb">
              {thumb ? (
                <img src={thumb} alt={text} />
              ) : (
                <HiOutlinePhoto size={17} className="text-[#cbd5e1]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-medium text-[#111827] truncate">
                {text}
              </div>
              <div className="text-[12px] text-[#64748b] mt-2">
                {record.variants?.length || 0} phiên bản
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Danh mục',
      dataIndex: ['category', 'name'],
      key: 'category',
      width: 150,
      render: (text) => (
        <span className="text-[13px] text-[#334155]">{text || '—'}</span>
      ),
    },
    {
      title: 'Thương hiệu',
      dataIndex: ['brand', 'name'],
      key: 'brand',
      width: 140,
      render: (text) => (
        <span className="text-[13px] text-[#334155] font-medium">
          {text || '—'}
        </span>
      ),
    },
    {
      title: 'Giảm giá',
      dataIndex: 'discount',
      key: 'discount',
      width: 110,
      align: 'center',
      sorter: (a, b) => (a.discount || 0) - (b.discount || 0),
      render: (discount) =>
        Number(discount) > 0 ? (
          <span className="adm-pill rose">-{discount}%</span>
        ) : (
          <span className="text-[#94a3b8] text-[13px]">—</span>
        ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 140,
      render: (isActive) => (
        <span className={`adm-pill ${isActive ? 'emerald' : 'slate'}`}>
          <span className="adm-pill-dot" />
          {isActive ? 'Đang bán' : 'Ngừng bán'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 155,
      align: 'center',
      render: (_, record) => (
        <div className="inline-flex items-center gap-6">
          <Tooltip title="Xem chi tiết">
            <Button
              className="adm-btn-icon"
              icon={<HiOutlineEye size={16} />}
              onClick={() => setViewingProduct(record)}
            />
          </Tooltip>
          <Tooltip title="Chỉnh sửa">
            <Button
              className="adm-btn-row"
              disabled={!canUpdateProduct}
              icon={<HiOutlinePencilSquare size={14} />}
              onClick={() => navigate(`/admin/product/edit/${record._id}`)}
            >
              Sửa
            </Button>
          </Tooltip>
          <Tooltip title="Xóa">
            <Button
              className="adm-btn-icon is-danger"
              disabled={!canDeleteProduct}
              icon={<HiOutlineTrash size={16} />}
              onClick={() => openDeleteConfirm([record._id])}
            />
          </Tooltip>
        </div>
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (selectedKeys) => setSelectedRowKeys(selectedKeys),
  };

  if (loading) {
    return (
      <div className="w-full h-[calc(100vh-120px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <Modal
        className="adm-modal"
        title="Xác nhận xóa sản phẩm"
        open={open}
        onOk={handleDeleteProducts}
        okText="Xóa"
        cancelText="Hủy"
        confirmLoading={confirmLoading}
        onCancel={() => setOpen(false)}
        okButtonProps={{ className: 'adm-btn-danger' }}
        cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
        centered
      >
        <p className="text-[13.5px] text-[#475569] m-0">
          Bạn có chắc chắn muốn xóa{' '}
          <strong className="text-[#111827]">{deleteTargetIds.length}</strong>{' '}
          sản phẩm đã chọn? Thao tác này không thể hoàn tác.
        </p>
      </Modal>

      {/* Header */}
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Sản phẩm</h1>
          <p className="adm-subtitle">
            Quản lý danh mục mặt hàng, phiên bản và giá bán
          </p>
        </div>

        <div className="adm-header-actions">
          <Button
            className="adm-btn-default"
            icon={
              <HiOutlineArrowPath
                size={16}
                className={productsFetching ? 'animate-spin' : ''}
              />
            }
            onClick={() => refetch()}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary"
            disabled={!canCreateProduct}
            icon={<HiOutlinePlus size={17} />}
            onClick={() => navigate('/admin/product/add')}
          >
            Thêm sản phẩm
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="adm-kpi-grid">
        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng sản phẩm</span>
            <span className="adm-kpi-icon slate">
              <HiOutlineCube size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.total}</div>
          <span className="adm-kpi-caption">Toàn bộ danh mục</span>
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Đang bán</span>
            <span className="adm-kpi-icon emerald">
              <HiOutlineCheckCircle size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.active}</div>
          <span className="adm-kpi-caption">Hiển thị trên trang</span>
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Ngừng bán</span>
            <span className="adm-kpi-icon slate">
              <HiOutlineXCircle size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.inactive}</div>
          <span className="adm-kpi-caption">Đang ẩn khỏi cửa hàng</span>
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Đang giảm giá</span>
            <span className="adm-kpi-icon rose">
              <HiOutlineTag size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.discounted}</div>
          <span className="adm-kpi-caption">Có áp dụng chiết khấu</span>
        </div>
      </div>

      {/* Main Panel */}
      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm tên sản phẩm..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />

            <Select
              placeholder="Tất cả danh mục"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="adm-select"
              allowClear
              value={filters.category}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, category: value }))
              }
            >
              {categories?.map((category) => (
                <Option key={category._id} value={category.name}>
                  {category.name}
                </Option>
              ))}
            </Select>

            <Select
              placeholder="Tất cả thương hiệu"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="adm-select"
              allowClear
              value={filters.brand}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, brand: value }))
              }
            >
              {brands?.map((brand) => (
                <Option key={brand._id} value={brand.name}>
                  {brand.name}
                </Option>
              ))}
            </Select>
          </div>

          <div className="adm-toolbar-right">
            {hasActiveFilters && (
              <Button
                type="text"
                className="adm-btn-clear"
                icon={<HiOutlineXMark size={15} />}
                onClick={handleClearFilters}
              >
                Xóa lọc
              </Button>
            )}
            <span className="adm-result-count">
              Hiển thị <strong>{filteredProducts.length}</strong> / {total} sản
              phẩm
            </span>
          </div>
        </div>

        {selectedRowKeys.length > 0 && (
          <div className="adm-bulk-bar">
            <span>
              Đã chọn <strong>{selectedRowKeys.length}</strong> sản phẩm
            </span>
            <div className="flex items-center gap-8">
              <Button
                size="small"
                onClick={() => setSelectedRowKeys([])}
                style={{ borderRadius: 6 }}
              >
                Bỏ chọn
              </Button>
              <Button
                size="small"
                danger
                type="primary"
                disabled={!canDeleteProduct}
                icon={<HiOutlineTrash size={14} />}
                onClick={() => openDeleteConfirm(selectedRowKeys)}
                style={{ borderRadius: 6 }}
              >
                Xóa đã chọn
              </Button>
            </div>
          </div>
        )}

        <Table
          className="adm-table"
          rowKey="_id"
          rowSelection={rowSelection}
          columns={columns}
          dataSource={filteredProducts}
          scroll={{ x: 960 }}
          expandable={{
            expandedRowRender: (record) => (
              <ExpandedRowRender
                record={record}
                onOpenDetail={(prod) => setViewingProduct(prod)}
              />
            ),
            expandIcon: ({ expanded, onExpand, record }) => (
              <button
                type="button"
                className="w-26 h-26 inline-flex items-center justify-center rounded-md border-none bg-transparent text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#111827] cursor-pointer"
                onClick={(e) => onExpand(record, e)}
                aria-label="Xem thông số"
              >
                {expanded ? (
                  <HiOutlineChevronDown size={15} />
                ) : (
                  <HiOutlineChevronRight size={15} />
                )}
              </button>
            ),
            rowExpandable: (record) => Boolean(record._id),
          }}
          pagination={{
            current: _page,
            pageSize: _limit,
            total,
            showSizeChanger: false,
            showTotal: (t, range) => `${range[0]}–${range[1]} trong ${t} sản phẩm`,
            onChange: (page) => {
              setSearchParams({
                _page: page.toString(),
              });
            },
          }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy sản phẩm nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </div>

      <ProductDetailDrawer
        key={viewingProduct?._id || 'empty'}
        open={Boolean(viewingProduct)}
        product={viewingProduct}
        onClose={() => setViewingProduct(null)}
        canUpdate={canUpdateProduct}
        onEdit={(prod) => navigate(`/admin/product/edit/${prod._id}`)}
      />
    </div>
  );
}

export default ListProduct;
