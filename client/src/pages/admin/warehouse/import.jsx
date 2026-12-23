import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Card,
  Form,
  InputNumber,
  Button,
  Table,
  Space,
  Typography,
  Row,
  Col,
  Tag,
  Avatar,
  Upload,
  Tooltip,
  Badge,
  Popconfirm,
  Spin,
  DatePicker,
  Input,
  Select,
  Divider,
} from 'antd';
import {
  HiOutlineTrash,
  HiOutlineCube,
  HiOutlineEye,
  HiOutlineArrowPath,
  HiOutlineMagnifyingGlass,
  HiOutlineClock,
  HiOutlineArchiveBoxArrowDown,
  HiOutlineChevronDown,
  HiOutlineCalendarDays,
  HiOutlineExclamationCircle,
  HiOutlineClipboardDocument,
  HiOutlineCheck,
} from 'react-icons/hi2';
import {
  callFetchBranches,
  callFetchDetailInbound,
  callFetchInboundHistory,
  callFetchProducts,
  callImportInventory,
} from '@/services/apis';

import ModalSearchProduct from '../../../components/admin/warehouse/modalSearchProduct';
import InboundConfirmModal from '@/components/admin/warehouse/InboundConfirmModal';
import InboundForm from '@/components/admin/warehouse/InboundForm';
import InboundSummary from '@/components/admin/warehouse/InboundSummary';
import InboundDetailDrawer from '@/components/admin/warehouse/InboundDetailDrawer';
import { useAppContext } from '@/contexts';
import { hasPermission } from '@/helpers';
import { Actions, Subjects } from '@/constants/permissions';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { Text, Title } = Typography;
const { Option } = Select;

