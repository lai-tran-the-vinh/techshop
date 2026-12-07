import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Table,
  Button,
  Typography,
  Card,
  Row,
  Col,
  Input,
  message,
  Tooltip,
  Tag,
  Flex,
  Modal,
  Empty,
  Form,
  Select,
  Space,
  Avatar,
  Descriptions,
  Divider,
  Switch,
  Badge,
} from 'antd';
import { UserAvatar } from '@/components/app';
import {
  LuRefreshCw,
  LuSearch,
  LuEye,
  LuUserCog,
  LuPlus,
  LuShield,
} from 'react-icons/lu';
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

const { Title, Text, Paragraph } = Typography;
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
              icon={<LuEye size={15} />}
              onClick={() => {
                setPreviewUser(record);
                setPreviewVisible(true);
              }}
            />
          </Tooltip>
          <Button
            className="adm-btn-row"
            icon={<LuUserCog size={14} />}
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
              <LuRefreshCw
                size={15}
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
            icon={<LuPlus size={16} />}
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
              prefix={<LuSearch size={15} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              className="adm-search"
            />

            <Select
              placeholder="Tất cả vai trò"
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
          loading={loading}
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
        className="adm-modal"
        title={
          <div className="flex items-center gap-10">
            <UserAvatar
              name={previewUser?.name}
              src={previewUser?.avatar}
              size={34}
            />
            <span>{previewUser?.name}</span>
          </div>
        }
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
        width={560}
      >
        {previewUser && (
          <div style={{ padding: '16px 0' }}>
            <Descriptions column={1} bordered>
              <Descriptions.Item label="Tên Người dùng">
                <Text strong>{previewUser.name}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Email">
                <Text code>{previewUser.email}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Vai trò hiện tại">
                {previewUser.role ? (
                  <div>
                    <Text>{previewUser.role.name || 'Chưa có vai trò'}</Text>
                  </div>
                ) : (
                  <Text>Không có role</Text>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Cửa hàng">
                {previewUser.branch ? (
                  <Text color="green">{previewUser.branch.name}</Text>
                ) : (
                  <Text color="default">Chưa có cửa hàng</Text>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Số quyền">
                <Text>{previewUser?.role?.permissions?.length || 0} quyền</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Badge
                  status={previewUser.isActive ? 'success' : 'default'}
                  text={previewUser.isActive ? 'Hoạt động' : 'Ngưng hoạt động'}
                />
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Modal>

      {/* Modal gán role cho user hiện có */}
      <Modal
        className="adm-modal"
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
          <Divider orientation="left">
            <span style={{ color: '#666', fontWeight: 500 }}>
              Thông tin người dùng
            </span>
          </Divider>

          <Form.Item name="userId" style={{ display: 'none' }}>
            <Input type="hidden" />
          </Form.Item>

          {selectedUser && (
            <div
              style={{
                background: '#f8f9fa',
                padding: '16px',
                borderRadius: '8px',
                marginBottom: '10px',
              }}
            >
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
              >
                <UserAvatar
                  name={selectedUser.name}
                  src={selectedUser.avatar}
                  size={48}
                />
                <div>
                  <div>
                    <Text strong style={{ fontSize: '16px' }}>
                      {selectedUser.name}
                    </Text>
                  </div>
                  <div className="text-[#64748b] text-[13px]">
                    {selectedUser.email}
                  </div>
                </div>
              </div>
            </div>
          )}

          <Form.Item name="branch" label="Cửa hàng">
            <Select placeholder="Chọn cửa hàng">
              {branches?.map((branch, index) => (
                <Select.Option key={index} value={branch._id}>
                  {branch?.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Divider orientation="left">
            <span style={{ color: '#1890ff', fontWeight: 600 }}>
              Chọn Vai trò
            </span>
          </Divider>

          <Form.Item name="roleId" label="Vai trò">
            <Select
              placeholder="Chọn role cho user"
              size="large"
              style={{ borderRadius: 8 }}
              allowClear
            >
              {roles.map((role) => (
                <Option key={role._id} value={role._id}>
                  <div style={{ padding: '8px 0' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <LuShield size={14} style={{ color: '#64748b' }} />
                      <Text strong>{role.name}</Text>
                    </div>
                    <div
                      style={{
                        fontSize: '12px',
                        color: '#666',
                        marginTop: '4px',
                      }}
                    >
                      {role.description}
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        color: '#999',
                        marginTop: '2px',
                      }}
                    >
                      {role.permissions?.length || 0} quyền
                    </div>
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal thêm user từ danh sách tất cả user */}
      <Modal
        className="adm-modal"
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
          <Divider orientation="left">
            <span style={{ color: '#666', fontWeight: 500 }}>
              Chọn người dùng
            </span>
          </Divider>

          <Form.Item
            name="userId"
            label="Người dùng"
            rules={[{ required: true, message: 'Vui lòng chọn người dùng' }]}
          >
            <Select
              placeholder="Chọn người dùng để thêm vào hệ thống"
              size="large"
              style={{ borderRadius: 8 }}
              showSearch
              optionFilterProp="children"
              filterOption={(input, option) =>
                option.children.props.children[1].props.children[0].props.children
                  .toLowerCase()
                  .includes(input.toLowerCase()) ||
                option.children.props.children[1].props.children[1].props.children[1]
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
            >
              {getUsersWithoutPermissions().map((user) => (
                <Option key={user._id} value={user._id}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                    }}
                  >
                    <UserAvatar
                      name={user.name}
                      src={user?.avatar}
                      size={32}
                    />
                    <div>
                      <div>
                        <Text strong>{user.name}</Text>
                      </div>
                      <div style={{ fontSize: '12px', color: '#666' }}>
                        {user.email}
                      </div>
                    </div>
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="branch"
            label="Cửa hàng"
            rules={[{ required: true, message: 'Vui lòng chọn cửa hàng' }]}
          >
            <Select placeholder="Chọn cửa hàng">
              {branches?.map((branch, index) => (
                <Select.Option key={index} value={branch._id}>
                  {branch?.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Divider orientation="left">
            <span style={{ color: '#52c41a', fontWeight: 600 }}>
              Gán vai trò
            </span>
          </Divider>

          <Form.Item
            name="roleId"
            label="Vai trò"
            rules={[{ required: true, message: 'Vui lòng chọn vai trò' }]}
          >
            <Select
              placeholder="Chọn role cho user"
              size="large"
              style={{ borderRadius: 8 }}
            >
              {roles.map((role) => (
                <Option key={role._id} value={role._id}>
                  <div style={{ padding: '8px 0' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <LuShield size={14} style={{ color: '#059669' }} />
                      <Text strong>{role.name}</Text>
                    </div>
                    <div
                      style={{
                        fontSize: '12px',
                        color: '#666',
                        marginTop: '4px',
                      }}
                    >
                      {role.description}
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        color: '#999',
                        marginTop: '2px',
                      }}
                    >
                      {role.permissions?.length || 0} quyền
                    </div>
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default UserRoleManagement;
