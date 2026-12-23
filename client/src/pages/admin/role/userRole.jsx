import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Table,
  Button,
  Input,
  Tooltip,
  Modal,
  Empty,
  Form,
  Select,
  Spin,
} from 'antd';
import { UserAvatar } from '@/components/app';
import {
  HiOutlineArrowPath,
  HiOutlineMagnifyingGlass,
  HiOutlineEye,
  HiOutlineUsers,
  HiOutlinePlus,
  HiOutlineShieldCheck,
  HiOutlineUser,
  HiOutlineChevronDown,
} from 'react-icons/hi2';
import {
  callFetchUsers,
  callFetchRoles,
  callUpdateUser,
  callUpdateRoleUser,
  callFetchBranches,
} from '@/services/apis';
import useMessage from '@/hooks/useMessage';
import { useAppContext } from '@/contexts';
import Branchs from '@/services/branches';
import UserService from '@/services/users';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { Option } = Select;

const UserRoleManagement = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [addUserForm] = Form.useForm();
  const [openModal, setOpenModal] = useState(false);
  const [openAddUserModal, setOpenAddUserModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewUser, setPreviewUser] = useState(null);

  const [filters, setFilters] = useState({
    role: '',
  });
  const { message } = useAppContext();

  const {
    data: users = [],
    isLoading: usersLoading,
    isFetching: usersFetching,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: queryKeys.admin.users({ hasPermission: true }),
    queryFn: async () => {
      const response = await UserService.getUserHasPermission();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: allUsers = [], refetch: refetchAllUsers } = useQuery({
    queryKey: queryKeys.admin.users(),
    queryFn: async () => {
      const response = await callFetchUsers();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: branches = [] } = useQuery({
    queryKey: queryKeys.admin.branches,
    queryFn: async () => {
      const response = await Branchs.getAll();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: roles = [], refetch: refetchRoles } = useQuery({
    queryKey: queryKeys.admin.roles,
    queryFn: async () => {
      const response = await callFetchRoles();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const loading = usersLoading || usersFetching;

  const reloadTable = async () => {
    try {
      await Promise.all([refetchUsers(), refetchAllUsers(), refetchRoles()]);
    } catch (error) {
      console.error('Failed to reload data:', error);
    }
  };

  useEffect(() => {
    if (selectedUser) {
      form.setFieldsValue({
        userId: selectedUser._id,
        roleId: selectedUser.role?._id,
        branch: selectedUser.branch?._id,
      });
    } else {
      form.resetFields();
    }
  }, [selectedUser, form]);

  // Lọc người dùng dựa trên toggle và filter
  const getFilteredUsers = () => {
    const sourceUsers = users;

    return sourceUsers.filter((user) => {
      const matchRole =
        !filters.role || filters.role === '' || user.role?._id === filters.role;
      const search = searchText.toLowerCase();
      const matchSearch =
        user.name?.toLowerCase().includes(search) ||
        user.email?.toLowerCase().includes(search) ||
        user.role?.name?.toLowerCase().includes(search);

      return matchRole && matchSearch;
    });
  };

  const filteredUsers = getFilteredUsers();

  const columns = [
    {
      title: 'Người dùng',
      dataIndex: 'name',
      key: 'name',
      width: 260,
      render: (text, record) => (
        <div className="flex items-center gap-12 min-w-0">
          <UserAvatar name={text} src={record?.avatar} size={38} />
          <div className="min-w-0">
            <div className="text-[13.5px] font-medium text-[#111827] truncate">
              {text}
            </div>
            <div className="text-[12px] text-[#64748b] truncate mt-2">
              {record.email}
            </div>
          </div>
        </div>
      ),
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      width: 160,
      render: (role) =>
        role?.name ? (
          <span className="adm-pill blue">{role.name}</span>
        ) : (
          <span className="text-[13px] text-[#94a3b8]">Chưa gán</span>
        ),
    },
    {
      title: 'Chi nhánh',
      dataIndex: 'branch',
      key: 'branch',
      width: 170,
      render: (branch) => (
        <span className="text-[13px] text-[#334155]">
          {branch?.name || 'Chưa gán'}
        </span>
      ),
    },
    {
      title: 'Số quyền',
      dataIndex: 'role',
      key: 'permissions',
      align: 'center',
      width: 110,
      render: (role) => (
        <span className="adm-chip tabular-nums">
          {role?.permissions?.length || 0} quyền
        </span>
      ),
      sorter: (a, b) =>
        (a.role?.permissions?.length || 0) - (b.role?.permissions?.length || 0),
    },
    {
      title: 'Trạng thái',
      key: 'isActive',
      width: 135,
      render: (_, record) => (
        <span className={`adm-pill ${record?.isActive ? 'emerald' : 'slate'}`}>
          <span className="adm-pill-dot" />
          {record?.isActive ? 'Hoạt động' : 'Tạm khóa'}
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
              icon={<HiOutlineEye size={16} />}
              onClick={() => {
                setPreviewUser(record);
                setPreviewVisible(true);
              }}
            />
          </Tooltip>
          <Button
            className="adm-btn-row"
            icon={<HiOutlineUsers size={15} />}
            onClick={() => {
              setSelectedUser(record);
              setOpenModal(true);
            }}
          >
            {record.role?.permissions?.length > 0 ? 'Đổi vai trò' : 'Cấp quyền'}
          </Button>
        </div>
      ),
    },
  ];

  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      await callUpdateRoleUser({
        userId: values.userId,
        roleId: values.roleId,
        branchId: values.branch,
      });

      message.success('Gán vai trò cho người dùng thành công');
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.usersPrefix });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles });
      handleCancel();
    } catch (error) {
      console.error('Failed to update user role:', error);
      message.error('Gán vai trò thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    document.title = 'Quản lý vai trò người dùng';
  }, []);

  const handleAddUser = async (values) => {
    setSubmitting(true);
    try {
      await callUpdateRoleUser({
        userId: values.userId,
        roleId: values.roleId,
        branchId: values.branch,
      });

      message.success('Thêm người dùng và gán vai trò thành công');
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.usersPrefix });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.roles });
      handleCancelAddUser();
    } catch (error) {
      console.error('Failed to add user:', error);
      message.error('Thêm người dùng thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    setOpenModal(false);
    setSelectedUser(null);
  };

  const handleCancelAddUser = () => {
    addUserForm.resetFields();
    setOpenAddUserModal(false);
  };

  // Lấy danh sách user chưa có trong hệ thống quyền
  const getUsersWithoutPermissions = () => {
    const usersWithPermissions = users.map((u) => u._id);
    return allUsers.filter((user) => !usersWithPermissions.includes(user._id));
  };

  if (usersLoading) {
    return (
      <div className="w-full h-[calc(100vh-140px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Gán vai trò người dùng</h1>
          <p className="adm-subtitle">
            Phân công vai trò và chi nhánh phụ trách cho từng tài khoản
          </p>
        </div>
        <div className="adm-header-actions">
          <Button
            className="adm-btn-default"
            icon={
              <HiOutlineArrowPath
                size={16}
                className={loading ? 'animate-spin' : ''}
              />
            }
            onClick={reloadTable}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary"
            icon={<HiOutlinePlus size={17} />}
            onClick={() => setOpenAddUserModal(true)}
          >
            Gán từ danh sách user
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              placeholder="Tìm tên, email, vai trò..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              className="adm-search"
            />

            <Select
              placeholder="Tất cả vai trò"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="adm-select"
              value={filters.role || undefined}
              onChange={(value) => setFilters({ ...filters, role: value || '' })}
              allowClear
            >
              {roles.map((role) => (
                <Option key={role._id} value={role._id}>
                  {role.name}
                </Option>
              ))}
            </Select>
          </div>
          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredUsers.length}</strong> / {users.length}{' '}
              tài khoản
            </span>
          </div>
        </div>

        <Table
          className="adm-table"
          rowKey={(record) => record._id}
          dataSource={filteredUsers}
          columns={columns}
          pagination={{ defaultPageSize: 10 }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy người dùng nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
          scroll={{ x: 900 }}
        />
      </div>

      <Modal
        className="adm-modal is-subtle-body"
        title="Chi tiết phân quyền người dùng"
        open={previewVisible}
        onCancel={() => setPreviewVisible(false)}
        centered
        footer={[
          <Button
            key="close"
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
              setSelectedUser(previewUser);
              setOpenModal(true);
              setPreviewVisible(false);
            }}
          >
            Đổi vai trò
          </Button>,
        ]}
        width={540}
      >
        {previewUser && (
          <div className="adm-modal-stack">
            <div className="adm-modal-section">
              <div className="flex items-center justify-between gap-12 flex-wrap">
                <div className="flex items-center gap-12 min-w-0">
                  <UserAvatar
                    name={previewUser.name}
                    src={previewUser.avatar}
                    size={44}
                  />
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold text-[#111827] truncate">
                      {previewUser.name}
                    </div>
                    <div className="text-[13px] text-[#64748b] truncate">
                      {previewUser.email}
                    </div>
                  </div>
                </div>
                <span
                  className={`adm-pill ${previewUser.isActive ? 'emerald' : 'slate'}`}
                >
                  <span className="adm-pill-dot" />
                  {previewUser.isActive ? 'Hoạt động' : 'Ngưng hoạt động'}
                </span>
              </div>
            </div>

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineShieldCheck size={17} />
                  Thông tin phân quyền
                </span>
              </div>
              <div className="adm-kv-list">
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Vai trò hiện tại</span>
                  <span className="adm-kv-val">
                    {previewUser.role?.name ? (
                      <span className="adm-pill blue">
                        {previewUser.role.name}
                      </span>
                    ) : (
                      <span className="text-[#94a3b8] font-normal">
                        Chưa gán vai trò
                      </span>
                    )}
                  </span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Chi nhánh phụ trách</span>
                  <span className="adm-kv-val">
                    {previewUser.branch?.name || (
                      <span className="text-[#94a3b8] font-normal">
                        Chưa gán chi nhánh
                      </span>
                    )}
                  </span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Số lượng quyền hạn</span>
                  <span className="adm-kv-val tabular-nums">
                    <span className="adm-chip">
                      {previewUser?.role?.permissions?.length || 0} quyền
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal cập nhật vai trò cho người dùng hiện có */}
      <Modal
        className="adm-modal is-subtle-body"
        title="Cập nhật vai trò người dùng"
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
            Lưu thay đổi
          </Button>,
        ]}
        width={560}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          autoComplete="off"
        >
          <Form.Item name="userId" hidden>
            <Input />
          </Form.Item>

          <div className="adm-modal-stack">
            {selectedUser && (
              <div className="adm-modal-section">
                <div className="flex items-center gap-12 min-w-0">
                  <UserAvatar
                    name={selectedUser.name}
                    src={selectedUser.avatar}
                    size={44}
                  />
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold text-[#111827] truncate">
                      {selectedUser.name}
                    </div>
                    <div className="text-[13px] text-[#64748b] truncate">
                      {selectedUser.email}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineShieldCheck size={17} />
                  Chi nhánh & Vai trò
                </span>
              </div>

              <Form.Item name="branch" label="Chi nhánh">
                <Select
                  placeholder="Chọn chi nhánh"
                  suffixIcon={<HiOutlineChevronDown size={15} />}
                  allowClear
                >
                  {branches?.map((branch) => (
                    <Option key={branch._id} value={branch._id}>
                      {branch.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="roleId" label="Vai trò" className="mb-0!">
                <Select
                  placeholder="Chọn vai trò"
                  suffixIcon={<HiOutlineChevronDown size={15} />}
                  optionLabelProp="label"
                  allowClear
                >
                  {roles.map((role) => (
                    <Option key={role._id} value={role._id} label={role.name}>
                      <div className="py-4">
                        <div className="flex items-center justify-between gap-8">
                          <span className="text-[13.5px] font-medium text-[#111827]">
                            {role.name}
                          </span>
                          <span className="text-[11.5px] text-[#64748b]">
                            {role.permissions?.length || 0} quyền
                          </span>
                        </div>
                        {role.description && (
                          <div className="text-[12px] text-[#64748b] mt-2 truncate">
                            {role.description}
                          </div>
                        )}
                      </div>
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </div>
          </div>
        </Form>
      </Modal>

      {/* Modal gán vai trò cho người dùng mới */}
      <Modal
        className="adm-modal is-subtle-body"
        title="Gán vai trò cho người dùng"
        open={openAddUserModal}
        onCancel={handleCancelAddUser}
        centered
        footer={[
          <Button
            key="cancel"
            className="adm-btn-default"
            style={{ height: 36 }}
            onClick={handleCancelAddUser}
          >
            Hủy
          </Button>,
          <Button
            key="submit"
            type="primary"
            className="adm-btn-primary"
            style={{ height: 36 }}
            loading={submitting}
            onClick={() => addUserForm.submit()}
          >
            Xác nhận gán
          </Button>,
        ]}
        width={560}
      >
        <Form
          form={addUserForm}
          layout="vertical"
          onFinish={handleAddUser}
          autoComplete="off"
        >
          <div className="adm-modal-stack">
            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineUser size={17} />
                  Chọn tài khoản
                </span>
              </div>

              <Form.Item
                name="userId"
                label="Người dùng"
                className="mb-0!"
                rules={[
                  { required: true, message: 'Vui lòng chọn người dùng' },
                ]}
              >
                <Select
                  placeholder="Tìm và chọn người dùng..."
                  suffixIcon={<HiOutlineChevronDown size={15} />}
                  showSearch
                  optionLabelProp="label"
                  filterOption={(input, option) =>
                    (option?.searchText || '')
                      .toLowerCase()
                      .includes(input.toLowerCase())
                  }
                >
                  {getUsersWithoutPermissions().map((user) => (
                    <Option
                      key={user._id}
                      value={user._id}
                      label={`${user.name} (${user.email})`}
                      searchText={`${user.name} ${user.email}`}
                    >
                      <div className="flex items-center gap-10 py-4">
                        <UserAvatar
                          name={user.name}
                          src={user?.avatar}
                          size={30}
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[#111827] truncate">
                            {user.name}
                          </div>
                          <div className="text-[12px] text-[#64748b] truncate">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </div>

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineShieldCheck size={17} />
                  Chi nhánh & Vai trò áp dụng
                </span>
              </div>

              <Form.Item
                name="branch"
                label="Chi nhánh"
                rules={[{ required: true, message: 'Vui lòng chọn chi nhánh' }]}
              >
                <Select
                  placeholder="Chọn chi nhánh"
                  suffixIcon={<HiOutlineChevronDown size={15} />}
                >
                  {branches?.map((branch) => (
                    <Option key={branch._id} value={branch._id}>
                      {branch.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                name="roleId"
                label="Vai trò"
                className="mb-0!"
                rules={[{ required: true, message: 'Vui lòng chọn vai trò' }]}
              >
                <Select
                  placeholder="Chọn vai trò"
                  suffixIcon={<HiOutlineChevronDown size={15} />}
                  optionLabelProp="label"
                >
                  {roles.map((role) => (
                    <Option key={role._id} value={role._id} label={role.name}>
                      <div className="py-4">
                        <div className="flex items-center justify-between gap-8">
                          <span className="text-[13.5px] font-medium text-[#111827]">
                            {role.name}
                          </span>
                          <span className="text-[11.5px] text-[#64748b]">
                            {role.permissions?.length || 0} quyền
                          </span>
                        </div>
                        {role.description && (
                          <div className="text-[12px] text-[#64748b] mt-2 truncate">
                            {role.description}
                          </div>
                        )}
                      </div>
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </div>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default UserRoleManagement;