const WarehouseInbound = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [inboundItems, setInboundItems] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [productSearchVisible, setProductSearchVisible] = useState(false);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [selectedInboundDetail, setSelectedInboundDetail] = useState(null);

  const [detailLoading, setDetailLoading] = useState(false);
  const inbound = useState(true);
  const [filters, setFilters] = useState({
    branch: '',
    searchText: '',
    dateRange: null,
  });
  const { message, notification, permissions } = useAppContext();
  const { RangePicker } = DatePicker;

  useEffect(() => {
    document.title = 'Nhập kho';
  }, []);

  const { data: products = [], isLoading: productsLoading } = useQuery({
    queryKey: queryKeys.admin.products({ all: true }),
    queryFn: async () => {
      const response = await callFetchProducts();
      return response?.data?.data?.result || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: branches = [], isLoading: branchesLoading } = useQuery({
    queryKey: queryKeys.admin.branches,
    queryFn: async () => {
      const response = await callFetchBranches();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const {
    data: inboundHistory = [],
    isLoading: historyLoading,
    isFetching: historyFetching,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: queryKeys.admin.warehouseMovements('import'),
    queryFn: async () => {
      const response = await callFetchInboundHistory();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    setFilteredProducts(products);
  }, [products]);

  const pageLoading = productsLoading || branchesLoading || historyLoading;

  const fetchInboundDetail = async (inboundId) => {
    setDetailLoading(true);
    try {
      const detail = await queryClient.fetchQuery({
        queryKey: ['admin', 'warehouse-movement-detail', 'import', inboundId],
        queryFn: async () => {
          const response = await callFetchDetailInbound(inboundId);
          return response?.data?.data;
        },
        staleTime: STALE_TIME.ADMIN,
      });
      setSelectedInboundDetail(detail);
      setDetailDrawerVisible(true);
    } catch (error) {
      console.error('Error fetching inbound detail:', error);
      message.error('Không thể tải chi tiết phiếu nhập');
    } finally {
      setDetailLoading(false);
    }
  };

  const filteredInbound = inboundHistory.filter((inbound) => {
    let isMatch = true;

    if (filters.branch) {
      isMatch = isMatch && inbound.branchId._id === filters.branch;
    }

    if (filters.searchText) {
      const searchLower = filters.searchText.toLowerCase();

      isMatch =
        isMatch &&
        (inbound.productId?.name.toLowerCase().includes(searchLower) ||
          inbound.branchId?.name.toLowerCase().includes(searchLower) ||
          inbound.createdBy?.name.toLowerCase().includes(searchLower) ||
          inbound.createdBy?.email.toLowerCase().includes(searchLower));
    }

    if (filters.dateRange && filters.dateRange.length === 2) {
      const createdAt = new Date(inbound.createdAt).getTime();
      const from = new Date(filters.dateRange[0]).getTime();
      const to = new Date(filters.dateRange[1]).getTime();
      isMatch = isMatch && createdAt >= from && createdAt <= to;
    }

    return isMatch;
  });

  const handleSelectProduct = (product) => {
    setSelectedProduct(product);
    setSelectedVariant(null); // Reset variant khi đổi sản phẩm

    form.setFieldsValue({
      productId: product._id,
      variant: undefined,
      variantColor: undefined,
    });
    setProductSearchVisible(false);
    message.success(`Đã chọn sản phẩm: ${product.name}`);
  };

  const handleAddItem = () => {
    form
      .validateFields([
        'branchId',
        'productId',
        'variant',
        'variantColor',
        'cost',
        'quantity',
      ])
      .then((values) => {
        const product = products.find((p) => p._id === values.productId);
        const variant = product.variants.find((v) => v._id === values.variant);

        // Tìm thông tin màu đã chọn
        const selectedColor = variant.color.find(
          (c) => c.colorName === values.variantColor,
        );

        const existingItem = inboundItems.find(
          (item) =>
            item.productId === values.productId &&
            item.variantId === values.variant &&
            item.variantColor === values.variantColor,
        );

        if (existingItem) {
          message.warning(
            'Sản phẩm với biến thể và màu này đã có trong danh sách. Vui lòng chỉnh sửa số lượng.',
          );
          return;
        }

        const unitCost = Number(values.cost);
        if (!Number.isFinite(unitCost) || unitCost <= 0) {
          message.error('Vui lòng nhập giá vốn lớn hơn 0');
          return;
        }

        const newItem = {
          id: Date.now(),
          productId: values.productId,
          branchId: values.branchId,
          productName: product.name,
          productCode: product.code,
          variantName: variant.name,
          variantId: values.variant,
          variantColor: values.variantColor,
          variantColorHex: selectedColor?.colorHex || '#ccc',
          quantity: values.quantity,
          cost: unitCost,
          total: values.quantity * unitCost,
        };

        setInboundItems([...inboundItems, newItem]);
        form.setFieldsValue({
          variant: undefined,
          variantColor: undefined,
          quantity: undefined,
          cost: undefined,
        });
        setSelectedVariant(null);
        message.success('Đã thêm sản phẩm vào danh sách nhập kho');
      })
      .catch((errorInfo) => {
        message.error('Vui lòng điền đầy đủ thông tin');
      });
  };

  const handleRemoveItem = (id) => {
    setInboundItems(inboundItems.filter((item) => item.id !== id));
    notification.success({ message: 'Xóa sản phẩm trong danh sách nhập kho' });
  };

  const handleUpdateQuantity = (id, quantity) => {
    setInboundItems(
      inboundItems.map((item) =>
        item.id === id
          ? { ...item, quantity, total: quantity * item.cost }
          : item,
      ),
    );
  };

  const handleUpdateCost = (id, cost) => {
    const safeCost = Number(cost) || 0;
    setInboundItems(
      inboundItems.map((item) =>
        item.id === id
          ? { ...item, cost: safeCost, total: item.quantity * safeCost }
          : item,
      ),
    );
  };

  const handleSubmitInbound = () => {
    form
      .validateFields(['branchId'])
      .then((values) => {
        if (inboundItems.length === 0) {
          notification.warning({
            message: 'Vui lòng chọn sản phẩm trên danh sách',
          });
          return;
        }

        if (inboundItems.some((item) => !item.cost || item.cost <= 0)) {
          notification.warning({
            message: 'Giá vốn chưa hợp lệ',
            description: 'Tất cả sản phẩm nhập kho phải có giá vốn lớn hơn 0.',
          });
          return;
        }

        const inboundData = {
          ...values,
          items: inboundItems,
          totalItems: inboundItems.reduce(
            (sum, item) => sum + item.quantity,
            0,
          ),
          totalValue: inboundItems.reduce((sum, item) => sum + item.total, 0),
        };

        setPreviewData(inboundData);
        setIsModalVisible(true);
      })
      .catch(() => {
        notification.warning({ message: 'Vui lòng chọn chi nhánh' });
      });
  };

  const confirmInbound = async () => {
    setLoading(true);
    try {
      const importRequests = {};

      inboundItems.forEach((item) => {
        if (!importRequests[item.productId]) {
          importRequests[item.productId] = {
            branchId: previewData.branchId,
            productId: item.productId,
            variants: [],
          };
        }
        importRequests[item.productId].variants.push({
          variantId: String(item.variantId),
          variantColor: item.variantColor,
          quantity: item.quantity,
          cost: item.cost,
        });
      });

      await Promise.all(
        Object.values(importRequests).map((data) => callImportInventory(data)),
      );

      message.success('Nhập kho thành công!');
      setInboundItems([]);
      setSelectedProduct(null);
      setSelectedVariant(null);
      form.resetFields();
      setIsModalVisible(false);
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.warehouseMovementsPrefix('import'),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.warehousesPrefix,
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.dashboardPrefix,
      });
      queryClient.invalidateQueries({ queryKey: ['stock'] });
    } catch (error) {
      console.error('Error importing inventory:', error);
      notification.error({
        message: 'Lỗi nhập kho',
        description: `Lỗi: ${error}`,
        duration: 4.5,
      });
    } finally {
      setLoading(false);
    }
  };

  const itemColumns = [
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 300,
      render: (_, record) => (
        <div>
          <div className="text-[13.5px] font-medium text-[#111827]">
            {record.productName}
          </div>
          {record.productCode && (
            <div className="text-[12px] text-[#64748b]">
              {record.productCode}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Biến thể',
      key: 'variant',
      width: 200,
      render: (_, record) => (
        <div>
          <Tag color="blue">{record.variantName}</Tag>
        </div>
      ),
    },
    {
      title: 'Màu sắc',
      key: 'color',
      width: 200,
      render: (_, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              width: 16,
              height: 16,
              backgroundColor: record.variantColorHex,
              border: '1px solid #ccc',
              borderRadius: '50%',
            }}
          />
          <Text style={{ fontSize: '13px' }}>{record.variantColor}</Text>
        </div>
      ),
    },
    {
      title: 'Số lượng ',
      key: 'quantity',
      width: 120,
      render: (_, record) => (
        <InputNumber
          min={1}
          placeholder="Nhập SL"
          value={record.quantity}
          onChange={(value) => handleUpdateQuantity(record.id, value)}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'Giá vốn',
      key: 'cost',
      width: 150,
      render: (_, record) => (
        <InputNumber
          min={1}
          placeholder="Nhập giá vốn"
          value={record.cost}
          onChange={(value) => handleUpdateCost(record.id, value)}
          formatter={(value) =>
            `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
          }
          parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
          addonAfter="₫"
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: 'Thành tiền',
      key: 'total',
      width: 150,
      render: (_, record) => (
        <Text strong style={{ color: '#fa8c16' }}>
          {record.total?.toLocaleString('vi-VN')} ₫
        </Text>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 80,
      render: (_, record) => (
        <Popconfirm
          title="Xóa sản phẩm khỏi danh sách?"
          icon={
            <HiOutlineExclamationCircle
              size={17}
              style={{ color: '#d97706', marginRight: 6 }}
            />
          }
          onConfirm={() => handleRemoveItem(record.id)}
          okText="Xóa"
          cancelText="Hủy"
          okButtonProps={{ danger: true }}
        >
          <Button
            className="adm-btn-icon is-danger"
            icon={<HiOutlineTrash size={16} />}
          />
        </Popconfirm>
      ),
    },
  ];

  const historyColumns = [
    {
      title: 'Mã phiếu nhập',
      dataIndex: '_id',
      key: 'code',
      width: 130,
      render: (text) => (
        <Tooltip title={text}>
          <Text
            strong
            copyable={{
              text: text,
              icon: [
                <HiOutlineClipboardDocument key="copy" size={14} />,
                <HiOutlineCheck
                  key="copied"
                  size={14}
                  style={{ color: '#059669' }}
                />,
              ],
            }}
          >
            {text.slice(-8)}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 220,
      sorter: (a, b) =>
        (a.productId?.name || '').localeCompare(b.productId?.name || ''),
      render: (_, record) => (
        <span className="text-[13.5px] font-medium text-[#111827]">
          {record.productId?.name || '—'}
        </span>
      ),
    },
    {
      title: 'Chi nhánh',
      key: 'branch',
      width: 180,
      sorter: (a, b) =>
        (a.branchId?.name || '').localeCompare(b.branchId?.name || ''),
      render: (_, record) => (
        <span className="text-[13px] text-[#334155]">
          {record.branchId?.name || '—'}
        </span>
      ),
    },
    {
      title: 'Số lượng',
      key: 'totalItems',
      width: 110,
      align: 'center',
      sorter: (a, b) => (a.totalItems || 0) - (b.totalItems || 0),
      render: (_, record) => {
        const total =
          record.variants?.reduce((sum, v) => sum + v.quantity, 0) || 0;
        return <span className="adm-pill emerald">+{total}</span>;
      },
    },
    {
      title: 'Ngày nhập',
      dataIndex: 'createdAt',
      key: 'date',
      width: 140,
      sorter: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      render: (date) => (
        <span className="text-[13px] text-[#64748b] tabular-nums">
          {new Date(date).toLocaleDateString('vi-VN')}
        </span>
      ),
    },
    {
      title: 'Người tạo',
      key: 'createdBy',
      width: 150,
      render: (_, record) => (
        <span className="text-[13px] text-[#334155]">
          {record.createdBy?.name || '—'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 108,
      align: 'center',
      render: (_, record) => (
        <Button
          className="adm-btn-row"
          icon={<HiOutlineEye size={15} />}
          onClick={() => fetchInboundDetail(record._id)}
          loading={detailLoading}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const totalQuantity = inboundItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const totalValue = inboundItems.reduce((sum, item) => sum + item.total, 0);

  if (pageLoading) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          backgroundColor: '#ffffff',
        }}
      >
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Nhập kho</h1>
          <p className="adm-subtitle">
            Tạo phiếu nhập hàng mới và theo dõi lịch sử nhập kho
          </p>
        </div>
      </div>

      <Row gutter={[14, 14]}>
        <Col xs={24} lg={14}>
          <div className="adm-panel h-full">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">
                <HiOutlineArchiveBoxArrowDown size={18} style={{ color: '#64748b' }} />
                Tạo phiếu nhập kho
              </h2>
            </div>
            <div className="p-18">
              <InboundForm
                permissions={permissions}
                form={form}
                inbound={inbound}
                branches={branches}
                selectedProduct={selectedProduct}
                selectedVariant={selectedVariant}
                setSelectedVariant={setSelectedVariant}
                setProductSearchVisible={setProductSearchVisible}
                handleAddItem={handleAddItem}
              />
            </div>
          </div>
        </Col>

        <Col xs={24} lg={10} className="flex flex-col gap-14">
          <InboundSummary
            inbound={inbound}
            inboundItems={inboundItems}
            totalQuantity={totalQuantity}
            totalValue={totalValue}
            handleSubmitInbound={handleSubmitInbound}
            loading={loading}
          />

          <div className="adm-panel flex-1">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">
                <HiOutlineCube size={17} style={{ color: '#64748b' }} />
                Danh sách chờ nhập ({inboundItems.length})
              </h2>
            </div>
            <div className="p-14" style={{ maxHeight: 330, overflowY: 'auto' }}>
              {inboundItems.length === 0 ? (
                <div className="py-24 text-center text-[13px] text-[#94a3b8]">
                  Chưa có sản phẩm nào trong phiếu
                </div>
              ) : (
                inboundItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-12 border border-[#f1f5f9] rounded-lg mb-8 bg-[#fafbfc] flex items-start justify-between gap-10"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#111827] truncate">
                        {item.productName}
                      </div>
                      <div className="text-[12px] text-[#64748b] mt-2">
                        {item.variantName} · ×{item.quantity}
                      </div>
                      <div className="inline-flex items-center gap-6 mt-4">
                        <span
                          className="w-10 h-10 rounded-full border border-black/15"
                          style={{ backgroundColor: item.variantColorHex }}
                        />
                        <span className="text-[12px] text-[#64748b]">
                          {item.variantColor}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-4">
                      <span className="text-[13px] font-semibold text-[#111827] tabular-nums">
                        {item.total.toLocaleString('vi-VN')}₫
                      </span>
                      <Button
                        className="adm-btn-icon is-danger"
                        icon={<HiOutlineTrash size={15} />}
                        onClick={() => handleRemoveItem(item.id)}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Col>
      </Row>

      {inboundItems.length > 0 && (
        <div className="adm-panel">
          <div className="adm-panel-head">
            <h2 className="adm-panel-title">Chi tiết sản phẩm nhập kho</h2>
          </div>
          <Table
            className="adm-table"
            columns={itemColumns}
            dataSource={inboundItems}
            rowKey="id"
            pagination={false}
            scroll={{ x: 960 }}
          />
        </div>
      )}

      {hasPermission(permissions, Subjects.Inventory, Actions.Read) && (
        <div className="adm-panel">
          <div className="adm-panel-head">
            <h2 className="adm-panel-title">
              <HiOutlineClock size={17} style={{ color: '#64748b' }} />
              Lịch sử nhập kho
            </h2>
          </div>

          <div className="adm-toolbar">
            <div className="adm-toolbar-left">
              <Input
                className="adm-search"
                placeholder="Tìm tên sản phẩm, chi nhánh, người tạo..."
                prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
                value={filters.searchText}
                onChange={(e) =>
                  setFilters({ ...filters, searchText: e.target.value })
                }
                allowClear
              />

              <Select
                className="adm-select"
                placeholder="Tất cả chi nhánh"
                suffixIcon={<HiOutlineChevronDown size={15} />}
                value={filters.branch || undefined}
                onChange={(value) =>
                  setFilters({ ...filters, branch: value || '' })
                }
                allowClear
              >
                {branches.map((branch) => (
                  <Option key={branch._id} value={branch._id}>
                    {branch.name}
                  </Option>
                ))}
              </Select>

              <RangePicker
                className="adm-range"
                format="DD/MM/YYYY"
                placeholder={['Từ ngày', 'Đến ngày']}
                suffixIcon={<HiOutlineCalendarDays size={15} />}
                value={filters.dateRange}
                onChange={(dates) =>
                  setFilters({ ...filters, dateRange: dates })
                }
              />
            </div>

            <div className="adm-toolbar-right">
              <Button
                className="adm-btn-default"
                icon={
                  <HiOutlineArrowPath
                    size={15}
                    className={historyFetching ? 'animate-spin' : ''}
                  />
                }
                onClick={() => {
                  setFilters({
                    branch: '',
                    searchText: '',
                    dateRange: null,
                  });
                  refetchHistory();
                }}
              >
                Làm mới
              </Button>
            </div>
          </div>

          <Table
            className="adm-table"
            columns={historyColumns}
            dataSource={filteredInbound}
            rowKey="_id"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 900 }}
          />
        </div>
      )}

      <ModalSearchProduct
        inbound={inbound}
        setProductSearchVisible={setProductSearchVisible}
        productSearchVisible={productSearchVisible}
        handleSelectProduct={handleSelectProduct}
        filteredProducts={filteredProducts}
        setFilteredProducts={setFilteredProducts}
        products={products}
      />
      <InboundDetailDrawer
        inbound={inbound}
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        selectedInboundDetail={selectedInboundDetail}
      />
      <InboundConfirmModal
        inbound={inbound}
        open={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        onConfirm={confirmInbound}
        loading={loading}
        previewData={previewData}
        branches={branches}
      />
    </div>
  );
};

export default WarehouseInbound;
