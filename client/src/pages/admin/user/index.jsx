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
  InputNumber,
  Tooltip,
  Modal,
  Empty,
  Form,
  Select,
  Switch,
  Checkbox,
  Spin,
} from 'antd';
import { UserAvatar } from '@/components/app';
import {
  HiOutlineUser,
  HiOutlinePencilSquare,
  HiOutlineArrowPath,
  HiOutlineMagnifyingGlass,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineEnvelope,
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineMapPin,
  HiOutlinePhone,
  HiOutlineTag,
  HiOutlineChevronDown,
} from 'react-icons/hi2';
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
                icon={<HiOutlineEye size={16} />}
                onClick={() => {
                  setPreviewUser(record);
                  setPreviewVisible(true);
                }}
              />
            </Tooltip>
            <Button
              className="adm-btn-row"
              icon={<HiOutlinePencilSquare size={14} />}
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
              <HiOutlineArrowPath
                size={16}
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
            icon={<HiOutlinePlus size={17} />}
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
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              className="adm-search"
            />

            <Select
              placeholder="Tất cả trạng thái"
              suffixIcon={<HiOutlineChevronDown size={15} />}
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
        className="adm-modal is-subtle-body"
        title="Chi tiết người dùng"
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
          <div className="adm-modal-stack">
            <div className="adm-modal-section">
              <div className="flex items-center justify-between gap-12 flex-wrap">
                <div className="flex items-center gap-12 min-w-0">
                  <UserAvatar
                    name={previewUser.name}
                    src={previewUser.avatar}
                    size={46}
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
                  className={`adm-pill ${previewUser.isActive ? 'emerald' : 'rose'}`}
                >
                  <span className="adm-pill-dot" />
                  {previewUser.isActive ? 'Hoạt động' : 'Tạm khóa'}
                </span>
              </div>
            </div>

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineUser size={17} />
                  Thông tin cá nhân
                </span>
              </div>
              <div className="adm-kv-list">
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Số điện thoại</span>
                  <span className="adm-kv-val tabular-nums">
                    {previewUser.phone || (
                      <span className="text-[#94a3b8] font-normal">
                        Chưa cập nhật
                      </span>
                    )}
                  </span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Tuổi</span>
                  <span className="adm-kv-val tabular-nums">
                    {previewUser.age || (
                      <span className="text-[#94a3b8] font-normal">
                        Chưa cập nhật
                      </span>
                    )}
                  </span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Giới tính</span>
                  <span className="adm-kv-val">
                    {previewUser.gender === 'male'
                      ? 'Nam'
                      : previewUser.gender === 'female'
                        ? 'Nữ'
                        : previewUser.gender === 'other'
                          ? 'Khác'
                          : 'Chưa xác định'}
                  </span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Phân loại</span>
                  <span className="adm-kv-val">
                    <span className="adm-chip">
                      {previewUser.userType === 'VIP'
                        ? 'Khách VIP'
                        : previewUser.userType === 'MEMBER'
                          ? 'Thành viên'
                          : previewUser.userType === 'NEW'
                            ? 'Khách mới'
                            : 'Khách'}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineMapPin size={17} />
                  Địa chỉ ({previewUser.addresses?.length || 0})
                </span>
              </div>
              {previewUser.addresses?.length > 0 ? (
                <div className="flex flex-col gap-8">
                  {previewUser.addresses.map((addr, index) => (
                    <div
                      key={index}
                      className="p-10 px-12 rounded-lg border border-[#f1f5f9] bg-[#fafbfc] flex items-start justify-between gap-10"
                    >
                      <span className="text-[13px] text-[#334155] leading-relaxed">
                        {addr.specificAddress}
                        {addr.addressDetail ? `, ${addr.addressDetail}` : ''}
                      </span>
                      {addr.default && (
                        <span className="adm-pill rose shrink-0">Mặc định</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[13px] text-[#94a3b8]">
                  Chưa có địa chỉ nào được lưu.
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create/Edit User Modal */}
      <Modal
        className="adm-modal is-subtle-body"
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
        width={740}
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
          <Form.Item name="_id" hidden>
            <Input />
          </Form.Item>

          <div className="adm-modal-stack">
            {/* Section 1: Thông tin cơ bản */}
            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineUser size={17} />
                  Thông tin cơ bản
                </span>
              </div>

              <Row gutter={14}>
                <Col xs={24} sm={9}>
                  <Form.Item
                    name="name"
                    label="Họ và tên"
                    rules={[
                      {
                        required: true,
                        message: 'Vui lòng nhập tên người dùng',
                      },
                      { min: 2, message: 'Tên phải có ít nhất 2 ký tự' },
                    ]}
                  >
                    <Input
                      placeholder="Nhập họ và tên"
                      prefix={<HiOutlineUser size={15} />}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={9}>
                  <Form.Item
                    name="email"
                    label="Email"
                    rules={[
                      { required: true, message: 'Vui lòng nhập email' },
                      { type: 'email', message: 'Email không hợp lệ' },
                    ]}
                  >
                    <Input
                      placeholder="example@email.com"
                      prefix={<HiOutlineEnvelope size={15} />}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={6}>
                  <Form.Item name="age" label="Tuổi">
                    <InputNumber
                      min={1}
                      max={120}
                      placeholder="Nhập tuổi"
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={14}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="gender"
                    label="Giới tính"
                    className={selectedUser ? 'mb-0!' : undefined}
                  >
                    <Select
                      placeholder="Chọn giới tính"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      allowClear
                    >
                      <Option value="male">Nam</Option>
                      <Option value="female">Nữ</Option>
                      <Option value="other">Khác</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="phone"
                    label="Số điện thoại"
                    className={selectedUser ? 'mb-0!' : undefined}
                  >
                    <Input
                      placeholder="Nhập số điện thoại"
                      prefix={<HiOutlinePhone size={15} />}
                    />
                  </Form.Item>
                </Col>
              </Row>

              {!selectedUser && (
                <Row gutter={14}>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      name="password"
                      label="Mật khẩu"
                      className="mb-0!"
                      rules={[
                        { required: true, message: 'Vui lòng nhập mật khẩu' },
                        {
                          min: 6,
                          message: 'Mật khẩu phải có ít nhất 6 ký tự',
                        },
                      ]}
                    >
                      <Input.Password
                        placeholder="Nhập mật khẩu"
                        iconRender={(visible) =>
                          visible ? (
                            <HiOutlineEye size={16} />
                          ) : (
                            <HiOutlineEyeSlash size={16} />
                          )
                        }
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      name="confirmPassword"
                      label="Xác nhận mật khẩu"
                      className="mb-0!"
                      dependencies={['password']}
                      rules={[
                        {
                          required: true,
                          message: 'Vui lòng xác nhận mật khẩu',
                        },
                        ({ getFieldValue }) => ({
                          validator(_, value) {
                            if (!value || getFieldValue('password') === value) {
                              return Promise.resolve();
                            }
                            return Promise.reject(
                              new Error('Mật khẩu không khớp'),
                            );
                          },
                        }),
                      ]}
                    >
                      <Input.Password
                        placeholder="Nhập lại mật khẩu"
                        iconRender={(visible) =>
                          visible ? (
                            <HiOutlineEye size={16} />
                          ) : (
                            <HiOutlineEyeSlash size={16} />
                          )
                        }
                      />
                    </Form.Item>
                  </Col>
                </Row>
              )}
            </div>

            {/* Section 2: Địa chỉ */}
            <Form.List name="addresses">
              {(fields, { add, remove }) => (
                <div className="adm-modal-section">
                  <div className="adm-modal-section-title">
                    <span className="adm-modal-section-title-left">
                      <HiOutlineMapPin size={17} />
                      Địa chỉ ({fields.length})
                    </span>
                    <Button
                      size="small"
                      className="adm-btn-row"
                      icon={<HiOutlinePlus size={14} />}
                      onClick={() => add({ addressDetail: '', default: false })}
                    >
                      Thêm địa chỉ
                    </Button>
                  </div>

                  {fields.length === 0 ? (
                    <div className="py-16 px-12 rounded-lg border border-dashed border-[#e2e8f0] bg-[#fafbfc] text-center text-[13px] text-[#64748b]">
                      Chưa có địa chỉ nào. Nhấn &ldquo;Thêm địa chỉ&rdquo; nếu
                      cần lưu sẵn địa chỉ giao hàng.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-12">
                      {fields.map(({ key, name, ...restField }, index) => (
                        <div
                          key={key}
                          className="p-14 rounded-xl border border-[#eaecf0] bg-[#fafbfc]"
                        >
                          <div className="flex items-center justify-between mb-10">
                            <span className="text-[13px] font-semibold text-[#111827]">
                              Địa chỉ #{index + 1}
                            </span>
                            <Button
                              className="adm-btn-icon is-danger"
                              icon={<HiOutlineTrash size={15} />}
                              onClick={() => remove(name)}
                            />
                          </div>

                          <Row gutter={14}>
                            <Col xs={24} sm={12}>
                              <Form.Item
                                {...restField}
                                name={[name, 'specificAddress']}
                                label="Địa chỉ cụ thể"
                                rules={[
                                  {
                                    required: true,
                                    message: 'Vui lòng nhập địa chỉ cụ thể',
                                  },
                                ]}
                              >
                                <Input placeholder="Số nhà, tên đường, thôn/xóm..." />
                              </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                              <Form.Item
                                {...restField}
                                name={[name, 'addressDetail']}
                                label="Tỉnh/Thành phố & Quận/Huyện"
                                rules={[
                                  {
                                    required: true,
                                    message: 'Vui lòng chọn địa chỉ hành chính',
                                  },
                                ]}
                              >
                                <div className="relative">
                                  <Input
                                    readOnly
                                    placeholder="Chọn Tỉnh/TP, Quận/Huyện"
                                    value={
                                      form.getFieldValue([
                                        'addresses',
                                        name,
                                        'addressDetail',
                                      ]) || ''
                                    }
                                    onClick={() => {
                                      const nextDropdown = {};
                                      nextDropdown[name] =
                                        !addressStates.showAddressDropdown[
                                          name
                                        ];

                                      setAddressStates((prev) => ({
                                        ...prev,
                                        showAddressDropdown: nextDropdown,
                                        activeAddressKey: nextDropdown[name]
                                          ? name
                                          : null,
                                        selectedPlace: 'Tỉnh/Thành phố',
                                        selectedProvince: {},
                                        selectedCommune: {},
                                        communes: [],
                                      }));
                                    }}
                                    prefix={<HiOutlineMapPin size={15} />}
                                    style={{
                                      cursor: 'pointer',
                                      backgroundColor: '#ffffff',
                                    }}
                                  />

                                  {addressStates.showAddressDropdown[name] && (
                                    <div
                                      ref={(element) => {
                                        if (
                                          name ===
                                          addressStates.activeAddressKey
                                        ) {
                                          addressDropdownRef.current = element;
                                        }
                                      }}
                                      style={{
                                        backgroundColor: '#ffffff',
                                        position: 'absolute',
                                        zIndex: 1000,
                                        top: '100%',
                                        marginTop: 6,
                                        left: 0,
                                        right: 0,
                                        borderRadius: 10,
                                        border: '1px solid #e2e8f0',
                                        boxShadow:
                                          '0 10px 28px rgba(15, 23, 42, 0.12)',
                                        maxHeight: 280,
                                        overflow: 'hidden',
                                      }}
                                    >
                                      <div className="flex border-b border-[#f1f5f9]">
                                        {places.map((place, placeIdx) => (
                                          <div
                                            key={placeIdx}
                                            onClick={() =>
                                              setAddressStates((prev) => ({
                                                ...prev,
                                                selectedPlace: place,
                                              }))
                                            }
                                            style={{
                                              width: '50%',
                                              cursor: 'pointer',
                                              padding: '10px 8px',
                                              textAlign: 'center',
                                              fontSize: 13,
                                              borderBottom:
                                                addressStates.selectedPlace ===
                                                place
                                                  ? '2px solid #cb1c22'
                                                  : '2px solid transparent',
                                              color:
                                                addressStates.selectedPlace ===
                                                place
                                                  ? '#cb1c22'
                                                  : '#64748b',
                                              fontWeight:
                                                addressStates.selectedPlace ===
                                                place
                                                  ? 600
                                                  : 500,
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
                                          padding: 6,
                                        }}
                                      >
                                        {addressStates.selectedPlace ===
                                          'Tỉnh/Thành phố' &&
                                          provinces.map(
                                            (province, provIdx) => {
                                              const isSelected =
                                                addressStates.selectedProvince
                                                  .name === province.name;
                                              return (
                                                <div
                                                  key={provIdx}
                                                  onClick={() =>
                                                    handleProvinceSelect(
                                                      province,
                                                      name,
                                                    )
                                                  }
                                                  className={`px-10 py-8 rounded-md text-[13px] cursor-pointer transition-colors ${
                                                    isSelected
                                                      ? 'bg-[#fef2f2] text-[#cb1c22] font-medium'
                                                      : 'text-[#334155] hover:bg-[#f8fafc]'
                                                  }`}
                                                >
                                                  {province.name}
                                                </div>
                                              );
                                            },
                                          )}

                                        {addressStates.selectedPlace ===
                                          'Quận/Huyện' &&
                                          addressStates.communes.map(
                                            (commune, comIdx) => {
                                              const isSelected =
                                                addressStates.selectedCommune
                                                  .name === commune.name;
                                              return (
                                                <div
                                                  key={comIdx}
                                                  onClick={() =>
                                                    handleCommuneSelect(
                                                      commune,
                                                      name,
                                                    )
                                                  }
                                                  className={`px-10 py-8 rounded-md text-[13px] cursor-pointer transition-colors ${
                                                    isSelected
                                                      ? 'bg-[#fef2f2] text-[#cb1c22] font-medium'
                                                      : 'text-[#334155] hover:bg-[#f8fafc]'
                                                  }`}
                                                >
                                                  {commune.name}
                                                </div>
                                              );
                                            },
                                          )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </Form.Item>
                            </Col>
                          </Row>

                          <Form.Item
                            {...restField}
                            name={[name, 'default']}
                            valuePropName="checked"
                            className="mb-0!"
                          >
                            <Checkbox>Đặt làm địa chỉ mặc định</Checkbox>
                          </Form.Item>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Form.List>

            {/* Section 3: Phân loại & Trạng thái */}
            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineTag size={17} />
                  Phân loại & Trạng thái
                </span>
              </div>

              <Row gutter={14} align="middle">
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="userType"
                    label="Loại người dùng"
                    className="mb-0!"
                  >
                    <Select
                      placeholder="Chọn loại người dùng"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      allowClear
                    >
                      <Option value="GUEST">Khách (GUEST)</Option>
                      <Option value="NEW">Khách hàng mới (NEW)</Option>
                      <Option value="MEMBER">Thành viên (MEMBER)</Option>
                      <Option value="VIP">Khách VIP (VIP)</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="isActive"
                    label="Trạng thái tài khoản"
                    valuePropName="checked"
                    className="mb-0!"
                  >
                    <Switch
                      checkedChildren="Hoạt động"
                      unCheckedChildren="Tạm khóa"
                    />
                  </Form.Item>
                </Col>
              </Row>
            </div>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default UserManagement;
