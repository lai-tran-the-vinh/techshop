import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from 'react';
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
  Checkbox,
  Badge,
  Spin,
} from 'antd';
import { UserAvatar } from '@/components/app';
import {
  LuUser,
  LuPencil,
  LuRefreshCw,
  LuSearch,
  LuEye,
  LuMail,
  LuPlus,
  LuTrash2,
  LuMapPin,
  LuPhone,
} from 'react-icons/lu';
import { callFetchUsers } from '@/services/apis';

import { useAppContext } from '@/contexts';
import Address from '@/services/address';
import UserService from '@/services/users';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { Title, Text } = Typography;
const { Option } = Select;

const UserManagement = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const { message } = useAppContext();

  // State management
  const [submitLoading, setSubmitLoading] = useState(false);

  // Modal states
  const [openModal, setOpenModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewUser, setPreviewUser] = useState(null);

  const [searchText, setSearchText] = useState('');
  const [filters, setFilters] = useState({
    role: '',
    status: '',
    branch: '',
  });

  const addressDropdownRef = useRef(null);
  const [addressStates, setAddressStates] = useState({
    selectedCommune: {},
    communes: [],
    showAddressDropdown: {},
    activeAddressKey: null,
    selectedPlace: 'Tỉnh/Thành phố',
    selectedProvince: {},
  });

  const places = ['Tỉnh/Thành phố', 'Quận/Huyện'];

  const {
    data: users = [],
    isLoading: initialLoading,
    isFetching: usersFetching,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: queryKeys.admin.users(),
    queryFn: async () => {
      const response = await callFetchUsers();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: provinces = [] } = useQuery({
    queryKey: queryKeys.provinces,
    queryFn: async () => (await Address.getAllProvinces()) || [],
    staleTime: STALE_TIME.PROVINCES,
    enabled: openModal,
  });

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const matchRole = !filters.role || user.role?._id === filters.role;
      const matchStatus =
        !filters.status ||
        (filters.status === 'active' && user.isActive) ||
        (filters.status === 'inactive' && !user.isActive);
      const matchUserType =
        !filters.userType || user.userType === filters.userType;

      const search = searchText.toLowerCase();
      const matchSearch =
        !search ||
        user.name?.toLowerCase().includes(search) ||
        user.email?.toLowerCase().includes(search) ||
        user.role?.name?.toLowerCase().includes(search) ||
        user.phone?.toLowerCase().includes(search) ||
        user.branch?.name?.toLowerCase().includes(search);

      return matchRole && matchStatus && matchUserType && matchSearch;
    });
  }, [users, filters, searchText]);

  useEffect(() => {
    document.title = 'Quản lý người dùng';
  }, []);

  const fetchCommunes = useCallback(
    async (provinceCode) => {
      try {
        const communesData = await queryClient.fetchQuery({
          queryKey: queryKeys.communes(provinceCode),
          queryFn: async () => (await Address.getCommunes(provinceCode)) || [],
          staleTime: STALE_TIME.PROVINCES,
        });
        setAddressStates((prev) => ({ ...prev, communes: communesData }));
      } catch (error) {
        message.error('Không thể tải danh sách quận/huyện');
      }
    },
    [message, queryClient],
  );

  const handleProvinceSelect = useCallback(
    async (provinceData, fieldKey) => {
      const currentAddresses = form.getFieldValue('addresses') || [];
      const newAddressDetail = provinceData.name;

      const updatedAddresses = [...currentAddresses];
      if (updatedAddresses[fieldKey]) {
        updatedAddresses[fieldKey] = {
          ...updatedAddresses[fieldKey],
          addressDetail: newAddressDetail,
        };
        form.setFieldsValue({ addresses: updatedAddresses });
      }

      setAddressStates((prev) => ({
        ...prev,
        selectedProvince: provinceData,
        selectedPlace: 'Quận/Huyện',
        selectedCommune: {},
      }));

      await fetchCommunes(provinceData.code);
    },
    [form, fetchCommunes],
  );

  const handleCommuneSelect = useCallback(
    (communeData, fieldKey) => {
      const currentAddressDetail =
        form.getFieldValue(['addresses', fieldKey, 'addressDetail']) || '';
      const newAddressDetail = currentAddressDetail + ', ' + communeData.name;

      const currentAddresses = form.getFieldValue('addresses') || [];
      const updatedAddresses = [...currentAddresses];
      if (updatedAddresses[fieldKey]) {
        updatedAddresses[fieldKey] = {
          ...updatedAddresses[fieldKey],
          addressDetail: newAddressDetail,
        };
        form.setFieldsValue({ addresses: updatedAddresses });
      }

      setAddressStates((prev) => {
        const newShowAddressDropdown = { ...prev.showAddressDropdown };
        newShowAddressDropdown[fieldKey] = false;

        return {
          ...prev,
          selectedCommune: communeData,
          showAddressDropdown: newShowAddressDropdown,
          activeAddressKey: null,
        };
      });
    },
    [form, addressStates.selectedProvince],
  );

  // Form initialization
  useEffect(() => {
    if (selectedUser) {
      form.setFieldsValue({
        _id: selectedUser._id,
        name: selectedUser.name,
        email: selectedUser.email,
        gender: selectedUser.gender,
        age: selectedUser.age,
        userType: selectedUser.userType,
        phone: selectedUser.phone,
        isActive: selectedUser.isActive,
        addresses:
          selectedUser.addresses?.map((address) => ({
            specificAddress: address.specificAddress,
            addressDetail: address.addressDetail,
            default: address.default,
          })) || [],
      });
    } else {
      form.resetFields();
    }

    // Reset address states
    setAddressStates((prev) => ({
      ...prev,
      showAddressDropdown: {},
      activeAddressKey: null,
      selectedPlace: 'Tỉnh/Thành phố',
      selectedProvince: {},
      selectedCommune: {},
      communes: [],
    }));
  }, [selectedUser, form]);

  // Event handlers
  const reloadTable = useCallback(async () => {
    try {
      await refetchUsers();
      message.success('Dữ liệu tải lại thành công!');
    } catch (error) {
      console.error('Failed to reload data:', error);
      message.error('Không thể tải lại dữ liệu');
    }
  }, [refetchUsers, message]);

  const handleCreateUser = useCallback(() => {
    setSelectedUser(null);
    setOpenModal(true);
  }, []);

  const handleCancel = useCallback(() => {
    form.resetFields();
    setOpenModal(false);
    setSelectedUser(null);
    setAddressStates((prev) => ({
      ...prev,
      showAddressDropdown: {},
      activeAddressKey: null,
      selectedPlace: 'Tỉnh/Thành phố',
      selectedProvince: {},
      selectedCommune: {},
      communes: [],
    }));
  }, [form]);

  const handleSubmit = useCallback(
    async (values) => {
      setSubmitLoading(true);
      try {
        if (!selectedUser) {
          await UserService.create(values);
          message.success('Tạo người dùng thành công');
        } else {
          await UserService.update(values);
          message.success('Cập nhật người dùng thành công');
        }
        handleCancel();
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.usersPrefix,
        });
        queryClient.invalidateQueries({ queryKey: ['user'] });
      } catch (error) {
        console.error('Failed to save user:', error);
        message.error(
          selectedUser
            ? 'Cập nhật người dùng thất bại'
            : 'Tạo người dùng thất bại',
        );
      } finally {
        setSubmitLoading(false);
      }
    },
    [selectedUser, message, handleCancel, queryClient],
  );

  const columns = useMemo(
    () => [
      {
        title: 'Người dùng',
        dataIndex: 'name',
        key: 'name',
        width: 280,
        render: (text, record) => (
          <div className="flex items-center gap-12 min-w-0">
            <UserAvatar name={text} src={record.avatar} size={38} />
            <div className="min-w-0">
              <div className="text-[13.5px] font-medium text-[#111827] truncate">
                {text}
              </div>
              <div className="text-[12px] text-[#64748b] truncate mt-2">
                {record.email}
                {record.age ? ` · ${record.age} tuổi` : ''}
              </div>
            </div>
          </div>
        ),
        sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      },
      {
        title: 'Số điện thoại',
        dataIndex: 'phone',
        key: 'phone',
        width: 140,
        render: (phone) => (
          <span className="text-[13px] text-[#334155] tabular-nums">
            {phone || '—'}
          </span>
        ),
        sorter: (a, b) => (a.phone || '').localeCompare(b.phone || ''),
      },
      {
        title: 'Trạng thái',
        key: 'isActive',
        width: 150,
        render: (_, record) => (
          <span className={`adm-pill ${record.isActive ? 'emerald' : 'slate'}`}>
            <span className="adm-pill-dot" />
            {record.isActive ? 'Hoạt động' : 'Tạm khóa'}
          </span>
        ),
        filters: [
          { text: 'Hoạt động', value: true },
          { text: 'Tạm khóa', value: false },
        ],
        onFilter: (value, record) => record.isActive === value,
      },
      {
        title: 'Ngày tạo',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 130,
        render: (date) => (
          <span className="text-[13px] text-[#64748b] tabular-nums">
            {date ? new Date(date).toLocaleDateString('vi-VN') : '—'}
          </span>
        ),
        sorter: (a, b) =>
          new Date(a.createdAt || 0) - new Date(b.createdAt || 0),
      },
      {
        title: 'Thao tác',
        key: 'action',
        align: 'center',
        width: 130,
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
              icon={<LuPencil size={13} />}
              onClick={() => {
                setSelectedUser(record);
                setOpenModal(true);
              }}
            >
              Sửa
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  if (initialLoading) {
    return (
      <div className="w-full h-[calc(100vh-120px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Người dùng</h1>
          <p className="adm-subtitle">
            Quản lý tài khoản khách hàng và nhân viên trong hệ thống
          </p>
        </div>
        <div className="adm-header-actions">
          <Button
            className="adm-btn-default"
            icon={
              <LuRefreshCw
                size={15}
                className={usersFetching ? 'animate-spin' : ''}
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
            onClick={handleCreateUser}
          >
            Thêm người dùng
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              placeholder="Tìm tên, email, số điện thoại..."
              prefix={<LuSearch size={15} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              className="adm-search"
            />

            <Select
              placeholder="Tất cả trạng thái"
              className="adm-select"
              value={filters.status || undefined}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, status: value || '' }))
              }
              allowClear
            >
              <Option value="active">Hoạt động</Option>
              <Option value="inactive">Tạm khóa</Option>
            </Select>
          </div>

          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredUsers.length}</strong> / {users.length}{' '}
              người dùng
            </span>
          </div>
        </div>

        <Table
          className="adm-table"
          scroll={{ x: 860 }}
          loading={usersFetching}
          rowKey={(record) => record._id}
          dataSource={filteredUsers}
          columns={columns}
          pagination={{
            defaultPageSize: 10,
            showSizeChanger: true,
            showTotal: (total, range) =>
              `${range[0]}–${range[1]} trong ${total} người dùng`,
          }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy người dùng nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </div>

      {/* User Detail Preview Modal */}
      <Modal
        className="adm-modal"
        title={
          <div className="flex items-center gap-10">
            <UserAvatar
              name={previewUser?.name}
              src={previewUser?.avatar}
              size={34}
            />
            <span>Chi tiết người dùng</span>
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
            Chỉnh sửa
          </Button>,
        ]}
        width={580}
      >
        {previewUser && (
          <div style={{ padding: '16px 0' }}>
            <Descriptions column={1} bordered>
              <Descriptions.Item label="Tên người dùng">
                <Text strong>{previewUser.name}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Email">
                <Text code>{previewUser.email}</Text>
              </Descriptions.Item>

              <Descriptions.Item label="Số điện thoại">
                {previewUser.phone ? (
                  <Text>{previewUser.phone}</Text>
                ) : (
                  <Text type="secondary">Chưa cập nhật</Text>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Tuổi">
                <Text>{previewUser.age || 'Chưa cập nhật'}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Giới tính">
                <Text
                  color={
                    previewUser.gender === 'male'
                      ? 'blue'
                      : previewUser.gender === 'female'
                        ? 'pink'
                        : 'default'
                  }
                >
                  {previewUser.gender === 'male'
                    ? 'Nam'
                    : previewUser.gender === 'female'
                      ? 'Nữ'
                      : 'Chưa xác định'}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ">
                {previewUser.addresses?.length > 0 ? (
                  <div>
                    {previewUser.addresses.map((addr, index) => (
                      <div key={index} style={{ marginBottom: 4 }}>
                        <Text
                          className={`font-semibold ${addr.default ? 'text-red-500!' : ''}`}
                        >
                          {addr.default ? 'Mặc định: ' : 'Phụ: '}
                        </Text>
                        <Text>
                          {addr.specificAddress}, {addr.addressDetail}
                        </Text>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Text type="secondary">Chưa có địa chỉ</Text>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Badge
                  color={previewUser.isActive ? 'green' : 'red'}
                  text={previewUser.isActive ? 'Hoạt động' : 'Khóa'}
                />
              </Descriptions.Item>
            </Descriptions>
          </div>
        )}
      </Modal>

      {/* Create/Edit User Modal */}
      <Modal
        className="adm-modal"
        title={selectedUser ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}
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
            loading={submitLoading}
            onClick={() => form.submit()}
          >
            {selectedUser ? 'Lưu thay đổi' : 'Thêm người dùng'}
          </Button>,
        ]}
        width={760}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          autoComplete="off"
          initialValues={{
            isActive: true,
            userType: 'GUEST',
            addresses: [],
          }}
        >
          <Divider orientation="left">
            <span style={{ color: '#666', fontWeight: 500 }}>
              Thông tin cơ bản
            </span>
          </Divider>

          <Row gutter={16}>
            <Form.Item name="_id" hidden>
              <Input />
            </Form.Item>
            <Col span={8}>
              <Form.Item
                name="name"
                label="Tên người dùng"
                rules={[
                  { required: true, message: 'Vui lòng nhập tên người dùng!' },
                  { min: 2, message: 'Tên phải có ít nhất 2 ký tự!' },
                ]}
              >
                <Input
                  placeholder="Nhập tên người dùng"
                  prefix={<LuUser size={14} style={{ color: '#94a3b8' }} />}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="email"
                label="Email"
                rules={[
                  { required: true, message: 'Vui lòng nhập email!' },
                  { type: 'email', message: 'Email không hợp lệ!' },
                ]}
              >
                <Input
                  placeholder="Nhập email"
                  prefix={<LuMail size={14} style={{ color: '#94a3b8' }} />}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="age" label="Tuổi">
                <Input type="number" size="large" placeholder="Nhập tuổi" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="gender" label="Giới tính">
                <Select size="large" placeholder="Chọn giới tính" allowClear>
                  <Option value="male">Nam</Option>
                  <Option value="female">Nữ</Option>
                  <Option value="other">Khác</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label="Số điện thoại">
                <Input
                  placeholder="Nhập số điện thoại"
                  prefix={<LuPhone size={14} style={{ color: '#94a3b8' }} />}
                />
              </Form.Item>
            </Col>
          </Row>

          {!selectedUser && (
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="password"
                  label="Mật khẩu"
                  rules={[
                    { required: true, message: 'Vui lòng nhập mật khẩu!' },
                    { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
                  ]}
                >
                  <Input.Password size="large" placeholder="Nhập mật khẩu" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="confirmPassword"
                  label="Xác nhận mật khẩu"
                  dependencies={['password']}
                  rules={[
                    { required: true, message: 'Vui lòng xác nhận mật khẩu!' },
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (!value || getFieldValue('password') === value) {
                          return Promise.resolve();
                        }
                        return Promise.reject(
                          new Error('Mật khẩu không khớp!'),
                        );
                      },
                    }),
                  ]}
                >
                  <Input.Password
                    size="large"
                    placeholder="Xác nhận mật khẩu"
                  />
                </Form.Item>
              </Col>
            </Row>
          )}

          <Divider orientation="left">
            <span style={{ color: '#1890ff', fontWeight: 600 }}>Địa chỉ</span>
          </Divider>

          <Form.List name="addresses">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <div
                    key={key}
                    style={{
                      border: '1px solid #f0f0f0',
                      borderRadius: 8,
                      padding: 16,
                      marginBottom: 16,
                      backgroundColor: '#fafafa',
                    }}
                  >
                    <Row gutter={16} align="middle">
                      <Col span={22}>
                        <Text strong>Địa chỉ #{key + 1}</Text>
                      </Col>
                      <Col span={2} style={{ textAlign: 'right' }}>
                        <Button
                          className="adm-btn-icon is-danger"
                          icon={<LuTrash2 size={14} />}
                          onClick={() => remove(name)}
                        />
                      </Col>
                    </Row>

                    <Row gutter={16} style={{ marginTop: 12 }}>
                      <Col span={24}>
                        <Form.Item
                          {...restField}
                          name={[name, 'specificAddress']}
                          label="Địa chỉ cụ thể (số nhà, tên đường, thôn, xóm)"
                          rules={[
                            {
                              required: true,
                              message: 'Vui lòng nhập địa chỉ cụ thể!',
                            },
                          ]}
                        >
                          <Input.TextArea
                            placeholder="Ví dụ: số nhà, tên đường, thôn, xóm, ..."
                            autoSize={{ minRows: 1, maxRows: 3 }}
                          />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col span={24}>
                        <Form.Item
                          {...restField}
                          name={[name, 'addressDetail']}
                          label="Địa chỉ hành chính"
                          rules={[
                            {
                              required: true,
                              message: 'Vui lòng chọn địa chỉ!',
                            },
                          ]}
                        >
                          <div style={{ position: 'relative' }}>
                            <Input
                              readOnly
                              placeholder="Chọn địa chỉ"
                              value={
                                form.getFieldValue('addresses')?.[key]
                                  ?.addressDetail || ''
                              }
                              onClick={() => {
                                const newShowAddressDropdown = {};
                                newShowAddressDropdown[key] =
                                  !addressStates.showAddressDropdown[key];

                                setAddressStates((prev) => ({
                                  ...prev,
                                  showAddressDropdown: newShowAddressDropdown,
                                  activeAddressKey: newShowAddressDropdown[key]
                                    ? key
                                    : null,
                                  selectedPlace: 'Tỉnh/Thành phố',
                                  selectedProvince: {},
                                  selectedCommune: {},
                                  communes: [],
                                }));
                              }}
                              prefix={
                                <LuMapPin
                                  size={14}
                                  style={{ color: '#94a3b8' }}
                                />
                              }
                              style={{
                                borderRadius: 8,
                                padding: '10px 12px',
                                cursor: 'pointer',
                                backgroundColor: '#fff',
                              }}
                            />

                            {addressStates.showAddressDropdown[key] && (
                              <div
                                ref={(element) => {
                                  if (key === addressStates.activeAddressKey) {
                                    addressDropdownRef.current = element;
                                  }
                                }}
                                style={{
                                  backgroundColor: 'white',
                                  position: 'absolute',
                                  zIndex: 1000,
                                  top: '100%',
                                  marginTop: 8,
                                  left: 0,
                                  right: 0,
                                  borderRadius: 8,
                                  border: '1px solid #d9d9d9',
                                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                                  maxHeight: 300,
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'center',
                                    borderBottom: '1px solid #f0f0f0',
                                  }}
                                >
                                  {places.map((place, index) => (
                                    <div
                                      key={index}
                                      onClick={() =>
                                        setAddressStates((prev) => ({
                                          ...prev,
                                          selectedPlace: place,
                                        }))
                                      }
                                      style={{
                                        width: '50%',
                                        cursor: 'pointer',
                                        padding: '12px 8px',
                                        textAlign: 'center',
                                        fontSize: 14,
                                        borderBottom:
                                          addressStates.selectedPlace === place
                                            ? '2px solid #667eea'
                                            : '2px solid transparent',
                                        color:
                                          addressStates.selectedPlace === place
                                            ? '#667eea'
                                            : '#262626',
                                        fontWeight:
                                          addressStates.selectedPlace === place
                                            ? 500
                                            : 400,
                                      }}
                                    >
                                      {place}
                                    </div>
                                  ))}
                                </div>

                                <div
                                  style={{
                                    overflowY: 'auto',
                                    maxHeight: 200,
                                    padding: 8,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {addressStates.selectedPlace ===
                                    'Tỉnh/Thành phố' &&
                                    provinces.map(
                                      (province, index) => (
                                        <div
                                          key={index}
                                          onClick={() =>
                                            handleProvinceSelect(province, key)
                                          }
                                          style={{
                                            padding: '8px 12px',
                                            margin: '4px 0',
                                            borderRadius: 6,
                                            fontSize: 14,
                                            backgroundColor:
                                              addressStates.selectedProvince
                                                .name === province.name
                                                ? '#f6f6f6'
                                                : 'transparent',
                                            transition: 'background-color 0.2s',
                                          }}
                                          onMouseEnter={(e) => {
                                            if (
                                              addressStates.selectedProvince
                                                .name !== province.name
                                            ) {
                                              e.target.style.backgroundColor =
                                                '#f9f9f9';
                                            }
                                          }}
                                          onMouseLeave={(e) => {
                                            if (
                                              addressStates.selectedProvince
                                                .name !== province.name
                                            ) {
                                              e.target.style.backgroundColor =
                                                'transparent';
                                            }
                                          }}
                                        >
                                          {province.name}
                                        </div>
                                      ),
                                    )}

                                  {addressStates.selectedPlace ===
                                    'Quận/Huyện' &&
                                    addressStates.communes.map(
                                      (commune, index) => (
                                        <div
                                          key={index}
                                          onClick={() =>
                                            handleCommuneSelect(commune, key)
                                          }
                                          style={{
                                            padding: '8px 12px',
                                            margin: '4px 0',
                                            borderRadius: 6,
                                            fontSize: 14,
                                            backgroundColor:
                                              addressStates.selectedCommune
                                                .name === commune.name
                                                ? '#f6f6f6'
                                                : 'transparent',
                                            transition: 'background-color 0.2s',
                                          }}
                                          onMouseEnter={(e) => {
                                            if (
                                              addressStates.selectedCommune
                                                .name !== commune.name
                                            ) {
                                              e.target.style.backgroundColor =
                                                '#f9f9f9';
                                            }
                                          }}
                                          onMouseLeave={(e) => {
                                            if (
                                              addressStates.selectedCommune
                                                .name !== commune.name
                                            ) {
                                              e.target.style.backgroundColor =
                                                'transparent';
                                            }
                                          }}
                                        >
                                          {commune.name}
                                        </div>
                                      ),
                                    )}
                                </div>
                              </div>
                            )}
                          </div>
                        </Form.Item>
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col span={24}>
                        <Form.Item
                          {...restField}
                          name={[name, 'default']}
                          valuePropName="checked"
                          style={{ marginBottom: 0 }}
                        >
                          <Checkbox>Đặt làm địa chỉ mặc định</Checkbox>
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ))}

                <Form.Item>
                  <Button
                    type="dashed"
                    onClick={() => add({ addressDetail: '', default: false })}
                    block
                    icon={<LuPlus size={14} />}
                    style={{
                      borderRadius: 8,
                      height: 38,
                    }}
                  >
                    Thêm địa chỉ mới
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>

          <Divider orientation="left">
            <span style={{ color: '#1890ff', fontWeight: 600 }}>
              Phân loại & Trạng thái
            </span>
          </Divider>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="userType" label="Loại người dùng">
                <Select
                  placeholder="Chọn loại người dùng"
                  size="large"
                  style={{ borderRadius: 8 }}
                  allowClear
                >
                  <Option value="GUEST">
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                    >
                      <Text color="default">GUEST</Text>
                      <span>Khách</span>
                    </div>
                  </Option>
                  <Option value="NEW">
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                    >
                      <Text color="green">NEW</Text>
                      <span>Khách hàng mới</span>
                    </div>
                  </Option>
                  <Option value="MEMBER">
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                    >
                      <Text color="blue">MEMBER</Text>
                      <span>Thành viên</span>
                    </div>
                  </Option>
                  <Option value="VIP">
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                    >
                      <Text color="gold">VIP</Text>
                      <span>Khách VIP</span>
                    </div>
                  </Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="isActive"
                label="Trạng thái hoạt động"
                valuePropName="checked"
              >
                <Switch
                  checkedChildren="Hoạt động"
                  unCheckedChildren="Tạm khóa"
                  size="default"
                  style={{ backgroundColor: '#52c41a' }}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
};

export default UserManagement;
