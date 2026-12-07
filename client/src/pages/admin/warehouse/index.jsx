import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Table,
  Typography,
  Card,
  Row,
  Col,
  Statistic,
  Input,
  Select,
  Button,
  Space,
  Tag,
  Avatar,
  Tooltip,
  Badge,
  Empty,
  Spin,
  Divider,
  Alert,
  Checkbox,
  Flex,
} from 'antd';
import {
  SearchOutlined,
  FilterOutlined,
  ReloadOutlined,
  ShopOutlined,
  ProductOutlined,
  TeamOutlined,
  CalendarOutlined,
  StockOutlined,
  DollarOutlined,
  WarningOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  CheckOutlined,
  CloseCircleOutlined,
  PlusCircleFilled,
  GiftOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { FaWarehouse } from 'react-icons/fa';
import { callFetchInventories } from '@/services/apis';
import useMessage from '@/hooks/useMessage';
import dayjs from 'dayjs';
import { useAppContext } from '@/contexts';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import {
  BsBoxFill,
  BsFillHouseFill,
  BsFillInboxFill,
  BsFillInfoCircleFill,
  BsFillLayersFill,
  BsLayersFill,
  BsPassFill,
} from 'react-icons/bs';

const { Text, Title } = Typography;
const { Option } = Select;

const WarehouseManagement = () => {
  const [searchText, setSearchText] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('all');
  const { notification } = useAppContext();
  const [showOutOfStockOnly, setShowOutOfStockOnly] = useState(false);
  const warnedOutOfStockRef = useRef(false);

  const {
    data: warehouses = [],
    isLoading: loading,
    isFetching,
  } = useQuery({
    queryKey: queryKeys.admin.warehouses('all'),
    queryFn: async () => {
      const res = await callFetchInventories();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    document.title = 'Danh sách kho hàng';
  }, []);

  const filteredData = useMemo(() => {
    let filtered = warehouses;

    if (searchText) {
      const q = searchText.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.product?.name?.toLowerCase().includes(q) ||
          item.branch?.name?.toLowerCase().includes(q) ||
          item.createdBy?.name?.toLowerCase().includes(q),
      );
    }

    if (selectedBranch !== 'all') {
      filtered = filtered.filter(
        (item) => item.branch?.name === selectedBranch,
      );
    }
    if (showOutOfStockOnly) {
      filtered = filtered.filter((item) =>
        item.variants?.some((variant) => variant.stock === 0),
      );
    }

    return filtered;
  }, [searchText, selectedBranch, warehouses, showOutOfStockOnly]);

  const branches = useMemo(
    () => [
      ...new Set(
        warehouses.map((item) => item.branch?.name).filter(Boolean),
      ),
    ],
    [warehouses],
  );

  const getStockStatus = (stock) => {
    if (stock === 0) return { color: 'red', text: 'Hết hàng' };
    if (stock < 10) return { color: 'orange', text: 'Sắp hết' };
    if (stock < 50) return { color: 'blue', text: 'Bình thường' };
    return { color: 'green', text: 'Nhiều' };
  };

  const columns = [
    {
      title: 'Sản phẩm',
      dataIndex: ['product', 'name'],
      key: 'product',
      width: 250,
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name) => (
        <Space>
          <Tooltip title={name}>
            <div
              style={{
                maxWidth: 200,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {name}
            </div>
          </Tooltip>
        </Space>
      ),
    },
    {
      title: 'Chi nhánh',
      dataIndex: ['branch', 'name'],
      key: 'branch',
      width: 180,
      render: (name) => (
        <Space>
          <ShopOutlined style={{ color: '#52c41a' }} />
          <Text>{name}</Text>
        </Space>
      ),
    },

    {
      title: 'Biến thể',
      key: 'variantCount',
      width: 100,
      align: 'center',
      render: (_, record) => <Text> {record.variants?.length || 0}</Text>,
    },
    {
      title: 'Tổng tồn kho',
      key: 'totalStock',
      width: 120,
      align: 'center',
      render: (_, record) => {
        const totalStock =
          record.variants?.reduce((sum, variant) => sum + variant.stock, 0) ||
          0;

        return (
          <Space>
            <StockOutlined
              style={{ color: getStockStatus(totalStock).color }}
            />
            <Text>{totalStock}</Text>
          </Space>
        );
      },
    },
    {
      title: 'Ngày nhập',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      sorter: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      render: (date) => (
        <Space>
          <CalendarOutlined style={{ color: '#1890ff' }} />
          <Text>{new Date(date).toLocaleDateString('vi-VN')}</Text>
        </Space>
      ),
    },
  ];
  const stats = {
    totalStock: warehouses.reduce((sum, inventory) => {
      return (
        sum +
        inventory.variants.reduce(
          (variantSum, variant) => variantSum + variant.stock,
          0,
        )
      );
    }, 0),

    totalProducts: new Set(warehouses.map((item) => item.product.name)).size,

    totalVariants: warehouses.reduce((sum, inventory) => {
      return sum + inventory.variants.length;
    }, 0),

    totalCost: warehouses.reduce((sum, inventory) => {
      return (
        sum +
        inventory.variants.reduce(
          (variantSum, variant) => variantSum + (variant.cost || 0),
          0,
        )
      );
    }, 0),

    totalValue: warehouses.reduce((sum, inventory) => {
      return (
        sum +
        inventory.variants.reduce(
          (variantSum, variant) =>
            variantSum + variant.stock * (variant.cost || 0),
          0,
        )
      );
    }, 0),

    lowStockItems: warehouses.reduce((count, inventory) => {
      const lowStock = inventory.variants.filter(
        (variant) => variant.stock < 10,
      ).length;
      return count + lowStock;
    }, 0),
    highStockItems: warehouses.reduce((count, inventory) => {
      const highStock = inventory.variants.filter(
        (variant) => variant.stock > 100, // Ngưỡng tùy bạn điều chỉnh
      ).length;
      return count + highStock;
    }, 0),
    outOfStockItems: warehouses.reduce((count, inventory) => {
      const outOfStock = inventory.variants.filter(
        (variant) => variant.stock === 0,
      ).length;
      return count + outOfStock;
    }, 0),
    newProducts: warehouses.filter((item) => {
      const importedDate = dayjs(item.createdAt);
      return importedDate.isAfter(dayjs().subtract(7, 'day')); // 7 ngày gần đây
    }).length,
  };

  const expandedRowRender = (record) => {
    const variantColumns = [
      {
        title: 'Tên biến thể',
        dataIndex: ['variantId', 'name'],
        key: 'variant',
        render: (variant) => (
          <Space>
            <Tag color="blue">{variant}</Tag>
          </Space>
        ),
      },
      {
        title: 'Số lượng tồn',
        dataIndex: 'stock',
        key: 'stock',
        align: 'center',
        render: (stock) => {
          const status = getStockStatus(stock);
          return (
            <Space>
              <StockOutlined style={{ color: status.color }} />
              <Tag color={status.color}>
                {stock} - {status.text}
              </Tag>
            </Space>
          );
        },
      },
      {
        title: 'Giá vốn',
        dataIndex: 'cost',
        key: 'cost',
        align: 'right',
        render: (cost) => (
          <Space>
            <DollarOutlined style={{ color: '#fa8c16' }} />
            <Text strong style={{ color: '#fa8c16' }}>
              {cost ? cost.toLocaleString('vi-VN') + ' ₫' : '—'}
            </Text>
          </Space>
        ),
      },
    ];

    return (
      <div
        style={{
          padding: '16px',
          backgroundColor: '#fafafa',
          borderRadius: '6px',
        }}
      >
        <Table
          columns={variantColumns}
          dataSource={record.variants}
          rowKey={(variant, index) => `${record._id}-${index}`}
          pagination={false}
          size="small"
          style={{ backgroundColor: 'white' }}
        />
      </div>
    );
  };
  const outOfStockProducts = useMemo(
    () =>
      warehouses.flatMap((warehouse) =>
        (warehouse.variants || []).filter((variant) => variant.stock === 0),
      ),
    [warehouses],
  );
  useEffect(() => {
    if (outOfStockProducts.length > 0 && !warnedOutOfStockRef.current) {
      warnedOutOfStockRef.current = true;
      notification.warning({
        message: `${outOfStockProducts.length} sản phẩm hết hàng`,
        description: `Sản phẩm hết hàng: ${outOfStockProducts.map((item) => item.variantId?.name).filter(Boolean).join(', ')}`,
        duration: 3,
      });
    }
  }, [outOfStockProducts, notification]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-white">
        <Spin size="large" />
      </div>
    );
  }
  const uniqueBranchNames = Array.from(
    new Set(warehouses.map((warehouse) => warehouse.branch.name)),
  );

  return (
    <div className="min-h-screen px-8 py-6 sm:px-12 sm:py-8 lg:px-16 lg:py-10 max-w-7xl mx-auto">
      <div className="mb-12 lg:mb-16">
        <div className="text-[28px] md:text-[32px] font-semibold text-[#111827]! m-0! leading-tight">
          Quản lý kho hàng
        </div>
        <div className="text-[14px] md:text-[16px] text-[#6b7280]! mt-2!">
          Quản lý kho: {uniqueBranchNames.join(', ')}
        </div>
      </div>
      <Row gutter={[10, 10]} style={{ marginBottom: '10px' }}>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <Text type="secondary" className="text-[14px]! font-medium!">
              Tổng sản phẩm
            </Text>
            <Flex align="center" gap={4} className="mt-6!">
              <BsBoxFill className="text-[#1890ff]! text-2xl!" />
              <Typography.Title
                level={3}
                className="m-0! text-[#1890ff]! text-[28px]! font-bold! leading-1.2!"
              >
                {stats.totalProducts}
              </Typography.Title>
            </Flex>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={8}>
          <Card>
            <Text type="secondary" className="text-[14px]! font-medium!">
              Tổng tồn kho
            </Text>
            <Flex align="center" gap={4} className="mt-6!">
              <BsFillHouseFill className="text-[#722ed1]! text-2xl!" />
              <Typography.Title
                level={3}
                className="m-0! text-[#722ed1]! text-[28px]! font-bold! leading-1.2!"
              >
                {stats.totalStock}
              </Typography.Title>
            </Flex>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <Text type="secondary" className="text-[14px]! font-medium!">
              Sản phẩm mới
            </Text>
            <Flex align="center" gap={4} className="mt-6!">
              <BsFillLayersFill className="text-[#722ed1]! text-2xl!" />
              <Typography.Title
                level={3}
                className="m-0! text-[#722ed1]! text-[28px]! font-bold! leading-1.2!"
              >
                {stats.newProducts}
              </Typography.Title>
            </Flex>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <Text type="secondary" className="text-[14px]! font-medium!">
              Sản phẩm đã hết hàng
            </Text>
            <Flex align="center" gap={4} className="mt-6!">
              <BsFillInboxFill className="text-[#ff4d4f]! text-2xl!" />
              <Typography.Title
                level={3}
                className="m-0! text-[#ff4d4f]! text-[28px]! font-bold! leading-1.2!"
              >
                {stats.outOfStockItems}
              </Typography.Title>
            </Flex>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <Text type="secondary" className="text-[14px]! font-medium!">
              Sản phẩm còn tồn nhiều
            </Text>
            <Flex align="center" gap={4} className="mt-6!">
              <BsLayersFill className="text-[#52c41a]! text-2xl!" />
              <Typography.Title
                level={3}
                className="m-0! text-[#52c41a]! text-[28px]! font-bold! leading-1.2!"
              >
                {stats.highStockItems}
              </Typography.Title>
            </Flex>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card>
            <Text type="secondary" className="text-[14px]! font-medium!">
              Sản phẩm cảnh báo sắp hết
            </Text>
            <Flex align="center" gap={4} className="mt-6!">
              <BsFillInfoCircleFill className="text-[#fa541c]! text-2xl!" />
              <Typography.Title
                level={3}
                className="m-0! text-[#fa541c]! text-[28px]! font-bold! leading-1.2!"
              >
                {stats.lowStockItems}
              </Typography.Title>
            </Flex>
          </Card>
        </Col>
      </Row>
      {outOfStockProducts.length > 0 && (
        <Alert
          message="Cảnh báo tồn kho"
          description={
            <div>
              <div>
                Có <b>{outOfStockProducts.length}</b> sản phẩm hết hàng:
              </div>
              <ul style={{ marginTop: 8, paddingLeft: 20 }}>
                {outOfStockProducts.slice(0, 5).map((variant, index) => (
                  <li key={index}>
                    <b>{variant.variantId.name}</b> (SKU: {variant.sku || 'N/A'}
                    )
                  </li>
                ))}
              </ul>
              {outOfStockProducts.length > 5 && (
                <div style={{ marginTop: 8 }}>
                  <a onClick={() => setShowOutOfStockOnly(true)}>
                    Xem tất cả sản phẩm hết hàng
                  </a>
                </div>
              )}
            </div>
          }
          type="warning"
          showIcon
          closable
          style={{ marginBottom: 10 }}
        />
      )}
      <Card
        style={{
          marginBottom: '10px',
        }}
      >
        <Row gutter={[10, 10]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <Input
              className="h-[40px] w-full"
              placeholder="Tìm kiếm sản phẩm, chi nhánh, người tạo..."
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              style={{ width: '100%' }}
              placeholder="Chọn chi nhánh"
              value={selectedBranch}
              onChange={setSelectedBranch}
            >
              <Option value="all">Tất cả chi nhánh</Option>
              {branches.map((branch) => (
                <Option key={branch} value={branch}>
                  {branch}
                </Option>
              ))}
            </Select>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Space>
              <Checkbox
                checked={showOutOfStockOnly}
                onChange={(e) => setShowOutOfStockOnly(e.target.checked)}
              >
                Hiển thị sản phẩm hết hàng
              </Checkbox>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card>
        <div style={{ marginBottom: '16px' }}>
          <Space>
            <Title level={4}>Danh sách kho hàng</Title>
          </Space>
        </div>

        <Table
          columns={columns}
          dataSource={filteredData}
          loading={isFetching}
          rowKey="_id"
          expandable={{
            expandedRowRender,
            expandIcon: ({ expanded, onExpand, record }) => (
              <Button
                type="text"
                size="small"
                icon={expanded ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                style={{
                  color: expanded ? '#1890ff' : '#8c8c8c',
                  transform: expanded ? 'rotate(0deg)' : 'rotate(0deg)',
                }}
                onClick={(e) => onExpand(record, e)}
              />
            ),
          }}
          pagination={{
            pageSize: 20,
          }}
          bordered
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không có dữ liệu kho hàng"
              />
            ),
          }}
          scroll={{ x: 1000 }}
          size="middle"
        />
      </Card>
    </div>
  );
};

export default WarehouseManagement;
