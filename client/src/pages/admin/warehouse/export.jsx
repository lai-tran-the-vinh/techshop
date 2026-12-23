import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import useMessage from '@/hooks/useMessage';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import {
  Card,
  Form,
  Select,
  InputNumber,
  Button,
  Table,
  Space,
  Typography,
  Row,
  Col,
  Tag,
  Avatar,
  Input,
  DatePicker,
  Tooltip,
  Badge,
  Popconfirm,
  Spin,
} from 'antd';
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineCube,
  HiOutlineEye,
  HiOutlineArrowPath,
  HiOutlineMagnifyingGlass,
  HiOutlineArchiveBoxXMark,
  HiOutlineInbox,
  HiOutlineClock,
  HiOutlineChevronDown,
  HiOutlineCalendarDays,
  HiOutlineExclamationCircle,
  HiOutlineClipboardDocument,
  HiOutlineCheck,
  HiOutlineExclamationTriangle,
} from 'react-icons/hi2';
import {
  callExportInventory,
  callFetchBranches,
  callFetchDetailOutbound,
  callFetchInventories,
  callFetchOutboundHistory,
} from '@/services/apis';

import { useAppContext } from '@/contexts';
import InboundDetailDrawer from '@/components/admin/warehouse/InboundDetailDrawer';
import InboundSummary from '@/components/admin/warehouse/InboundSummary';
import InboundConfirmModal from '@/components/admin/warehouse/InboundConfirmModal';
import { hasPermission } from '@/helpers';
import { Actions, Subjects } from '@/constants/permissions';

const { Text, Title } = Typography;
const { Option } = Select;

