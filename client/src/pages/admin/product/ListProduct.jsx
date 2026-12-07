import { useState, useEffect } from 'react';
import {
  useQuery,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import { Actions, Subjects } from '@/constants/permissions';
import Products from '@services/products';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import {
  Tag,
  Select,
  Button,
  Image,
  Row,
  Col,
  Modal,
  Statistic,
  Input,
  Typography,
  Flex,
  Empty,
  Card,
  Descriptions,
  Space,
  Spin,
  Table,
  Badge,
  Avatar,
} from 'antd';
import { hasPermission } from '@helpers';
import {
  TagOutlined,
  WifiOutlined,
  CameraOutlined,
  FilterOutlined,
  MobileOutlined,
  ReloadOutlined,
  SearchOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
} from '@ant-design/icons';
import {
  callDeleteProduct,
  callFetchBrands,
  callFetchCategories,
} from '@/services/apis';
import { useAppContext } from '@/contexts';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ExpandedRowRender } from '@/components/admin/product/ExpandRowRender';
import {
  BsCheckCircleFill,
  BsFillGridFill,
  BsFillStopCircleFill,
  BsTagFill,
} from 'react-icons/bs';

const { Text, Title } = Typography;
const { Option } = Select;

function ListProduct() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [modalText, setModalText] = useState('Bạn có chắc chắn muốn xóa?');
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [searchText, setSearchText] = useState('');
  const { message, notification, user, permissions } = useAppContext();
  const navigate = useNavigate();
  const _page = Number(searchParams.get('_page') || 1);
  const _limit = Number(searchParams.get('_limit') || 10);
  const _category = searchParams.get('_category') || null;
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
  const canReadProduct = hasPermission(
    permissions,
    Subjects.Product,
    Actions.Read,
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

  const handleDeleteProducts = async () => {
    setModalText('Đang xóa sản phẩm...');
    setConfirmLoading(true);
    try {
      await Promise.all(selectedRowKeys.map((id) => callDeleteProduct(id)));
      setSelectedRowKeys([]);
      setSelectedRows([]);
      setOpen(false);
      setModalText('Bạn có chắc chắn muốn xóa?');
      message.success('Xóa sản phẩm thành công!');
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

  const handleEditProduct = () => {
    const productToEdit = selectedRows[0];
    navigate(`/admin/product/edit/${productToEdit._id}`);
  };

  const handleFilterChange = (type, value) => {
    setFilters((prev) => ({ ...prev, [type]: value }));
  };

  const handleClearFilters = () => {
    setFilters({ category: null, brand: null });
    setSearchText('');
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name
      .toLowerCase()
      .includes(searchText.toLowerCase());
    const matchesCategory =
      !filters.category || product.category?.name === filters.category;
    const matchesBrand =
      !filters.brand || product.brand?.name === filters.brand;

    return matchesSearch && matchesCategory && matchesBrand;
  });

  const stats = {
    total: products.length,
    active: products.filter((p) => p.isActive === true).length,
    inactive: products.filter((p) => p.isActive === false).length,
    discounted: products.filter((p) => p.discount > 0).length,
  };

  const columns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'name',
      key: 'name',
      width: 280,
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (text, record) => (
        <Space size={12}>
          <Image
            src={record.variants?.[0]?.color?.[0]?.images?.[0]}
            height={60}
            width={60}
            style={{
              objectFit: 'cover',
              borderRadius: 12,
              border: `2px solid #E2E8F0`,
            }}
            fallback="/fallback.jpg"
            preview={false}
          />
          <div>
            <Text
              strong
              style={{
                fontSize: 14,
                display: 'block',
                marginBottom: 4,
                color: '#0F172A',
              }}
            >
              {text}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: 'Thương hiệu',
      dataIndex: ['brand', 'name'],
      key: 'brand',
      width: 140,
      render: (text) => <Text strong>{text}</Text>,
    },
    {
      title: 'Danh mục',
      dataIndex: ['category', 'name'],
      key: 'category',
      width: 140,
      render: (text) => <Text strong>{text}</Text>,
    },
    {
      title: 'Giảm giá',
      dataIndex: 'discount',
      key: 'discount',
      width: 100,
      align: 'center',
      sorter: (a, b) => (a.discount || 0) - (b.discount || 0),
      render: (discount) =>
        discount ? (
          <Text strong>-{discount}%</Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12, color: '#94A3B8' }}>
            —
          </Text>
        ),
    },
    {
      title: 'Phiên bản',
      key: 'variants',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <Text type="secondary" style={{ fontSize: 12, color: '#94A3B8' }}>
          {record.variants?.length}
        </Text>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 120,
      align: 'center',
      render: (isActive) => (
        <Badge
          status={isActive ? 'success' : 'default'}
          text={isActive ? 'Hoạt động' : 'Ngừng bán'}
          style={{
            color: isActive === 'active' ? '#8B5CF6' : '#94A3B8',
          }}
        />
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (selectedKeys, selectedRows) => {
      setSelectedRowKeys(selectedKeys);
      setSelectedRows(selectedRows);
    },
  };
  if (loading) {
    return (
      <div className="w-full h-[calc(100vh-60px)] flex justify-center items-center bg-white">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <div
        style={{
          padding: '10px',
          minHeight: '100vh',
          borderRadius: '8px',
        }}
        className="max-md:p-[8px]! max-md:bg-transparent! overflow-hidden w-full max-w-full"
      >
        <Modal
          title="Xác nhận"
          open={open}
          onOk={handleDeleteProducts}
          okText="Xóa"
          confirmLoading={confirmLoading}
          onCancel={() => setOpen(false)}
          okButtonProps={{
            style: {
              backgroundColor: '#EF4444',
              borderColor: '#EF4444',
            },
          }}
        >
          <p>{modalText}</p>
        </Modal>

        {/* Header */}
        <Card className="mb-4! max-md:!mb-[4px] rounded-xl! border-none! shadow-none! bg-transparent! px-0!">
          <Row justify="space-between" align="middle">
            <Col>
              <Title
                level={2}
                className="text-2xl md:text-[30px] font-semibold text-[#111827]! m-0!"
              >
                Danh sách sản phẩm
              </Title>
              <div className="text-xs md:text-sm text-[#6b7280]! mt-1!">
                Quản lý, thêm, sửa, xóa sản phẩm trong hệ thống
              </div>
            </Col>
          </Row>
        </Card>

        <Row gutter={[10, 10]} style={{ marginBottom: '10px' }}>
          <Col xs={12} sm={6}>
            <Card>
              <span className="text-[#475569]!">Tổng sản phẩm</span>
              <div className="flex! items-center! gap-4! mt-6!">
                <BsFillGridFill className="text-[#4F46E5]! text-2xl!" />
                <span className="text-2xl! text-[#4F46E5]! font-bold!">
                  {stats.total}
                </span>
              </div>
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card>
              <span className="text-[#475569]!">Đang bán</span>
              <div className="flex! items-center! gap-4! mt-6!">
                <BsCheckCircleFill className="text-[#8B5CF6]! text-2xl!" />
                <span className="text-2xl! text-[#8B5CF6]! font-bold!">
                  {stats.active}
                </span>
              </div>
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card>
              <span className="text-[#475569]!">Ngừng bán</span>
              <div className="flex! items-center! gap-4! mt-6!">
                <BsFillStopCircleFill className="text-[#94A3B8]! text-2xl!" />
                <span className="text-2xl! text-[#94A3B8]! font-bold!">
                  {stats.inactive}
                </span>
              </div>
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card>
              <span className="text-[#475569]!">Có giảm giá</span>
              <div className="flex! items-center! gap-4! mt-6!">
                <BsTagFill className="text-[#EF4444]! text-2xl!" />
                <span className="text-2xl! text-[#EF4444]! font-bold!">
                  {stats.discounted}
                </span>
              </div>
            </Card>
          </Col>
        </Row>
        <Card
          style={{
            marginBottom: 10,
            borderRadius: 16,
            border: `1px solid #E2E8F0`,
          }}
        >
          <Row gutter={[10, 16]} align="middle">
            <Col xs={24} sm={8} md={4}>
              <Input
                placeholder="Tìm kiếm sản phẩm..."
                prefix={<SearchOutlined style={{ color: '#94A3B8' }} />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                allowClear
                className="h-40!"
              />
            </Col>

            <Col xs={12} sm={6} md={4}>
              <Select
                placeholder="Danh mục"
                style={{ width: '100%' }}
                allowClear
                value={filters.category}
                onChange={(value) => handleFilterChange('category', value)}
                suffixIcon={<FilterOutlined style={{ color: '#94A3B8' }} />}
              >
                {categories?.map((category) => (
                  <Option key={category._id} value={category.name}>
                    {category.name}
                  </Option>
                ))}
              </Select>
            </Col>

            <Col xs={12} sm={6} md={4}>
              <Select
                placeholder="Thương hiệu"
                style={{ width: '100%' }}
                allowClear
                value={filters.brand}
                onChange={(value) => handleFilterChange('brand', value)}
                suffixIcon={<FilterOutlined style={{ color: '#94A3B8' }} />}
              >
                {brands?.map((brand) => (
                  <Option key={brand._id} value={brand.name}>
                    {brand.name}
                  </Option>
                ))}
              </Select>
            </Col>
            <Col xs={12} sm={6} md={4}>
              {(filters.category || filters.brand || searchText) && (
                <Button
                  onClick={handleClearFilters}
                  icon={<ReloadOutlined />}
                  className="h-40!"
                >
                  Xóa bộ lọc
                </Button>
              )}
            </Col>

            <Col xs={24} md={8}>
              <Flex
                gap={8}
                wrap="wrap"
                className="max-md:justify-start! md:justify-end!"
              >
                <Button
                  disabled={!canCreateProduct}
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => navigate('/admin/product/add')}
                  className="h-40!"
                >
                  Thêm sản phẩm
                </Button>

                <Button
                  type="primary"
                  onClick={handleEditProduct}
                  disabled={!(selectedRowKeys.length === 1 && canUpdateProduct)}
                  icon={<EditOutlined />}
                  className="h-40!"
                  style={{
                    boxShadow:
                      selectedRowKeys.length === 1
                        ? '0 2px 8px rgba(79, 70, 229, 0.2)'
                        : 'none',
                  }}
                >
                  Sửa ({selectedRowKeys.length})
                </Button>

                <Button
                  danger
                  onClick={() => setOpen(true)}
                  disabled={selectedRowKeys.length === 0 || !canDeleteProduct}
                  icon={<DeleteOutlined />}
                  className="h-40!"
                  style={{
                    fontWeight: 500,
                  }}
                >
                  Xóa ({selectedRowKeys.length})
                </Button>
              </Flex>
            </Col>
          </Row>
        </Card>
        <Card
          className="border-none! [&>.ant-card-body]:!px-0"
          style={{
            borderRadius: 16,
          }}
        >
          {filteredProducts.length === 0 ? (
            <Empty
              description={
                <span style={{ color: '#475569' }}>
                  Không tìm thấy sản phẩm nào
                </span>
              }
              style={{ padding: '48px 0' }}
            />
          ) : (
            <Table
              rowKey="_id"
              loading={productsFetching}
              rowSelection={rowSelection}
              columns={columns}
              bordered
              dataSource={filteredProducts}
              scroll={{ x: 1000 }}
              expandable={{
                expandedRowRender: (record) => (
                  <ExpandedRowRender record={record} />
                ),
                expandIcon: ({ expanded, onExpand, record }) => (
                  <Button
                    type="text"
                    size="small"
                    icon={expanded ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                    onClick={(e) => onExpand(record, e)}
                  />
                ),
                rowExpandable: (record) => record._id,
              }}
              pagination={{
                current: Number(_page),
                pageSize: Number(_limit),
                total: total,
                showSizeChanger: false,
                onChange: (page) => {
                  setSearchParams({
                    _page: page.toString(),
                  });
                },
              }}
              size="middle"
              style={{
                backgroundColor: '#FEFEFE',
              }}
            />
          )}
        </Card>
      </div>
    </div>
  );
}

export default ListProduct;
