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
  Checkbox,
  Collapse,
  Divider,
} from 'antd';
import {
  LuTrash2,
  LuPencil,
  LuPlus,
  LuRefreshCw,
  LuSearch,
  LuEye,
} from 'react-icons/lu';
import {
  callFetchRoles,
  callDeleteRole,
  callUpdateRole,
  callCreateRole,
  callFetchPermission,
  callFetchUsers,
} from '@/services/apis';
import { useAppContext } from '@/contexts';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const RoleManagement = () => {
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
  const [selectedRole, setSelectedRole] = useState(null);
  const { message } = useAppContext();

  const {
    data: roles = [],
    isLoading: rolesLoading,
    isFetching: rolesFetching,
    refetch: refetchRoles,
  } = useQuery({
    queryKey: queryKeys.admin.roles,
    queryFn: async () => {
      const response = await callFetchRoles();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const {
    data: permissions = [],
    isLoading: permissionsLoading,
    refetch: refetchPermissions,
  } = useQuery({
    queryKey: queryKeys.admin.permissions,
    queryFn: async () => {
      const response = await callFetchPermission();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: users = [] } = useQuery({
    queryKey: queryKeys.admin.users(),
    queryFn: async () => {
      const response = await callFetchUsers();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    document.title = 'Quản lý vai trò';
  }, []);

  const groupPermissionsByModule = () => {
    const grouped = {};
    permissions.forEach((permission) => {
      let module = permission.module;
      if (!module && permission.name) {
        const parts = permission.name.split('.');
        module = parts.length > 1 ? parts[0] : 'Khác';
      }
      if (!module) module = 'Khác';
      if (!grouped[module]) grouped[module] = [];
      grouped[module].push(permission);
    });
    return grouped;
  };

  const openDeleteConfirm = (ids) => {
    setDeleteTargetIds(ids);
    setOpenModalDelete(true);
  };

  const handleBulkDelete = async () => {
    if (deleteTargetIds.length === 0) return;
    try {
      const rolesWithUsers = deleteTargetIds.filter((roleId) =>
        users.some((u) => u.roleId === roleId || u.role?._id === roleId),
      );
      if (rolesWithUsers.length > 0) {
        message.error('Không thể xóa vai trò đang được gán cho người dùng');
        return;
      }

      setSubmitting(true);
      await Promise.all(deleteTargetIds.map((id) => callDeleteRole(id)));
      message.success(`Đã xóa ${deleteTargetIds.length} vai trò`);
      setSelectedRowKeys((prev) =>
        prev.filter((id) => !deleteTargetIds.includes(id)),
      );
      setDeleteTargetIds([]);
      setOpenModalDelete(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.usersPrefix });
    } catch (error) {
      console.error('Failed to delete roles:', error);
      message.error('Xóa vai trò thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const reloadTable = async () => {
    try {
      await Promise.all([refetchRoles(), refetchPermissions()]);
      message.success('Đã làm mới dữ liệu');
    } catch {
      message.error('Không thể làm mới dữ liệu');
    }
  };

  useEffect(() => {
    if (dataInit?._id) {
      form.setFieldsValue({
        _id: dataInit._id,
        name: dataInit.name,
        description: dataInit.description,
        permissions: (dataInit.permissions || []).map((p) => p._id || p),
      });
    } else {
      form.resetFields();
    }
  }, [dataInit, permissions, form]);

  const filteredRoles = roles.filter((role) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      role.name?.toLowerCase().includes(q) ||
      role.description?.toLowerCase().includes(q)
    );
  });

  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      if (dataInit) {
        await callUpdateRole({
          _id: dataInit._id,
          name: values.name,
          description: values.description,
          permissions: values.permissions || [],
        });
        message.success('Cập nhật vai trò thành công');
      } else {
        await callCreateRole({
          name: values.name,
          description: values.description,
          permissions: values.permissions || [],
        });
        message.success('Tạo vai trò mới thành công');
      }

      handleCancel();
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.usersPrefix });
    } catch (error) {
      console.error('Failed to save role:', error);
      message.error('Lưu vai trò thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    setOpenModal(false);
    setDataInit(null);
  };

  const columns = [
    {
      title: 'Tên vai trò',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      render: (text) => (
        <span className="text-[13.5px] font-medium text-[#111827]">{text}</span>
      ),
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (text) =>
        text ? (
          <span className="text-[13px] text-[#475569] line-clamp-2">
            {text}
          </span>
        ) : (
          <span className="text-[13px] text-[#94a3b8]">Chưa có mô tả</span>
        ),
    },
    {
      title: 'Số quyền',
      dataIndex: 'permissions',
      key: 'permissionCount',
      align: 'center',
      width: 110,
      render: (permissionIds) => (
        <span className="adm-chip tabular-nums">
          {permissionIds?.length || 0} quyền
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 145,
      render: (isActive) => (
        <span className={`adm-pill ${isActive ? 'emerald' : 'slate'}`}>
          <span className="adm-pill-dot" />
          {isActive ? 'Hoạt động' : 'Ngưng hoạt động'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      align: 'center',
      width: 155,
      render: (_, record) => (
        <div className="inline-flex items-center gap-6">
          <Tooltip title="Xem chi tiết">
            <Button
              className="adm-btn-icon"
              icon={<LuEye size={15} />}
              onClick={() => {
                setSelectedRole(record);
                setPreviewVisible(true);
              }}
            />
          </Tooltip>
          <Button
            className="adm-btn-row"
            icon={<LuPencil size={13} />}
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
              icon={<LuTrash2 size={15} />}
              onClick={() => openDeleteConfirm([record._id])}
            />
          </Tooltip>
        </div>
      ),
    },
  ];

  const groupedPermissions = groupPermissionsByModule();
  const moduleKeys = Object.keys(groupedPermissions).sort();

  return (
    <div className="adm-page">
      <Modal
        className="adm-modal"
        title="Xóa vai trò"
        open={openModalDelete}
        onCancel={() => setOpenModalDelete(false)}
        onOk={handleBulkDelete}
        confirmLoading={submitting}
        okText="Xóa"
        cancelText="Hủy"
        okButtonProps={{ danger: true }}
        centered
      >
        <p className="text-[13.5px] text-[#475569] m-0">
          Bạn có chắc chắn muốn xóa{' '}
          <strong className="text-[#111827]">{deleteTargetIds.length}</strong>{' '}
          vai trò đã chọn? Lưu ý không thể xóa vai trò đang có người dùng sử
          dụng.
        </p>
      </Modal>

      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Vai trò</h1>
          <p className="adm-subtitle">
            Thiết lập nhóm vai trò và phân quyền thao tác theo từng chức năng
          </p>
        </div>
        <div className="adm-header-actions">
          <Button
            className="adm-btn-default"
            icon={
              <LuRefreshCw
                size={15}
                className={rolesFetching ? 'animate-spin' : ''}
              />
            }
            onClick={reloadTable}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary"
            icon={<LuPlus size={16} />}
            onClick={() => {
              setDataInit(null);
              setOpenModal(true);
            }}
          >
            Tạo vai trò
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm tên vai trò, mô tả..."
              prefix={<LuSearch size={15} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredRoles.length}</strong> / {roles.length}{' '}
              vai trò
            </span>
          </div>
        </div>

        {selectedRowKeys.length > 0 && (
          <div className="adm-bulk-bar">
            <span>
              Đã chọn <strong>{selectedRowKeys.length}</strong> vai trò
            </span>
            <div className="flex items-center gap-8">
              <Button size="small" onClick={() => setSelectedRowKeys([])}>
                Bỏ chọn
              </Button>
              <Button
                size="small"
                danger
                type="primary"
                icon={<LuTrash2 size={13} />}
                onClick={() => openDeleteConfirm(selectedRowKeys)}
              >
                Xóa đã chọn
              </Button>
            </div>
          </div>
        )}

        <Table
          className="adm-table"
          loading={rolesLoading || permissionsLoading || rolesFetching}
          rowKey={(record) => record._id}
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
          dataSource={filteredRoles}
          columns={columns}
          pagination={{ defaultPageSize: 10 }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy vai trò nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
          scroll={{ x: 820 }}
        />
      </div>

      {/* Preview Modal */}
      <Modal
        className="adm-modal"
        title={selectedRole?.name || 'Chi tiết vai trò'}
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
              setDataInit(selectedRole);
              setOpenModal(true);
              setPreviewVisible(false);
            }}
          >
            Chỉnh sửa
          </Button>,
        ]}
        width={640}
      >
        {selectedRole && (
          <div className="flex flex-col gap-14">
            <div>
              <div className="text-[12.5px] font-medium text-[#64748b] mb-4">
                Mô tả
              </div>
              <p className="text-[13.5px] text-[#334155] m-0">
                {selectedRole.description || 'Chưa có mô tả.'}
              </p>
            </div>

            <div>
              <div className="text-[12.5px] font-medium text-[#64748b] mb-8">
                Danh sách quyền ({selectedRole.permissions?.length || 0})
              </div>
              {selectedRole.permissions?.length > 0 ? (
                <div className="flex items-center gap-6 flex-wrap">
                  {selectedRole.permissions.map((permission) => (
                    <span key={permission._id} className="adm-chip mono">
                      {permission.name}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="adm-pill slate">Chưa cấp quyền nào</span>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        className="adm-modal"
        title={dataInit ? 'Cập nhật vai trò' : 'Tạo vai trò mới'}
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
        width={660}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          autoComplete="off"
        >
          <Row gutter={14}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Tên vai trò"
                name="name"
                rules={[
                  { required: true, message: 'Vui lòng nhập tên vai trò' },
                ]}
              >
                <Input placeholder="VD: Quản lý cửa hàng" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Mô tả"
                name="description"
                rules={[{ required: true, message: 'Vui lòng nhập mô tả' }]}
              >
                <Input placeholder="Mô tả phạm vi công việc" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 13, color: '#64748b' }}>
            Quyền hạn theo chức năng
          </Divider>

          <Form.Item name="permissions" className="mb-0!">
            <Checkbox.Group style={{ width: '100%' }}>
              <div className="flex flex-col gap-10 w-full">
                {moduleKeys.map((moduleKey) => (
                  <Collapse
                    key={moduleKey}
                    size="small"
                    items={[
                      {
                        forceRender: true,
                        key: moduleKey,
                        label: (
                          <span className="text-[13px] font-semibold text-[#111827] capitalize">
                            {moduleKey} ({groupedPermissions[moduleKey].length})
                          </span>
                        ),
                        children: (
                          <Row gutter={[10, 10]}>
                            {groupedPermissions[moduleKey].map((permission) => (
                              <Col xs={24} sm={12} key={permission._id}>
                                <Checkbox
                                  value={permission._id}
                                  className="w-full! px-10! py-8! rounded-lg border border-[#eaecf0] bg-[#fafbfc] hover:border-[#cbd5e1] text-[13px]!"
                                >
                                  {permission.name}
                                </Checkbox>
                              </Col>
                            ))}
                          </Row>
                        ),
                      },
                    ]}
                  />
                ))}
              </div>
            </Checkbox.Group>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default RoleManagement;
