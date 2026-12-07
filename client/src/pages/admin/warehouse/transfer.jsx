import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Space,
  Tag,
  Card,
  Steps,
  Descriptions,
  Divider,
  Row,
  Col,
  Typography,
  Badge,
  Spin,
} from 'antd';
import {
  LuPlus,
  LuTrash2,
  LuEye,
  LuPrinter,
  LuCheck,
  LuRefreshCw,
} from 'react-icons/lu';
import dayjs from 'dayjs';
import ModalSearchProduct from '@/components/admin/warehouse/modalSearchProduct';
import { useAppContext } from '@/contexts';
import Branchs from '@/services/branches';
import Warehouse from '@/services/warehouse';
import Products from '@/services/products';
import Inventory from '@/services/inventories';
import { hasPermission } from '@/helpers';
import { Actions, Subjects } from '@/constants/permissions';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

const WarehouseTransferManagement = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [selectedProduct, setSelectedProduct] = useState([]);
  const [isViewModalVisible, setIsViewModalVisible] = useState(false);
  const [isProductSearchVisible, setIsProductSearchVisible] = useState(false);
  const [editingTransfer, setEditingTransfer] = useState(null);
  const [viewingTransfer, setViewingTransfer] = useState(null);
  const [items, setItems] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const { message, user, permissions } = useAppContext();
  const [submitting, setSubmitting] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [fromWarehouse, setFromWarehouse] = useState(null);
  const [toWarehouse, setToWarehouse] = useState(null);
  const [newStatus, setNewStatus] = useState(null);

  const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  useEffect(() => {
    document.title = 'Chuyển kho';
  }, []);

  const {
    data: transfers = [],
    isLoading: transfersLoading,
    isFetching: transfersFetching,
    refetch: refetchTransfers,
  } = useQuery({
    queryKey: queryKeys.admin.transfers,
    queryFn: async () => {
      const response = await Warehouse.transferInventory();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: warehouses = [], isLoading: warehousesLoading } = useQuery({
    queryKey: queryKeys.admin.branches,
    queryFn: async () => {
      const response = await Branchs.getAll();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: inventory = [] } = useQuery({
    queryKey: queryKeys.admin.warehouses('all'),
    queryFn: async () => {
      const response = await Inventory.getAll();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const initialLoading = transfersLoading || warehousesLoading;

  const invalidateTransferCaches = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.transfers });
    queryClient.invalidateQueries({
      queryKey: queryKeys.admin.warehousesPrefix,
    });
    queryClient.invalidateQueries({
      queryKey: queryKeys.admin.dashboardPrefix,
    });
    queryClient.invalidateQueries({ queryKey: ['stock'] });
  };

  const handleAddTransfer = () => {
    setEditingTransfer(null);
    setItems([]);
    setSelectedProduct(null);
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleEditTransfer = (transfer) => {
    setEditingTransfer(transfer);
    setItems(transfer.items);
    setSelectedProduct(null);
    form.setFieldsValue({
      fromWarehouse: transfer.fromWarehouse,
      toWarehouse: transfer.toWarehouse,
      note: transfer.note,
    });
    setIsModalVisible(true);
  };

  const handleViewTransfer = (transfer) => {
    setViewingTransfer(transfer);
    setNewStatus(transfer.status); // Set initial status
    setIsViewModalVisible(true);
  };

  const handleUpdateStatus = async () => {
    if (!viewingTransfer || !newStatus) {
      message.error('Vui lòng chọn trạng thái');
      return;
    }

    setStatusLoading(true);

    try {
      const normalizedItems = viewingTransfer.items.map((item) => ({
        productId: item.productId._id,
        variantId: item.variantId._id,
        quantity: item.quantity,
        unit: item.unit,
      }));

      const updateData = {
        status: newStatus,
        approvedBy: user.name,
        approvedDate: dayjs().format('YYYY-MM-DD'),
        rejectNote: newStatus === 'rejected' ? rejectNote : null,
        items: normalizedItems,
        fromBranchId: viewingTransfer.fromBranchId._id,
        toBranchId: viewingTransfer.toBranchId._id,
      };
      await Warehouse.updateTransfer(viewingTransfer._id, updateData, user);
      setViewingTransfer({
        ...viewingTransfer,
        status: updateData.status,
        approvedBy: updateData.approvedBy,
        approvedDate: updateData.approvedDate,
        rejectNote: updateData.rejectNote,
      });

      message.success('Cập nhật trạng thái thành công');
      invalidateTransferCaches();
    } catch (error) {
      console.error('Error updating status:', error);
      message.error('Cập nhật trạng thái thất bại');
    } finally {
      setStatusLoading(false);
    }
  };

  const handlePrint = (transfer) => {
    const printContent = `
    <div style="padding: 20px; font-family: Arial, sans-serif;">
      <h2 style="text-align: center; color: #1890ff;">PHIẾU CHUYỂN KHO</h2>
      <div style="margin: 20px 0;">
        <p><strong>Mã phiếu:</strong> ${transfer._id}</p>
        <p><strong>Từ kho:</strong> ${transfer.fromBranchId.name}</p>
        <p><strong>Đến kho:</strong> ${transfer.toBranchId.name}</p>
        <p><strong>Ngày tạo:</strong> ${dayjs(transfer.createdAt).format('DD/MM/YYYY')}</p>
        <p><strong>Người tạo:</strong> ${transfer.createdBy.name}</p>
        <p><strong>Ghi chú:</strong> ${transfer.note || ''}</p>
      </div>
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background-color: #f0f0f0;">
            <th style="border: 1px solid #ddd; padding: 8px;">STT</th>
            <th style="border: 1px solid #ddd; padding: 8px;">Tên sản phẩm</th>
            <th style="border: 1px solid #ddd; padding: 8px;">Số lượng</th>
            <th style="border: 1px solid #ddd; padding: 8px;">Đơn vị</th>
          </tr>
        </thead>
        <tbody>
          ${transfer.items
            .map(
              (item, index) => `
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;">${index + 1}</td>
              <td style="border: 1px solid #ddd; padding: 8px;">${item.productId.name}</td>
              <td style="border: 1px solid #ddd; padding: 8px;">${item.quantity}</td>
              <td style="border: 1px solid #ddd; padding: 8px;">${item.unit || 'N/A'}</td>
            </tr>
          `,
            )
            .join('')}
        </tbody>
      </table>
      <div style="margin-top: 40px; display: flex; justify-content: space-between;">
        <div>
          <p><strong>Người giao hàng</strong></p>
          <p style="margin-top: 40px;">........................</p>
        </div>
        <div>
          <p><strong>Người nhận hàng</strong></p>
          <p style="margin-top: 40px;">........................</p>
        </div>
      </div>
    </div>
  `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
  };

  const handleSubmit = async (values) => {
    if (items.length === 0) {
      message.error('Vui lòng thêm ít nhất một sản phẩm');
      return;
    }

    setSubmitting(true);
    try {
      const newTransfer = {
        fromBranchId: values.fromWarehouse,
        toBranchId: values.toWarehouse,
        items: items,
        status: 'pending',
        note: values.note,
        totalItems: items.length,
      };

      if (editingTransfer) {
        // await Warehouse.updateTransfer(editingTransfer._id, newTransfer);
        // message.success('Cập nhật phiếu chuyển kho thành công');
      } else {
        await Warehouse.createTransfer(newTransfer);
        message.success('Tạo phiếu chuyển kho thành công');
      }

      setIsModalVisible(false);
      form.resetFields();
      setItems([]);
      setSelectedProduct(null);
      invalidateTransferCaches();
    } catch (error) {
      console.error('Error submitting transfer:', error);
      message.error('Có lỗi xảy ra khi xử lý phiếu chuyển kho');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddItem = async () => {
    try {
      const values = await form.validateFields([
        'productId',
        'variantId',
        'quantity',
      ]);

      if (!selectedProduct) {
        message.error('Vui lòng chọn sản phẩm');
        return;
      }

      const selectedVariant = selectedProduct.variants.find(
        (v) => v.variantId._id === values.variantId,
      );

      const newItem = {
        productId: values.productId,
        variantId: values.variantId,
        name: `${selectedProduct.product.name} - ${selectedVariant.variantId.name}`,
        quantity: values.quantity,
        unit: values.unit || selectedVariant.unit || 'cái',
      };

      setItems([...items, newItem]);

      form.setFieldsValue({
        productId: undefined,
        variantId: undefined,
        quantity: undefined,
        unit: undefined,
      });
      setSelectedProduct(null);

      message.success('Thêm sản phẩm thành công');
    } catch (error) {
      console.error('Validation failed:', error);
    }
  };

  const handleSelectProduct = (product) => {
    setSelectedProduct(product);
    form.setFieldsValue({
      productId: product._id,
      variantId: undefined,
    });
    setIsProductSearchVisible(false);
  };

  const getStatusSteps = (status) => {
    const steps = [
      { title: 'Tạo phiếu' },
      { title: 'Gửi yêu cầu' },
      { title: 'Duyệt phiếu' },
      { title: 'Vận chuyển' },
      { title: 'Đã nhận' },
    ];

    let current = 0;
    switch (status) {
      case 'pending':
        current = 1;
        break;
      case 'approved':
        current = 2;
        break;
      case 'in_transit':
        current = 3;
        break;
      case 'received':
        current = 4;
        break;
      default:
        break;
    }

    return { steps, current };
  };

  const columns = [
    {
      title: 'Từ kho',
      dataIndex: 'fromBranchId',
      key: 'fromBranchId',
      render: (text) => (
        <span className="text-[13.5px] font-medium text-[#111827]">
          {text?.name || '—'}
        </span>
      ),
    },
    {
      title: 'Đến kho',
      dataIndex: 'toBranchId',
      key: 'toBranchId',
      render: (text) => (
        <span className="text-[13.5px] font-medium text-[#111827]">
          {text?.name || '—'}
        </span>
      ),
    },
    {
      title: 'Số mặt hàng',
      dataIndex: 'totalItems',
      key: 'totalItems',
      align: 'center',
      render: (text) => <span className="adm-chip tabular-nums">{text || 0}</span>,
    },
    {
      title: 'Tình trạng',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const cfg = statusConfig[status] || { tone: 'slate', text: status };
        return (
          <span className={`adm-pill ${cfg.tone}`}>
            <span className="adm-pill-dot" />
            {cfg.text}
          </span>
        );
      },
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text) => (
        <span className="text-[13px] text-[#64748b] tabular-nums">
          {dayjs(text).format('DD/MM/YYYY')}
        </span>
      ),
    },
    {
      title: 'Người tạo',
      dataIndex: 'createdBy',
      key: 'createdBy',
      render: (text) => (
        <span className="text-[13px] text-[#334155]">{text?.name || '—'}</span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      align: 'center',
      width: 110,
      render: (_, record) => (
        <Button
          className="adm-btn-row"
          icon={<LuEye size={14} />}
          onClick={() => handleViewTransfer(record)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const allowedNextStatuses = {
    pending: ['pending', 'approved', 'rejected'],
    approved: ['in_transit'],
    in_transit: ['received'],
    received: [],
    rejected: [],
  };

  const statusOptions = [
    { value: 'pending', label: 'Chờ xử lý' },
    { value: 'in_transit', label: 'Đang vận chuyển' },
    { value: 'received', label: 'Đã nhận hàng' },
    { value: 'approved', label: 'Phê duyệt' },
    { value: 'rejected', label: 'Từ chối' },
  ];
  const statusConfig = {
    pending: { tone: 'amber', text: 'Chờ duyệt' },
    in_transit: { tone: 'violet', text: 'Đang vận chuyển' },
    approved: { tone: 'blue', text: 'Đã duyệt' },
    received: { tone: 'emerald', text: 'Hoàn tất' },
    rejected: { tone: 'rose', text: 'Từ chối' },
  };
  const availableOptions = statusOptions.filter((option) =>
    allowedNextStatuses[viewingTransfer?.status]?.includes(option.value),
  );

  const productInInventory = inventory.filter(
    (product) => product.branch?._id.toString() === fromWarehouse?.toString(),
  );

  if (initialLoading) {
    return (
      <div className="w-full h-[calc(100vh-60px)] flex justify-center items-center bg-white">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Chuyển kho</h1>
          <p className="adm-subtitle">
            Quản lý các phiếu luân chuyển hàng hóa giữa các chi nhánh
          </p>
        </div>

        <div className="adm-header-actions">
          <Button
            className="adm-btn-default"
            icon={
              <LuRefreshCw
                size={15}
                className={transfersFetching ? 'animate-spin' : ''}
              />
            }
            onClick={() => refetchTransfers()}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary"
            disabled={
              !hasPermission(permissions, Subjects.Transfer, Actions.Create)
            }
            icon={<LuPlus size={16} />}
            onClick={handleAddTransfer}
          >
            Tạo phiếu chuyển
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <Table
          className="adm-table"
          columns={columns}
          dataSource={transfers}
          loading={transfersFetching}
          rowKey="_id"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (t, range) => `${range[0]}–${range[1]} trong ${t} phiếu`,
          }}
          scroll={{ x: 860 }}
        />
      </div>

      <Modal
        className="adm-modal"
        title={
          editingTransfer ? 'Sửa phiếu chuyển kho' : 'Tạo phiếu chuyển kho'
        }
        open={isModalVisible}
        centered
        onCancel={() => (
          setIsModalVisible(false),
          form.resetFields(),
          setItems([]),
          setSelectedProduct(null),
          setFromWarehouse(null),
          setToWarehouse(null)
        )}
        footer={
          <>
            <Button
              className="adm-btn-default"
              style={{ height: 36 }}
              onClick={() => setIsModalVisible(false)}
            >
              Hủy
            </Button>
            <Button
              type="primary"
              className="adm-btn-primary"
              style={{ height: 36 }}
              htmlType="submit"
              loading={submitting}
              onClick={() => form.submit()}
            >
              {editingTransfer ? 'Cập nhật' : 'Tạo phiếu'}
            </Button>
          </>
        }
        width={780}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="Từ kho"
                name="fromWarehouse"
                rules={[{ required: true, message: 'Vui lòng chọn kho xuất' }]}
              >
                <Select
                  placeholder="Chọn kho xuất"
                  onChange={(value) => setFromWarehouse(value)}
                >
                  {warehouses.map((warehouse) => (
                    <Option key={warehouse._id} value={warehouse._id}>
                      {warehouse.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Đến kho"
                name="toWarehouse"
                rules={[{ required: true, message: 'Vui lòng chọn kho nhập' }]}
              >
                <Select
                  placeholder="Chọn kho nhập"
                  onChange={(value) => setToWarehouse(value)}
                >
                  {warehouses
                    .filter((w) => w._id !== fromWarehouse)
                    .map((warehouse) => (
                      <Option key={warehouse._id} value={warehouse._id}>
                        {warehouse.name}
                      </Option>
                    ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Divider>Thêm sản phẩm</Divider>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Sản phẩm" name="productId">
                {/* <Form.Item name="productId" style={{ display: 'none' }}>
                  <Input type="hidden" />
                </Form.Item>
                <Input
                  placeholder="Click để tìm kiếm sản phẩm"
                  readOnly
                  onClick={() => setIsProductSearchVisible(true)}
                  value={selectedProduct?.name || ''}
                  suffix={<SearchOutlined />}
                  style={{ cursor: 'pointer' }}
                /> */}
                <Select
                  showSearch
                  placeholder="Chọn sản phẩm"
                  disabled={!fromWarehouse}
                  onChange={(value) =>
                    setSelectedProduct(
                      inventory.find((p) => p.product._id === value),
                    )
                  }
                >
                  {productInInventory.map((p) => (
                    <Option key={p.product._id} value={p.product._id}>
                      {p.product.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="variantId" label="Biến thể">
                <Select placeholder="Chọn biến thể" disabled={!selectedProduct}>
                  {selectedProduct?.variants?.map((variant) => (
                    <Option
                      key={variant.variantId._id}
                      value={variant.variantId._id}
                    >
                      {variant.variantId.name} - Tồn {variant.stock}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={[16, 16]}>
            <Col span={8}>
              <Form.Item
                name="quantity"
                label="Số lượng"
                rules={[
                  {
                    type: 'number',
                    min: 1,
                    message: 'Số lượng phải lớn hơn 0',
                  },
                ]}
              >
                <InputNumber
                  placeholder="Nhập số lượng"
                  style={{ width: '100%' }}
                  min={1}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="unit" label="Đơn vị">
                <Input placeholder="Nhập đơn vị" />
              </Form.Item>
            </Col>
            <Col span={8} style={{ display: 'flex', alignItems: 'end' }}>
              <Form.Item>
                <Button
                  type="primary"
                  className="adm-btn-primary w-full"
                  icon={<LuPlus size={15} />}
                  onClick={handleAddItem}
                >
                  Thêm
                </Button>
              </Form.Item>
            </Col>
          </Row>

          <Divider>Danh sách sản phẩm đã chọn</Divider>

          {items.length > 0 ? (
            <Table
              dataSource={items}
              rowKey={(record, index) => index}
              pagination={false}
              size="small"
              columns={[
                {
                  title: 'STT',
                  width: 60,
                  render: (_, __, index) => index + 1,
                },
                {
                  title: 'Tên sản phẩm',
                  dataIndex: 'name',
                  key: 'name',
                },
                {
                  title: 'Số lượng',
                  dataIndex: 'quantity',
                  key: 'quantity',
                  width: 100,
                },
                {
                  title: 'Đơn vị',
                  dataIndex: 'unit',
                  key: 'unit',
                  width: 100,
                  render: (text) => text || 'N/A',
                },
                {
                  title: 'Thao tác',
                  key: 'action',
                  width: 100,
                  render: (_, __, index) => (
                    <Button
                      className="adm-btn-icon is-danger"
                      icon={<LuTrash2 size={14} />}
                      onClick={() => removeItem(index)}
                    />
                  ),
                },
              ]}
            />
          ) : (
            <div className="text-center py-8 text-gray-500">
              Chưa có sản phẩm nào được thêm
            </div>
          )}

          <Divider />

          <Form.Item label="Ghi chú" name="note">
            <TextArea rows={3} placeholder="Nhập ghi chú (nếu có)" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        className="adm-modal"
        title="Chi tiết phiếu chuyển kho"
        open={isViewModalVisible}
        centered
        onCancel={() => setIsViewModalVisible(false)}
        footer={[
          <Button
            key="close"
            className="adm-btn-default"
            style={{ height: 36 }}
            onClick={() => setIsViewModalVisible(false)}
          >
            Đóng
          </Button>,
          viewingTransfer?.status === 'approved' ||
          viewingTransfer?.status === 'completed' ? (
            <Button
              key="print"
              type="primary"
              className="adm-btn-primary"
              style={{ height: 36 }}
              icon={<LuPrinter size={15} />}
              onClick={() => handlePrint(viewingTransfer)}
            >
              In phiếu
            </Button>
          ) : null,
        ]}
        width={780}
      >
        {viewingTransfer && (
          <div>
            <Steps
              current={getStatusSteps(viewingTransfer.status).current}
              items={getStatusSteps(viewingTransfer.status).steps}
              className="mb-10!"
            />

            <Descriptions bordered column={2}>
              <Descriptions.Item label="Trạng thái" span={2}>
                <Typography.Text className="flex! flex-row! gap-5!  w-[100px]!">
                  <div>{statusConfig[viewingTransfer.status].text}</div>
                </Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label="Từ kho">
                {viewingTransfer.fromBranchId.name}
              </Descriptions.Item>
              <Descriptions.Item label="Đến kho">
                {viewingTransfer.toBranchId.name}
              </Descriptions.Item>
              <Descriptions.Item label="Ngày tạo">
                {dayjs(viewingTransfer.createdAt).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
              <Descriptions.Item label="Người tạo" span={2}>
                {viewingTransfer.createdBy.name}
              </Descriptions.Item>
              {viewingTransfer.approvedBy && (
                <>
                  <Descriptions.Item label="Ngày duyệt">
                    {viewingTransfer.approvedDate}
                  </Descriptions.Item>
                  <Descriptions.Item label="Người duyệt">
                    {viewingTransfer.approvedBy}
                  </Descriptions.Item>
                </>
              )}
              <Descriptions.Item label="Ghi chú" span={2}>
                {viewingTransfer.note || 'Không có ghi chú'}
              </Descriptions.Item>
            </Descriptions>

            <Divider>Cập nhật trạng thái</Divider>
            <div className="mb-4">
              <Row gutter={16} align="middle">
                <Col span={8}>
                  <Text strong>Trạng thái hiện tại:</Text>
                </Col>
                <Col span={16}>
                  <Text className="flex! flex-row! gap-5!">
                    <div>{statusConfig[viewingTransfer.status].text}</div>
                  </Text>
                </Col>
              </Row>

              <Row gutter={16} align="middle" className="mt-3">
                <Col span={8}>
                  <Text strong>Cập nhật trạng thái:</Text>
                </Col>
                <Col span={10}>
                  <Select
                    style={{ width: '100%' }}
                    value={newStatus}
                    onChange={(value) => setNewStatus(value)}
                    placeholder="Chọn trạng thái mới"
                  >
                    {availableOptions.map((option) => (
                      <Option
                        disabled={option.value === 'pending'}
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </Option>
                    ))}
                  </Select>
                </Col>
                <Col span={6}>
                  <Button
                    type="primary"
                    className="adm-btn-primary"
                    style={{ height: 34 }}
                    icon={<LuCheck size={14} />}
                    loading={statusLoading}
                    onClick={handleUpdateStatus}
                    disabled={
                      newStatus === viewingTransfer.status ||
                      !hasPermission(
                        permissions,
                        Subjects.Transfer,
                        Actions.Update,
                      )
                    }
                  >
                    Cập nhật
                  </Button>
                </Col>
              </Row>
              {newStatus === 'rejected' ? (
                <Row gutter={10} className="mt-3">
                  <Col span={8}>
                    <Text strong>Lý do từ chối:</Text>
                  </Col>
                  <Col span={10}>
                    <Input.TextArea
                      className="w-full!"
                      rows={3}
                      placeholder="Nhập lý do từ chối"
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                    />
                    {!rejectNote.trim() && (
                      <Text type="danger">Vui lòng nhập lý do từ chối</Text>
                    )}
                  </Col>
                </Row>
              ) : null}

              {viewingTransfer.status === 'rejected' &&
              viewingTransfer.rejectNote ? (
                <Row gutter={16} className="mt-3">
                  <Col span={8}>
                    <Text strong>Lý do từ chối:</Text>
                  </Col>
                  <Col span={16}>
                    <div className="p-3 bg-red-50 border border-red-200 rounded">
                      <Text type="danger">{viewingTransfer.rejectNote}</Text>
                    </div>
                  </Col>
                </Row>
              ) : null}
            </div>

            <Divider>Danh sách sản phẩm</Divider>

            <Table
              dataSource={viewingTransfer.items}
              rowKey="_id"
              pagination={false}
              size="small"
              columns={[
                {
                  title: 'STT',
                  width: 60,
                  render: (_, __, index) => index + 1,
                },
                {
                  title: 'Tên sản phẩm',
                  dataIndex: 'productId',
                  key: 'productId',
                  render: (productId) => productId.name,
                },
                {
                  title: 'Số lượng',
                  dataIndex: 'quantity',
                  key: 'quantity',
                  width: 100,
                  align: 'center',
                },
                {
                  title: 'Đơn vị',
                  dataIndex: 'unit',
                  key: 'unit',
                  width: 100,
                  align: 'center',
                  render: (text) => text || 'N/A',
                },
              ]}
            />
          </div>
        )}
      </Modal>

      {/* <ModalSearchProduct
        productSearchVisible={isProductSearchVisible}
        setProductSearchVisible={setIsProductSearchVisible}
        handleSelectProduct={handleSelectProduct}
        products={products}
        filteredProducts={filteredProducts}
      /> */}
    </div>
  );
};

export default WarehouseTransferManagement;
