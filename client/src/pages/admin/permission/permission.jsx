import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Table,
  Button,
  Row,
  Col,
  Input,
  Tooltip,
  Modal,
  Empty,
  Form,
  Select,
  Switch,
  Spin,
} from 'antd';
import {
  HiOutlineTrash,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineArrowPath,
  HiOutlineMagnifyingGlass,
  HiOutlineEye,
  HiOutlineXMark,
  HiOutlineChevronDown,
} from 'react-icons/hi2';
import {
  callFetchPermission,
  callDeletePermission,
  callUpdatePermission,
  callCreatePermission,
} from '@/services/apis';
import { useAppContext } from '@/contexts';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { TextArea } = Input;

const ACTION_TONE = {
  create: 'emerald',
  update: 'blue',
  delete: 'rose',
  read: 'violet',
};

const PermissionsManagement = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [openModal, setOpenModal] = useState(false);
  const [dataInit, setDataInit] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [deleteTargetIds, setDeleteTargetIds] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [openModalDelete, setOpenModalDelete] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [selectedPermission, setSelectedPermission] = useState(null);
  const [filters, setFilters] = useState({
    module: undefined,
    action: undefined,
    status: undefined,
  });
  const { message } = useAppContext();

  useEffect(() => {
    document.title = 'Quản lý quyền hạn';
  }, []);

  const {
    data: permissions = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.permissions,
    queryFn: async () => {
      const response = await callFetchPermission();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const openDeleteConfirm = (ids) => {
    setDeleteTargetIds(ids);
    setOpenModalDelete(true);
  };

  const handleBulkDelete = async () => {
    if (deleteTargetIds.length === 0) return;
    try {
      setSubmitting(true);
      await Promise.all(deleteTargetIds.map((id) => callDeletePermission(id)));
      message.success(`Đã xóa ${deleteTargetIds.length} quyền hạn`);
      setSelectedRowKeys((prev) =>
        prev.filter((id) => !deleteTargetIds.includes(id)),
      );
      setDeleteTargetIds([]);
      setOpenModalDelete(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.permissions });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles });
    } catch (error) {
      console.error('Failed to delete permissions:', error);
      message.error('Xóa quyền thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const clearAllFilters = () => {
    setSearchText('');
    setFilters({
      module: undefined,
      action: undefined,
      status: undefined,
    });
  };

  const hasActiveFilters = Boolean(
    searchText ||
      filters.module ||
      filters.action ||
      filters.status !== undefined,
  );

  useEffect(() => {
    if (dataInit?._id) {
      form.setFieldsValue({
        _id: dataInit._id,
        name: dataInit.name,
        action: dataInit.action,
        module: dataInit.module,
        description: dataInit.description,
        isActive: dataInit.isActive,
      });
    } else {
      form.resetFields();
    }
  }, [dataInit, form]);

  const filteredPermissions = permissions.filter((permission) => {
    const q = searchText.trim().toLowerCase();
    const matchesSearch = q
      ? permission.name?.toLowerCase().includes(q) ||
        permission.description?.toLowerCase().includes(q) ||
        permission.module?.toLowerCase().includes(q) ||
        permission.action?.toLowerCase().includes(q)
      : true;

    const matchesModule = filters.module
      ? permission.module?.toLowerCase() === filters.module.toLowerCase()
      : true;

    const matchesAction = filters.action
      ? permission.action?.toLowerCase() === filters.action.toLowerCase()
      : true;

    const matchesStatus =
      filters.status !== undefined
        ? permission.isActive === filters.status
        : true;

    return matchesSearch && matchesModule && matchesAction && matchesStatus;
  });

  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      if (dataInit) {
        await callUpdatePermission({
          _id: dataInit._id,
          name: values.name,
          action: values.action,
          module: values.module,
          description: values.description,
          isActive: values.isActive,
        });
        message.success('Cập nhật quyền hạn thành công');
      } else {
        await callCreatePermission({
          name: values.name,
          description: values.description,
          action: values.action,
          module: values.module,
          isActive: values.isActive ?? true,
        });
        message.success('Tạo quyền hạn mới thành công');
      }

      handleCancel();
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.permissions });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles });
    } catch (error) {
      console.error('Failed to save permission:', error);
      message.error('Lưu quyền hạn thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    setOpenModal(false);
    setDataInit(null);
  };

  const moduleOptions = [
    { label: 'Sản phẩm', value: 'product' },
    { label: 'Danh mục', value: 'category' },
    { label: 'Đơn hàng', value: 'order' },
    { label: 'Người dùng', value: 'user' },
    { label: 'Vai trò', value: 'role' },
    { label: 'Quyền', value: 'permission' },
    { label: 'Kho', value: 'inventory' },
    { label: 'Banner', value: 'banner' },
    { label: 'Thanh toán', value: 'payment' },
    { label: 'Khuyến mãi', value: 'promotion' },
    { label: 'Chi nhánh', value: 'branch' },
    { label: 'Thương hiệu', value: 'brand' },
    { label: 'Chuyển kho', value: 'transfer' },
    { label: 'Quyền lợi', value: 'benefit' },
    { label: 'Xuất nhập kho', value: 'stockmovement' },
  ];

  const actionOptions = [
    { label: 'Xem (read)', value: 'read' },
    { label: 'Tạo (create)', value: 'create' },
    { label: 'Cập nhật (update)', value: 'update' },
    { label: 'Xóa (delete)', value: 'delete' },
  ];

  const statusOptions = [
    { label: 'Hoạt động', value: true },
    { label: 'Ngưng hoạt động', value: false },
  ];

  const columns = [
    {
      title: 'Tên quyền',
      dataIndex: 'name',
      key: 'name',
      width: 220,
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      render: (text) => <span className="adm-chip mono">{text}</span>,
    },
    {
      title: 'Thao tác',
      dataIndex: 'action',
      key: 'action',
      width: 110,
      sorter: (a, b) => (a.action || '').localeCompare(b.action || ''),
      render: (text) => (
        <span className={`adm-pill ${ACTION_TONE[text] || 'slate'}`}>
          {text}
        </span>
      ),
    },
    {
      title: 'Phân hệ',
      dataIndex: 'module',
      key: 'module',
      width: 140,
      sorter: (a, b) => (a.module || '').localeCompare(b.module || ''),
      render: (text) => <span className="adm-chip mono">{text}</span>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (text) =>
        text ? (
          <Tooltip title={text.length > 90 ? text : undefined}>
            <span className="text-[13px] text-[#475569] line-clamp-2">
              {text}
            </span>
          </Tooltip>
        ) : (
          <span className="text-[13px] text-[#94a3b8]">Chưa có mô tả</span>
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
          {isActive ? 'Hoạt động' : 'Tạm ngưng'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'center',
      width: 155,
      render: (_, record) => (
        <div className="inline-flex items-center gap-6">
          <Tooltip title="Xem chi tiết">
            <Button
              className="adm-btn-icon"
              icon={<HiOutlineEye size={16} />}
              onClick={() => {
                setSelectedPermission(record);
                setPreviewVisible(true);
              }}
            />
          </Tooltip>
          <Button
            className="adm-btn-row"
            icon={<HiOutlinePencilSquare size={14} />}
            onClick={() => {
              setDataInit(record);
              setOpenModal(true);
            }}
          >
            Sửa
          </Button>
          <Tooltip title="Xóa">
            <Button
              className="adm-btn-icon is-danger"
              icon={<HiOutlineTrash size={16} />}
              onClick={() => openDeleteConfirm([record._id])}
            />
          </Tooltip>
        </div>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="w-full h-[calc(100vh-140px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <Modal
        className="adm-modal"
        title="Xóa quyền hạn"
        open={openModalDelete}
        onCancel={() => setOpenModalDelete(false)}
        onOk={handleBulkDelete}
        confirmLoading={submitting}
        okText="Xóa"
        cancelText="Hủy"
        okButtonProps={{ className: 'adm-btn-danger' }}
        cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
        centered
      >
        <p className="text-[13.5px] text-[#475569] m-0">
          Bạn có chắc chắn muốn xóa{' '}
          <strong className="text-[#111827]">{deleteTargetIds.length}</strong>{' '}
          quyền đã chọn?
        </p>
      </Modal>

      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Quyền hạn hệ thống</h1>
          <p className="adm-subtitle">
            Danh mục các quyền thao tác theo từng phân hệ chức năng
          </p>
        </div>
        <div className="adm-header-actions">
          <Button
            className="adm-btn-default"
            icon={
              <HiOutlineArrowPath
                size={16}
                className={isFetching ? 'animate-spin' : ''}
              />
            }
            onClick={() => refetch()}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary"
            icon={<HiOutlinePlus size={17} />}
            onClick={() => {
              setDataInit(null);
              setOpenModal(true);
            }}
          >
            Tạo quyền mới
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm tên quyền, phân hệ, mô tả..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />

            <Select
              showSearch
              placeholder="Phân hệ"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="adm-select"
              value={filters.module}
              onChange={(value) => setFilters({ ...filters, module: value })}
              allowClear
            >
              {moduleOptions.map((option) => (
                <Select.Option key={option.value} value={option.value}>
                  {option.label}
                </Select.Option>
              ))}
            </Select>

            <Select
              placeholder="Thao tác"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="adm-select"
              style={{ minWidth: 135 }}
              value={filters.action}
              onChange={(value) => setFilters({ ...filters, action: value })}
              allowClear
            >
              {actionOptions.map((option) => (
                <Select.Option key={option.value} value={option.value}>
                  {option.label}
                </Select.Option>
              ))}
            </Select>

            <Select
              placeholder="Trạng thái"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="adm-select"
              style={{ minWidth: 135 }}
              value={filters.status}
              onChange={(value) => setFilters({ ...filters, status: value })}
              allowClear
            >
              {statusOptions.map((option) => (
                <Select.Option
                  key={String(option.value)}
                  value={option.value}
                >
                  {option.label}
                </Select.Option>
              ))}
            </Select>
          </div>

          <div className="adm-toolbar-right">
            {hasActiveFilters && (
              <Button
                type="text"
                className="adm-btn-clear"
                icon={<HiOutlineXMark size={15} />}
                onClick={clearAllFilters}
              >
                Xóa lọc
              </Button>
            )}
            <span className="adm-result-count">
              Hiển thị <strong>{filteredPermissions.length}</strong> /{' '}
              {permissions.length} quyền
            </span>
          </div>
        </div>

        {selectedRowKeys.length > 0 && (
          <div className="adm-bulk-bar">
            <span>
              Đã chọn <strong>{selectedRowKeys.length}</strong> quyền
            </span>
            <div className="flex items-center gap-8">
              <Button size="small" onClick={() => setSelectedRowKeys([])}>
                Bỏ chọn
              </Button>
              <Button
                size="small"
                danger
                type="primary"
                icon={<HiOutlineTrash size={14} />}
                onClick={() => openDeleteConfirm(selectedRowKeys)}
              >
                Xóa đã chọn
              </Button>
            </div>
          </div>
        )}

        <Table
          className="adm-table"
          rowKey={(record) => record._id}
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
          dataSource={filteredPermissions}
          columns={columns}
          pagination={{
            defaultPageSize: 10,
            showSizeChanger: true,
          }}
          scroll={{ x: 900 }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy quyền hạn nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </div>

      {/* Preview Modal */}
      <Modal
        className="adm-modal is-subtle-body"
        title={selectedPermission?.name || 'Chi tiết quyền hạn'}
        open={previewVisible}
        onCancel={() => setPreviewVisible(false)}
        centered
        footer={[
          <Button
            key="back"
            className="adm-btn-default"
            style={{ height: 36 }}
            onClick={() => setPreviewVisible(false)}
          >
            Đóng
          </Button>,
          <Button
            key="edit"
            type="primary"
            className="adm-btn-primary"
            style={{ height: 36 }}
            onClick={() => {
              setDataInit(selectedPermission);
              setOpenModal(true);
              setPreviewVisible(false);
            }}
          >
            Chỉnh sửa
          </Button>,
        ]}
        width={520}
      >
        {selectedPermission && (
          <div className="adm-modal-stack">
            <div className="adm-modal-section">
              <div className="adm-kv-list">
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Tên quyền</span>
                  <span className="adm-kv-val">
                    <span className="adm-chip mono">
                      {selectedPermission.name}
                    </span>
                  </span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Thao tác</span>
                  <span className="adm-kv-val">
                    <span
                      className={`adm-pill ${ACTION_TONE[selectedPermission.action] || 'slate'}`}
                    >
                      {selectedPermission.action}
                    </span>
                  </span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Phân hệ</span>
                  <span className="adm-kv-val">
                    <span className="adm-chip mono">
                      {selectedPermission.module}
                    </span>
                  </span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Trạng thái</span>
                  <span className="adm-kv-val">
                    <span
                      className={`adm-pill ${selectedPermission.isActive ? 'emerald' : 'slate'}`}
                    >
                      <span className="adm-pill-dot" />
                      {selectedPermission.isActive ? 'Hoạt động' : 'Tạm ngưng'}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="adm-modal-section">
              <div className="text-[12.5px] font-medium text-[#64748b] mb-6">
                Mô tả
              </div>
              <p className="m-0 text-[13.5px] text-[#334155] leading-relaxed">
                {selectedPermission.description || 'Chưa có mô tả.'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        className="adm-modal is-subtle-body"
        title={dataInit ? 'Cập nhật quyền hạn' : 'Tạo quyền hạn mới'}
        open={openModal}
        onCancel={handleCancel}
        centered
        footer={[
          <Button
            key="cancel"
            className="adm-btn-default"
            style={{ height: 36 }}
            onClick={handleCancel}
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
            {dataInit ? 'Lưu thay đổi' : 'Tạo mới'}
          </Button>,
        ]}
        width={580}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          autoComplete="off"
          initialValues={{ isActive: true }}
        >
          <div className="adm-modal-section">
            <Form.Item
              label="Tên quyền"
              name="name"
              rules={[{ required: true, message: 'Vui lòng nhập tên quyền' }]}
            >
              <Input placeholder="VD: product.create" />
            </Form.Item>

            <Row gutter={14} align="middle">
              <Col xs={24} sm={9}>
                <Form.Item
                  label="Thao tác"
                  name="action"
                  rules={[
                    { required: true, message: 'Vui lòng chọn thao tác' },
                  ]}
                >
                  <Select
                    placeholder="Chọn thao tác"
                    suffixIcon={<HiOutlineChevronDown size={15} />}
                  >
                    {actionOptions.map((option) => (
                      <Select.Option key={option.value} value={option.value}>
                        {option.label}
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={9}>
                <Form.Item
                  label="Phân hệ"
                  name="module"
                  rules={[{ required: true, message: 'Vui lòng chọn phân hệ' }]}
                >
                  <Select
                    showSearch
                    placeholder="Chọn phân hệ"
                    suffixIcon={<HiOutlineChevronDown size={15} />}
                  >
                    {moduleOptions.map((option) => (
                      <Select.Option key={option.value} value={option.value}>
                        {option.label}
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={6}>
                <Form.Item
                  label="Trạng thái"
                  name="isActive"
                  valuePropName="checked"
                >
                  <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              label="Mô tả"
              name="description"
              rules={[{ required: true, message: 'Vui lòng nhập mô tả' }]}
              className="mb-0!"
            >
              <TextArea rows={3} placeholder="Mô tả chi tiết quyền hạn" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default PermissionsManagement;