const WarehouseOutbound = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [filters, setFilters] = useState({
    branch: '',
    searchText: '',
    dateRange: null,
  });
  const { message, notification, permissions } = useAppContext();
  const [loading, setLoading] = useState(false);
  const [outboundItems, setOutboundItems] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedInventory, setSelectedInventory] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [selectedOutboundDetail, setSelectedOutboundDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState(null);

  const { RangePicker } = DatePicker;

  useEffect(() => {
    document.title = 'Xuất kho';
  }, []);

  const { data: inventories = [], isLoading: inventoriesLoading } = useQuery({
    queryKey: queryKeys.admin.warehouses('all'),
    queryFn: async () => {
      const response = await callFetchInventories();
      return response?.data?.data || [];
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
    data: outboundHistory = [],
    isLoading: historyLoading,
    isFetching: historyFetching,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: queryKeys.admin.warehouseMovements('export'),
    queryFn: async () => {
      const response = await callFetchOutboundHistory();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const pageLoading = inventoriesLoading || branchesLoading || historyLoading;

  const fetchOutboundDetail = async (OutboundId) => {
    setDetailLoading(true);
    try {
      const detail = await queryClient.fetchQuery({
        queryKey: ['admin', 'warehouse-movement-detail', 'export', OutboundId],
        queryFn: async () => {
          const response = await callFetchDetailOutbound(OutboundId);
          return response?.data?.data;
        },
        staleTime: STALE_TIME.ADMIN,
      });
      setSelectedOutboundDetail(detail);
      setDetailDrawerVisible(true);
    } catch (error) {
      console.error('Error fetching outbound detail:', error);
      notification.error({
        message: 'Lỗi tải dữ liệu chi tiết phiếu xuất',
        description: `Lỗi: ${error.response?.data?.message || error.message}`,
        duration: 4.5,
      });
    } finally {
      setDetailLoading(false);
    }
  };

  // Lấy danh sách inventory theo chi nhánh đã chọn
  const getFilteredInventories = () => {
    if (!selectedBranch) return [];
    return inventories.filter((inv) => inv.branch._id === selectedBranch);
  };

  // Xử lý khi thay đổi chi nhánh
  const handleBranchChange = (branchId) => {
    setSelectedBranch(branchId);
    setSelectedProduct(null);
    setSelectedInventory(null);
    setSelectedVariant(null);
    form.setFieldsValue({
      productId: undefined,
      variantId: undefined,
      variantColor: undefined,
    });
  };

  // Xử lý khi thay đổi sản phẩm
  const handleProductChange = (productId) => {
    const inventory = getFilteredInventories().find(
      (inv) => inv.product._id === productId,
    );
    setSelectedInventory(inventory);
    setSelectedProduct(inventory?.product);
    setSelectedVariant(null);
    form.setFieldsValue({
      variantId: undefined,
      variantColor: undefined,
    });
  };

  // Xử lý khi thay đổi variant
  const handleVariantChange = (variantId) => {
    if (!selectedInventory) return;

    // Tìm variant info từ danh sách variants
    const variantInfo = selectedInventory.variants.find(
      (v) => v.variantId._id === variantId,
    );

    setSelectedVariant(variantInfo);
    form.setFieldsValue({
      variantColor: undefined,
    });
  };

  // Lấy danh sách màu có sẵn cho variant đã chọn
  const getAvailableColors = () => {
    if (!selectedInventory || !selectedVariant) return [];

    return selectedInventory.variants
      .filter(
        (v) =>
          v.variantId._id === selectedVariant.variantId._id && v.variantColor,
      )
      .map((v) => ({
        color: v.variantColor,
        stock: v.stock,
        cost: v.cost || 0,
      }));
  };

  // Lấy thông tin chi tiết của variant với màu cụ thể
  const getVariantColorInfo = (variantId, color) => {
    if (!selectedInventory) return null;
    return selectedInventory.variants.find(
      (v) => v.variantId._id === variantId && v.variantColor === color,
    );
  };

  // Kiểm tra tồn kho
  const checkStockAvailability = (variantId, color, requestedQuantity) => {
    const variantInfo = getVariantColorInfo(variantId, color);
    if (!variantInfo) return false;
    return variantInfo.stock >= requestedQuantity;
  };

  // Thêm sản phẩm vào danh sách xuất kho
  const handleAddItem = () => {
    form
      .validateFields([
        'branchId',
        'productId',
        'variantId',
        'variantColor',
        'quantity',
      ])
      .then((values) => {
        const variantInfo = getVariantColorInfo(
          values.variantId,
          values.variantColor,
        );

        if (!variantInfo) {
          notification.error({
            message: 'Không tìm thấy sản phẩm với biến thể và màu này',
            duration: 4.5,
          });
          return;
        }

        if (
          !checkStockAvailability(
            values.variantId,
            values.variantColor,
            values.quantity,
          )
        ) {
          notification.warning({
            message: `Số lượng vượt quá tồn kho`,
            description: `Tồn kho hiện tại: ${variantInfo.stock}, số lượng yêu cầu: ${values.quantity}`,
            duration: 4.5,
          });
          return;
        }

        // Kiểm tra sản phẩm đã tồn tại trong danh sách chưa
        const existingItemIndex = outboundItems.findIndex(
          (item) =>
            item.productId === values.productId &&
            item.variantId === values.variantId &&
            item.variantColor === values.variantColor,
        );

        if (existingItemIndex >= 0) {
          // Nếu đã tồn tại, cập nhật số lượng
          const existingItem = outboundItems[existingItemIndex];
          const totalQuantity = existingItem.quantity + values.quantity;

          if (
            !checkStockAvailability(
              values.variantId,
              values.variantColor,
              totalQuantity,
            )
          ) {
            notification.warning({
              message: `Tổng số lượng vượt quá tồn kho`,
              description: `Tồn kho hiện tại: ${variantInfo.stock}, tổng số lượng: ${totalQuantity}`,
              duration: 4.5,
            });
            return;
          }

          const newItems = [...outboundItems];
          newItems[existingItemIndex] = {
            ...existingItem,
            quantity: totalQuantity,
            total: totalQuantity * existingItem.cost,
          };
          setOutboundItems(newItems);
          message.success('Đã cập nhật số lượng sản phẩm');
        } else {
          // Thêm sản phẩm mới
          const newItem = {
            id: Date.now(),
            productId: values.productId,
            branchId: values.branchId,
            productName: selectedProduct.name,
            productCode: selectedProduct.code,
            variantName: selectedVariant.variantId.name,
            variantId: values.variantId,
            variantColor: values.variantColor,
            variantSku: selectedVariant.variantId.sku,
            quantity: values.quantity,
            cost: variantInfo.cost || 0,
            total: values.quantity * (variantInfo.cost || 0),
            availableStock: variantInfo.stock,
          };

          setOutboundItems([...outboundItems, newItem]);
          message.success('Đã thêm sản phẩm vào danh sách xuất kho');
        }

        // Reset form
        form.setFieldsValue({
          productId: undefined,
          variantId: undefined,
          variantColor: undefined,
          quantity: undefined,
        });
        setSelectedProduct(null);
        setSelectedInventory(null);
        setSelectedVariant(null);
      })
      .catch((errorInfo) => {
        notification.error({
          message: 'Vui lòng kiểm tra lại thông tin',
          description: 'Vui lòng điền đầy đủ thông tin bắt buộc',
          duration: 4.5,
        });
      });
  };

  // Xóa sản phẩm khỏi danh sách
  const handleRemoveItem = (id) => {
    setOutboundItems(outboundItems.filter((item) => item.id !== id));
    message.success('Đã xóa sản phẩm khỏi danh sách');
  };

  // Cập nhật số lượng
  const handleUpdateQuantity = (id, quantity) => {
    const item = outboundItems.find((i) => i.id === id);
    if (!item) return;

    if (!checkStockAvailability(item.variantId, item.variantColor, quantity)) {
      notification.warning({
        message: `Số lượng vượt quá tồn kho`,
        description: `Tồn kho hiện tại: ${item.availableStock}, số lượng yêu cầu: ${quantity}`,
        duration: 4.5,
      });
      return;
    }

    setOutboundItems(
      outboundItems.map((item) =>
        item.id === id
          ? { ...item, quantity, total: quantity * item.cost }
          : item,
      ),
    );
  };

  // Cập nhật giá vốn
  const handleUpdateCost = (id, cost) => {
    setOutboundItems(
      outboundItems.map((item) =>
        item.id === id ? { ...item, cost, total: item.quantity * cost } : item,
      ),
    );
  };

  // Lọc lịch sử xuất kho
  const filteredOutbound = outboundHistory.filter((outbound) => {
    let isMatch = true;

    if (filters.branch) {
      isMatch = isMatch && outbound.branchId._id === filters.branch;
    }

    if (filters.searchText) {
      const searchLower = filters.searchText.toLowerCase();
      isMatch =
        isMatch &&
        (outbound.productId?.name.toLowerCase().includes(searchLower) ||
          outbound.branchId?.name.toLowerCase().includes(searchLower) ||
          outbound.createdBy?.name.toLowerCase().includes(searchLower) ||
          outbound.createdBy?.email.toLowerCase().includes(searchLower));
    }

    if (filters.dateRange && filters.dateRange.length === 2) {
      const createdAt = new Date(outbound.createdAt).getTime();
      const from = new Date(filters.dateRange[0]).getTime();
      const to = new Date(filters.dateRange[1]).getTime();
      isMatch = isMatch && createdAt >= from && createdAt <= to;
    }

    return isMatch;
  });

  // Xử lý submit xuất kho
  const handleSubmitOutbound = () => {
    form
      .validateFields(['branchId'])
      .then((values) => {
        if (outboundItems.length === 0) {
          notification.warning({
            message: 'Vui lòng thêm sản phẩm vào danh sách xuất kho',
          });
          return;
        }

        const outboundData = {
          ...values,
          items: outboundItems,
          totalItems: outboundItems.reduce(
            (sum, item) => sum + item.quantity,
            0,
          ),
          totalValue: outboundItems.reduce((sum, item) => sum + item.total, 0),
        };

        setPreviewData(outboundData);
        setIsModalVisible(true);
      })
      .catch(() => {
        message.error('Vui lòng chọn chi nhánh');
      });
  };

  // Xác nhận xuất kho
  const confirmOutbound = async () => {
    setLoading(true);
    try {
      const exportRequests = {};

      outboundItems.forEach((item) => {
        if (!exportRequests[item.productId]) {
          exportRequests[item.productId] = {
            branchId: previewData.branchId,
            productId: item.productId,
            variants: [],
          };
        }
        exportRequests[item.productId].variants.push({
          variantId: String(item.variantId),
          variantColor: item.variantColor,
          quantity: item.quantity,
          cost: item.cost,
        });
      });

      await Promise.all(
        Object.values(exportRequests).map((data) => callExportInventory(data)),
      );

      message.success('Xuất kho thành công!');
      setOutboundItems([]);
      form.resetFields();
      setSelectedBranch(null);
      setSelectedProduct(null);
      setSelectedInventory(null);
      setSelectedVariant(null);
      setIsModalVisible(false);
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.warehouseMovementsPrefix('export'),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.warehousesPrefix,
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.dashboardPrefix,
      });
      queryClient.invalidateQueries({ queryKey: ['stock'] });
    } catch (error) {
      console.error('Error exporting inventory:', error);
      notification.error({
        message: 'Lỗi xảy ra khi xuất kho',
        description: `Lỗi: ${error.response?.data?.message || error.message}`,
        duration: 4.5,
      });
    } finally {
      setLoading(false);
    }
  };

  // Cấu hình cột bảng chi tiết sản phẩm
  const itemColumns = [
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 250,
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
      title: 'Biến thể & Màu',
      key: 'variant',
      width: 200,
      render: (_, record) => (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-6 flex-wrap">
            <span className="adm-chip">{record.variantName}</span>
            <span className="adm-chip">{record.variantColor}</span>
          </div>
          <span className="text-[12px] text-[#64748b]">
            Tồn kho: {record.availableStock}
          </span>
        </div>
      ),
    },
    {
      title: 'Số lượng',
      key: 'quantity',
      width: 120,
      render: (_, record) => (
        <div>
          <InputNumber
            min={1}
            max={record.availableStock}
            placeholder="Nhập SL"
            value={record.quantity}
            onChange={(value) => handleUpdateQuantity(record.id, value)}
            style={{ width: '100%' }}
          />
          {record.quantity > record.availableStock && (
            <div className="text-[11px] text-[#dc2626] inline-flex items-center gap-4 mt-2">
              <HiOutlineExclamationTriangle size={12} /> Vượt tồn kho
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Giá vốn',
      key: 'cost',
      width: 150,
      render: (_, record) => (
        <InputNumber
          min={0}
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
      align: 'right',
      render: (_, record) => (
        <span className="text-[13.5px] font-semibold text-[#111827] tabular-nums">
          {record.total.toLocaleString('vi-VN')}₫
        </span>
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 60,
      align: 'center',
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

  // Cấu hình cột bảng lịch sử xuất kho
  const historyColumns = [
    {
      title: 'Mã phiếu xuất',
      dataIndex: '_id',
      key: 'code',
      width: 150,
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
      render: (_, record) => (
        <span className="text-[13px] text-[#334155]">
          {record.branchId?.name || '—'}
        </span>
      ),
    },
    {
      title: 'Số lượng xuất',
      key: 'totalItems',
      width: 120,
      align: 'center',
      render: (_, record) => {
        const total =
          record.variants?.reduce((sum, v) => sum + v.quantity, 0) || 0;
        return <span className="adm-pill rose">-{total}</span>;
      },
    },
    {
      title: 'Ngày xuất',
      dataIndex: 'createdAt',
      key: 'date',
      width: 140,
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
          onClick={() => fetchOutboundDetail(record._id)}
          loading={detailLoading}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const totalQuantity = outboundItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const totalValue = outboundItems.reduce((sum, item) => sum + item.total, 0);

  if (pageLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-white">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Xuất kho</h1>
          <p className="adm-subtitle">
            Tạo phiếu xuất hàng từ chi nhánh và theo dõi lịch sử xuất kho
          </p>
        </div>
      </div>

      <Row gutter={[14, 14]}>
        <Col xs={24} lg={14}>
          <div className="adm-panel h-full">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">
                <HiOutlineArchiveBoxXMark size={18} style={{ color: '#64748b' }} />
                Tạo phiếu xuất kho
              </h2>
            </div>
            <div className="p-18">
              <Form form={form} layout="vertical">
                <Row gutter={[12, 0]}>
                  <Col span={24}>
                    <Form.Item
                      label="Chi nhánh"
                      name="branchId"
                      rules={[
                        { required: true, message: 'Vui lòng chọn chi nhánh' },
                      ]}
                    >
                      <Select
                        placeholder="Chọn chi nhánh"
                        suffixIcon={<HiOutlineChevronDown size={15} />}
                        onChange={handleBranchChange}
                      >
                        {branches.map((branch) => (
                          <Option key={branch._id} value={branch._id}>
                            {branch.name}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </Col>

                  <Col xs={24} sm={12}>
                    <Form.Item
                      label="Sản phẩm"
                      name="productId"
                      rules={[
                        { required: true, message: 'Vui lòng chọn sản phẩm' },
                      ]}
                    >
                      <Select
                        placeholder="Chọn sản phẩm"
                        suffixIcon={<HiOutlineChevronDown size={15} />}
                        onChange={handleProductChange}
                        showSearch
                        optionFilterProp="label"
                        disabled={!selectedBranch}
                      >
                        {getFilteredInventories().map((inventory) => (
                          <Option
                            key={inventory.product._id}
                            value={inventory.product._id}
                            label={inventory.product.name}
                          >
                            {inventory.product.name}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </Col>

                  <Col xs={24} sm={12}>
                    <Form.Item
                      label="Phiên bản"
                      name="variantId"
                      rules={[
                        { required: true, message: 'Vui lòng chọn phiên bản' },
                      ]}
                    >
                      <Select
                        placeholder="Chọn phiên bản"
                        suffixIcon={<HiOutlineChevronDown size={15} />}
                        disabled={!selectedInventory}
                        onChange={handleVariantChange}
                      >
                        {selectedInventory?.variants
                          ?.filter((v, index, self) => {
                            return (
                              v.stock > 0 &&
                              index ===
                                self.findIndex(
                                  (variant) =>
                                    variant.variantId._id === v.variantId._id,
                                )
                            );
                          })
                          .map((variant) => (
                            <Option
                              key={variant.variantId._id}
                              value={variant.variantId._id}
                            >
                              {variant.variantId.name}
                            </Option>
                          ))}
                      </Select>
                    </Form.Item>
                  </Col>

                  <Col xs={24} sm={12}>
                    <Form.Item
                      label="Màu sắc"
                      name="variantColor"
                      rules={[
                        { required: true, message: 'Vui lòng chọn màu sắc' },
                      ]}
                    >
                      <Select
                        placeholder="Chọn màu sắc"
                        suffixIcon={<HiOutlineChevronDown size={15} />}
                        disabled={!selectedVariant}
                      >
                        {getAvailableColors().map((colorInfo, index) => (
                          <Option key={index} value={colorInfo.color}>
                            <div className="flex items-center justify-between">
                              <span>{colorInfo.color}</span>
                              <span className="text-[12px] text-[#94a3b8]">
                                Tồn: {colorInfo.stock}
                              </span>
                            </div>
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </Col>

                  <Col xs={24} sm={12}>
                    <Form.Item
                      label="Số lượng xuất"
                      name="quantity"
                      rules={[
                        { required: true, message: 'Vui lòng nhập số lượng' },
                        {
                          type: 'number',
                          min: 1,
                          message: 'Số lượng phải lớn hơn 0',
                        },
                      ]}
                    >
                      <InputNumber
                        min={1}
                        max={
                          selectedVariant && form.getFieldValue('variantColor')
                            ? getVariantColorInfo(
                                selectedVariant.variantId._id,
                                form.getFieldValue('variantColor'),
                              )?.stock
                            : undefined
                        }
                        placeholder="Nhập số lượng"
                        style={{ width: '100%' }}
                        onKeyPress={(event) => {
                          if (!/[0-9]/.test(event.key)) {
                            event.preventDefault();
                          }
                        }}
                      />
                    </Form.Item>
                  </Col>

                  <Col span={24}>
                    <Form.Item className="mb-0!">
                      <Button
                        type="primary"
                        className="adm-btn-primary w-full"
                        disabled={
                          !hasPermission(
                            permissions,
                            Subjects.StockMovement,
                            Actions.Create,
                          )
                        }
                        icon={<HiOutlinePlus size={16} />}
                        onClick={handleAddItem}
                      >
                        Thêm vào danh sách
                      </Button>
                    </Form.Item>
                  </Col>
                </Row>
              </Form>
            </div>
          </div>
        </Col>

        <Col xs={24} lg={10} className="flex flex-col gap-14">
          <InboundSummary
            inboundItems={outboundItems}
            totalQuantity={totalQuantity}
            totalValue={totalValue}
            handleSubmitInbound={handleSubmitOutbound}
          />

          <div className="adm-panel flex-1">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">
                <HiOutlineCube size={17} style={{ color: '#64748b' }} />
                Danh sách chờ xuất ({outboundItems.length})
              </h2>
            </div>
            <div className="p-14" style={{ maxHeight: 330, overflowY: 'auto' }}>
              {outboundItems.length === 0 ? (
                <div className="py-32 text-center text-[#94a3b8] flex flex-col items-center gap-8">
                  <HiOutlineInbox size={28} />
                  <span className="text-[13px]">
                    Chưa có sản phẩm nào trong phiếu
                  </span>
                </div>
              ) : (
                outboundItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-12 border border-[#f1f5f9] rounded-lg mb-8 bg-[#fafbfc] flex items-start justify-between gap-10"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#111827] truncate">
                        {item.productName}
                      </div>
                      <div className="flex items-center gap-6 flex-wrap mt-4">
                        <span className="adm-chip">{item.variantName}</span>
                        <span className="adm-chip">{item.variantColor}</span>
                      </div>
                      <div className="text-[12px] text-[#64748b] mt-4">
                        SL: {item.quantity} · Tồn: {item.availableStock}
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

      {outboundItems.length > 0 && (
        <div className="adm-panel">
          <div className="adm-panel-head">
            <h2 className="adm-panel-title">Chi tiết sản phẩm xuất kho</h2>
          </div>
          <Table
            className="adm-table"
            columns={itemColumns}
            dataSource={outboundItems}
            rowKey="id"
            pagination={false}
            scroll={{ x: 960 }}
          />
        </div>
      )}

      {hasPermission(permissions, Subjects.StockMovement, Actions.Read) && (
        <div className="adm-panel">
          <div className="adm-panel-head">
            <h2 className="adm-panel-title">
              <HiOutlineClock size={17} style={{ color: '#64748b' }} />
              Lịch sử xuất kho
            </h2>
          </div>

          <div className="adm-toolbar">
            <div className="adm-toolbar-left">
              <Input
                className="adm-search"
                placeholder="Tìm sản phẩm, chi nhánh, người tạo..."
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
                placeholder={['Từ ngày', 'Đến ngày']}
                suffixIcon={<HiOutlineCalendarDays size={15} />}
                value={filters.dateRange}
                onChange={(dates) =>
                  setFilters({ ...filters, dateRange: dates })
                }
                format="DD/MM/YYYY"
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
            dataSource={filteredOutbound}
            rowKey="_id"
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: (t, range) => `${range[0]}–${range[1]} trong ${t} phiếu`,
            }}
            scroll={{ x: 900 }}
          />
        </div>
      )}

      {/* Modal và Drawer */}
      <InboundDetailDrawer
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        selectedInboundDetail={selectedOutboundDetail}
      />

      <InboundConfirmModal
        open={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        onConfirm={confirmOutbound}
        loading={loading}
        previewData={previewData}
        branches={branches}
        title="Xác nhận xuất kho"
        confirmText="Xác nhận xuất kho"
      />
    </div>
  );
};

export default WarehouseOutbound;
