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
  Steps,
  Row,
  Col,
  Spin,
} from 'antd';
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineEye,
  HiOutlinePrinter,
  HiOutlineCheck,
  HiOutlineArrowPath,
  HiOutlineArrowsRightLeft,
  HiOutlineCube,
  HiOutlineAdjustmentsHorizontal,
  HiOutlineDocumentText,
  HiOutlineChevronDown,
} from 'react-icons/hi2';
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
          icon={<HiOutlineEye size={15} />}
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
              <HiOutlineArrowPath
                size={16}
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
            icon={<HiOutlinePlus size={17} />}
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
        className="adm-modal is-subtle-body"
        title={
          editingTransfer ? 'Sửa phiếu chuyển kho' : 'Tạo phiếu chuyển kho'
        }
        open={isModalVisible}
        centered
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
          setItems([]);
          setSelectedProduct(null);
          setFromWarehouse(null);
          setToWarehouse(null);
        }}
        footer={[
          <Button
            key="cancel"
            className="adm-btn-default"
            style={{ height: 36 }}
            onClick={() => {
              setIsModalVisible(false);
              form.resetFields();
              setItems([]);
              setSelectedProduct(null);
              setFromWarehouse(null);
              setToWarehouse(null);
            }}
          >
            Hủy
          </Button>,
          <Button
            key="submit"
            type="primary"
            className="adm-btn-primary"
            style={{ height: 36 }}
            loading={submitting}
            onClick={() => form.submit()}
          >
            {editingTransfer ? 'Lưu thay đổi' : 'Tạo phiếu'}
          </Button>,
        ]}
        width={800}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <div className="adm-modal-stack">
            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineArrowsRightLeft size={17} />
                  Kho xuất & Kho nhập
                </span>
              </div>
              <Row gutter={14}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label="Từ kho"
                    name="fromWarehouse"
                    className="mb-0!"
                    rules={[
                      { required: true, message: 'Vui lòng chọn kho xuất' },
                    ]}
                  >
                    <Select
                      placeholder="Chọn kho xuất"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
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
                <Col xs={24} sm={12}>
                  <Form.Item
                    label="Đến kho"
                    name="toWarehouse"
                    className="mb-0!"
                    rules={[
                      { required: true, message: 'Vui lòng chọn kho nhập' },
                    ]}
                  >
                    <Select
                      placeholder="Chọn kho nhập"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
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
            </div>

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineCube size={17} />
                  Thêm sản phẩm vào phiếu
                </span>
              </div>
              <Row gutter={14}>
                <Col xs={24} sm={12}>
                  <Form.Item label="Sản phẩm" name="productId">
                    <Select
                      showSearch
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      placeholder={
                        fromWarehouse
                          ? 'Chọn sản phẩm trong kho xuất'
                          : 'Chọn kho xuất trước'
                      }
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
                <Col xs={24} sm={12}>
                  <Form.Item name="variantId" label="Phiên bản">
                    <Select
                      placeholder="Chọn phiên bản"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      disabled={!selectedProduct}
                    >
                      {selectedProduct?.variants?.map((variant) => (
                        <Option
                          key={variant.variantId._id}
                          value={variant.variantId._id}
                        >
                          {variant.variantId.name} — Tồn {variant.stock}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={14} align="bottom">
                <Col xs={24} sm={9}>
                  <Form.Item
                    name="quantity"
                    label="Số lượng"
                    className="mb-0!"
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
                <Col xs={24} sm={9}>
                  <Form.Item name="unit" label="Đơn vị" className="mb-0!">
                    <Input placeholder="VD: cái, hộp..." />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={6}>
                  <Button
                    type="primary"
                    className="adm-btn-primary w-full"
                    icon={<HiOutlinePlus size={16} />}
                    onClick={handleAddItem}
                  >
                    Thêm vào phiếu
                  </Button>
                </Col>
              </Row>
            </div>

            <div className="adm-modal-section is-flush">
              <div className="adm-modal-section-head">
                <div className="adm-modal-section-title">
                  <span className="adm-modal-section-title-left">
                    <HiOutlineCube size={17} />
                    Danh sách sản phẩm ({items.length})
                  </span>
                </div>
              </div>
              {items.length > 0 ? (
                <Table
                  className="adm-table is-compact"
                  dataSource={items}
                  rowKey={(record, index) => index}
                  pagination={false}
                  columns={[
                    {
                      title: '#',
                      width: 50,
                      align: 'center',
                      render: (_, __, index) => (
                        <span className="text-[12.5px] text-[#64748b] tabular-nums">
                          {index + 1}
                        </span>
                      ),
                    },
                    {
                      title: 'Sản phẩm',
                      dataIndex: 'name',
                      key: 'name',
                      render: (text) => (
                        <span className="text-[13px] font-medium text-[#111827]">
                          {text}
                        </span>
                      ),
                    },
                    {
                      title: 'Số lượng',
                      dataIndex: 'quantity',
                      key: 'quantity',
                      width: 96,
                      align: 'center',
                      render: (qty) => (
                        <span className="adm-chip tabular-nums">{qty}</span>
                      ),
                    },
                    {
                      title: 'Đơn vị',
                      dataIndex: 'unit',
                      key: 'unit',
                      width: 90,
                      align: 'center',
                      render: (text) => (
                        <span className="text-[13px] text-[#475569]">
                          {text || 'cái'}
                        </span>
                      ),
                    },
                    {
                      title: '',
                      key: 'action',
                      width: 56,
                      align: 'center',
                      render: (_, __, index) => (
                        <Button
                          className="adm-btn-icon is-danger"
                          icon={<HiOutlineTrash size={15} />}
                          onClick={() => removeItem(index)}
                        />
                      ),
                    },
                  ]}
                />
              ) : (
                <div className="py-24 px-16 text-center text-[13px] text-[#94a3b8]">
                  Chưa có sản phẩm nào trong phiếu chuyển kho.
                </div>
              )}
            </div>

            <div className="adm-modal-section">
              <Form.Item label="Ghi chú" name="note" className="mb-0!">
                <TextArea rows={2} placeholder="Nhập ghi chú (nếu có)..." />
              </Form.Item>
            </div>
          </div>
        </Form>
      </Modal>

      <Modal
        className="adm-modal is-subtle-body"
        title={
          <div className="flex items-center gap-10 flex-wrap">
            <span>Chi tiết phiếu chuyển kho</span>
            {viewingTransfer && (
              <span
                className={`adm-pill ${statusConfig[viewingTransfer.status]?.tone || 'slate'}`}
              >
                <span className="adm-pill-dot" />
                {statusConfig[viewingTransfer.status]?.text ||
                  viewingTransfer.status}
              </span>
            )}
          </div>
        }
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
              icon={<HiOutlinePrinter size={16} />}
              onClick={() => handlePrint(viewingTransfer)}
            >
              In phiếu
            </Button>
          ) : null,
        ]}
        width={780}
      >
        {viewingTransfer && (
          <div className="adm-modal-stack">
            <div className="adm-modal-section">
              <Steps
                size="small"
                current={getStatusSteps(viewingTransfer.status).current}
                items={getStatusSteps(viewingTransfer.status).steps}
              />
            </div>

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineDocumentText size={17} />
                  Thông tin phiếu chuyển
                </span>
              </div>
              <Row gutter={24}>
                <Col xs={24} sm={12}>
                  <div className="adm-kv-list">
                    <div className="adm-kv-row">
                      <span className="adm-kv-label">Từ kho</span>
                      <span className="adm-kv-val">
                        {viewingTransfer.fromBranchId?.name || '—'}
                      </span>
                    </div>
                    <div className="adm-kv-row">
                      <span className="adm-kv-label">Đến kho</span>
                      <span className="adm-kv-val">
                        {viewingTransfer.toBranchId?.name || '—'}
                      </span>
                    </div>
                    <div className="adm-kv-row">
                      <span className="adm-kv-label">Ngày tạo</span>
                      <span className="adm-kv-val tabular-nums">
                        {dayjs(viewingTransfer.createdAt).format(
                          'DD/MM/YYYY HH:mm',
                        )}
                      </span>
                    </div>
                  </div>
                </Col>
                <Col xs={24} sm={12}>
                  <div className="adm-kv-list">
                    <div className="adm-kv-row">
                      <span className="adm-kv-label">Người tạo</span>
                      <span className="adm-kv-val">
                        {viewingTransfer.createdBy?.name || '—'}
                      </span>
                    </div>
                    {viewingTransfer.approvedBy && (
                      <>
                        <div className="adm-kv-row">
                          <span className="adm-kv-label">Người duyệt</span>
                          <span className="adm-kv-val">
                            {viewingTransfer.approvedBy}
                          </span>
                        </div>
                        <div className="adm-kv-row">
                          <span className="adm-kv-label">Ngày duyệt</span>
                          <span className="adm-kv-val tabular-nums">
                            {viewingTransfer.approvedDate}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="adm-kv-row">
                      <span className="adm-kv-label">Ghi chú</span>
                      <span className="adm-kv-val font-normal text-[#475569]">
                        {viewingTransfer.note || 'Không có ghi chú'}
                      </span>
                    </div>
                  </div>
                </Col>
              </Row>

              {viewingTransfer.status === 'rejected' &&
                viewingTransfer.rejectNote && (
                  <div className="mt-12 p-12 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-[13px] text-[#b91c1c]">
                    <strong>Lý do từ chối:</strong>{' '}
                    {viewingTransfer.rejectNote}
                  </div>
                )}
            </div>

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineAdjustmentsHorizontal size={17} />
                  Xử lý trạng thái phiếu
                </span>
              </div>

              <Row gutter={12} align="middle">
                <Col xs={24} sm={17}>
                  <Select
                    style={{ width: '100%' }}
                    value={newStatus}
                    onChange={(value) => setNewStatus(value)}
                    placeholder="Chọn trạng thái mới"
                    suffixIcon={<HiOutlineChevronDown size={15} />}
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
                <Col xs={24} sm={7}>
                  <Button
                    type="primary"
                    className="adm-btn-primary w-full"
                    icon={<HiOutlineCheck size={15} />}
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

              {newStatus === 'rejected' && (
                <div className="mt-12">
                  <div className="text-[12.5px] font-medium text-[#374151] mb-6">
                    Lý do từ chối <span className="text-[#cb1c22]">*</span>
                  </div>
                  <Input.TextArea
                    rows={2}
                    placeholder="Nhập lý do từ chối phiếu chuyển kho..."
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                  />
                  {!rejectNote.trim() && (
                    <div className="text-[12px] text-[#dc2626] mt-4">
                      Vui lòng nhập lý do từ chối
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="adm-modal-section is-flush">
              <div className="adm-modal-section-head">
                <div className="adm-modal-section-title">
                  <span className="adm-modal-section-title-left">
                    <HiOutlineCube size={17} />
                    Danh sách sản phẩm ({viewingTransfer.items?.length || 0})
                  </span>
                </div>
              </div>
              <Table
                className="adm-table is-compact"
                dataSource={viewingTransfer.items}
                rowKey="_id"
                pagination={false}
                columns={[
                  {
                    title: '#',
                    width: 50,
                    align: 'center',
                    render: (_, __, index) => (
                      <span className="text-[12.5px] text-[#64748b] tabular-nums">
                        {index + 1}
                      </span>
                    ),
                  },
                  {
                    title: 'Sản phẩm',
                    dataIndex: 'productId',
                    key: 'productId',
                    render: (productId) => (
                      <span className="text-[13px] font-medium text-[#111827]">
                        {productId?.name || '—'}
                      </span>
                    ),
                  },
                  {
                    title: 'Số lượng',
                    dataIndex: 'quantity',
                    key: 'quantity',
                    width: 100,
                    align: 'center',
                    render: (qty) => (
                      <span className="adm-chip tabular-nums">{qty}</span>
                    ),
                  },
                  {
                    title: 'Đơn vị',
                    dataIndex: 'unit',
                    key: 'unit',
                    width: 100,
                    align: 'center',
                    render: (text) => (
                      <span className="text-[13px] text-[#475569]">
                        {text || 'cái'}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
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
