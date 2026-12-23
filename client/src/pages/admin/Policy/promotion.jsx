import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  message,
  Popconfirm,
  Row,
  Col,
  Select,
  DatePicker,
  Switch,
  Empty,
  Tooltip,
  Spin,
} from 'antd';
import {
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineGift,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineXCircle,
  HiOutlineCreditCard,
  HiOutlineChevronDown,
  HiOutlineCalendarDays,
  HiOutlineExclamationCircle,
} from 'react-icons/hi2';
import dayjs from 'dayjs';
import Policy from '@/services/policy';
import { callFetchCategories } from '@/services/apis';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import { formatCurrency } from '@/helpers';

const { RangePicker } = DatePicker;
const { Option } = Select;

const STATUS_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'active', label: 'Đang áp dụng' },
  { key: 'upcoming', label: 'Sắp diễn ra' },
  { key: 'expired', label: 'Đã hết hạn' },
  { key: 'inactive', label: 'Tạm tắt' },
];

const PromotionManagement = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const {
    data: promotion = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.promotions,
    queryFn: async () => {
      const res = await Policy.getAllPromotions();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.admin.categories,
    queryFn: async () => {
      const res = await callFetchCategories();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    document.title = 'Quản lý khuyến mãi';
  }, []);

  const invalidatePromotions = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.promotions });
    queryClient.invalidateQueries({ queryKey: ['promotions'] });
  };

  const handleAdd = () => {
    setEditingRecord(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (record) => {
    setEditingRecord(record);
    form.setFieldsValue({
      title: record.title,
      valueType: record.valueType,
      value: record.value,
      dateRange: [dayjs(record.startDate), dayjs(record.endDate)],
      minOrder: record.conditions?.minOrder || 0,
      payment: record.conditions?.payment || undefined,
      isActive: record.isActive,
      categories: record.categories || [],
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    setSubmitting(true);
    try {
      await Policy.deletePromotions(id);
      message.success('Đã xóa khuyến mãi');
      invalidatePromotions();
    } catch {
      message.error('Lỗi khi xóa khuyến mãi');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      const formData = {
        title: values.title,
        valueType: values.valueType,
        value: values.value,
        startDate: values.dateRange[0].toISOString(),
        endDate: values.dateRange[1].toISOString(),
        conditions: {
          minOrder: values.minOrder || 0,
          ...(values.payment && { payment: values.payment }),
        },
        isActive: values.isActive,
        categories: values.categories || [],
      };

      if (editingRecord) {
        await Policy.updatePromotions(editingRecord._id, formData);
        message.success('Cập nhật khuyến mãi thành công');
      } else {
        await Policy.createPromotions(formData);
        message.success('Thêm khuyến mãi thành công');
      }

      setIsModalOpen(false);
      form.resetFields();
      invalidatePromotions();
    } catch {
      message.error('Lỗi khi lưu khuyến mãi');
    } finally {
      setSubmitting(false);
    }
  };

  const getPromotionStatus = (item) => {
    if (!item.isActive) return 'inactive';
    const now = dayjs();
    if (now.isBefore(dayjs(item.startDate))) return 'upcoming';
    if (now.isAfter(dayjs(item.endDate))) return 'expired';
    return 'active';
  };

  const stats = useMemo(
    () => ({
      all: promotion.length,
      active: promotion.filter((i) => getPromotionStatus(i) === 'active')
        .length,
      upcoming: promotion.filter((i) => getPromotionStatus(i) === 'upcoming')
        .length,
      expired: promotion.filter((i) => getPromotionStatus(i) === 'expired')
        .length,
      inactive: promotion.filter((i) => getPromotionStatus(i) === 'inactive')
        .length,
    }),
    [promotion],
  );

  const filteredData = useMemo(
    () =>
      promotion.filter((item) => {
        const matchesSearch = (item.title || '')
          .toLowerCase()
          .includes(searchText.trim().toLowerCase());
        const matchesStatus =
          statusFilter === 'all' || getPromotionStatus(item) === statusFilter;
        return matchesSearch && matchesStatus;
      }),
    [promotion, searchText, statusFilter],
  );

  const getPaymentMethodLabel = (method) => {
    const methods = {
      CASH: 'Tiền mặt',
      VNPAY: 'VNPay',
      BANK: 'Chuyển khoản',
      COD: 'COD',
    };
    return methods[method] || method;
  };

  const renderStatusPill = (item) => {
    const status = getPromotionStatus(item);
    const map = {
      active: { tone: 'emerald', text: 'Đang áp dụng' },
      upcoming: { tone: 'blue', text: 'Sắp diễn ra' },
      expired: { tone: 'rose', text: 'Đã hết hạn' },
      inactive: { tone: 'slate', text: 'Tạm tắt' },
    };
    const cfg = map[status];
    return (
      <span className={`adm-pill ${cfg.tone}`}>
        <span className="adm-pill-dot" />
        {cfg.text}
      </span>
    );
  };

  const columns = [
    {
      title: 'Chương trình',
      dataIndex: 'title',
      key: 'title',
      width: 240,
      render: (text) => (
        <span className="text-[13.5px] font-medium text-[#111827]">{text}</span>
      ),
    },
    {
      title: 'Mức ưu đãi',
      key: 'value',
      width: 130,
      render: (_, record) => (
        <span className="text-[13.5px] font-semibold text-[#cb1c22] tabular-nums">
          {record.valueType === 'percent'
            ? `-${record.value}%`
            : `-${formatCurrency(record.value)}₫`}
        </span>
      ),
    },
    {
      title: 'Danh mục áp dụng',
      key: 'categories',
      width: 180,
      render: (_, record) => (
        <div className="flex items-center gap-6 flex-wrap">
          {record.categories && record.categories.length > 0 ? (
            record.categories.map((catId) => {
              const cat = categories.find((c) => c._id === catId);
              return (
                <span key={catId} className="adm-chip">
                  {cat ? cat.name : 'Danh mục'}
                </span>
              );
            })
          ) : (
            <span className="adm-pill emerald">Tất cả</span>
          )}
        </div>
      ),
    },
    {
      title: 'Thời gian áp dụng',
      key: 'duration',
      width: 190,
      render: (_, record) => (
        <div className="text-[12.5px] text-[#64748b] tabular-nums">
          <div>Từ: {dayjs(record.startDate).format('DD/MM/YYYY HH:mm')}</div>
          <div>Đến: {dayjs(record.endDate).format('DD/MM/YYYY HH:mm')}</div>
        </div>
      ),
    },
    {
      title: 'Điều kiện',
      key: 'conditions',
      width: 180,
      render: (_, record) => (
        <div className="text-[12.5px] text-[#475569] flex flex-col gap-3">
          {record.conditions?.minOrder > 0 ? (
            <span>Đơn tối thiểu {formatCurrency(record.conditions.minOrder)}₫</span>
          ) : (
            <span className="text-[#94a3b8]">Không giới hạn đơn</span>
          )}
          {record.conditions?.payment && (
            <span className="inline-flex items-center gap-4 text-[#64748b]">
              <HiOutlineCreditCard size={13} />
              {getPaymentMethodLabel(record.conditions.payment)}
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 140,
      render: (_, record) => renderStatusPill(record),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 120,
      align: 'center',
      render: (_, record) => (
        <div className="inline-flex items-center gap-6">
          <Button
            className="adm-btn-row"
            icon={<HiOutlinePencilSquare size={14} />}
            onClick={() => handleEdit(record)}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xóa khuyến mãi này?"
            icon={
              <HiOutlineExclamationCircle
                size={17}
                style={{ color: '#d97706', marginRight: 6 }}
              />
            }
            onConfirm={() => handleDelete(record._id)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Xóa">
              <Button
                className="adm-btn-icon is-danger"
                icon={<HiOutlineTrash size={16} />}
              />
            </Tooltip>
          </Popconfirm>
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
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Chương trình khuyến mãi</h1>
          <p className="adm-subtitle">
            Thiết lập mã ưu đãi, thời gian áp dụng và điều kiện đơn hàng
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
            onClick={handleAdd}
          >
            Thêm khuyến mãi
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="adm-kpi-grid">
        <div
          className="adm-kpi-card is-clickable"
          onClick={() => setStatusFilter('all')}
        >
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng khuyến mãi</span>
            <span className="adm-kpi-icon slate">
              <HiOutlineGift size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.all}</div>
          <span className="adm-kpi-caption">Tất cả chương trình</span>
        </div>

        <div
          className={`adm-kpi-card is-clickable${statusFilter === 'active' ? ' is-active' : ''}`}
          onClick={() =>
            setStatusFilter((prev) => (prev === 'active' ? 'all' : 'active'))
          }
        >
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Đang áp dụng</span>
            <span className="adm-kpi-icon emerald">
              <HiOutlineCheckCircle size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.active}</div>
          <span className="adm-kpi-caption">Đang có hiệu lực</span>
        </div>

        <div
          className={`adm-kpi-card is-clickable${statusFilter === 'upcoming' ? ' is-active' : ''}`}
          onClick={() =>
            setStatusFilter((prev) =>
              prev === 'upcoming' ? 'all' : 'upcoming',
            )
          }
        >
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Sắp diễn ra</span>
            <span className="adm-kpi-icon blue">
              <HiOutlineClock size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.upcoming}</div>
          <span className="adm-kpi-caption">Đã lên lịch trước</span>
        </div>

        <div
          className={`adm-kpi-card is-clickable${statusFilter === 'expired' ? ' is-active' : ''}`}
          onClick={() =>
            setStatusFilter((prev) => (prev === 'expired' ? 'all' : 'expired'))
          }
        >
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Đã hết hạn</span>
            <span className="adm-kpi-icon rose">
              <HiOutlineXCircle size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.expired}</div>
          <span className="adm-kpi-caption">Quá thời gian áp dụng</span>
        </div>
      </div>

      {/* Main Panel */}
      <div className="adm-panel">
        <div className="adm-tabs" role="tablist">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              className={`adm-tab${statusFilter === tab.key ? ' is-active' : ''}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="adm-tab-count">{stats[tab.key] ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm kiếm theo tiêu đề khuyến mãi..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredData.length}</strong> /{' '}
              {promotion.length} chương trình
            </span>
          </div>
        </div>

        <Table
          className="adm-table"
          columns={columns}
          dataSource={filteredData}
          rowKey="_id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1020 }}
          locale={{
            emptyText: (
              <Empty
                description="Không có chương trình khuyến mãi nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </div>

      <Modal
        className="adm-modal is-subtle-body"
        title={editingRecord ? 'Cập nhật khuyến mãi' : 'Thêm khuyến mãi mới'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        centered
        footer={[
          <Button
            key="cancel"
            className="adm-btn-default"
            style={{ height: 36 }}
            onClick={() => setIsModalOpen(false)}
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
            {editingRecord ? 'Lưu thay đổi' : 'Thêm mới'}
          </Button>,
        ]}
        width={680}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            isActive: true,
            valueType: 'percent',
            minOrder: 0,
          }}
        >
          <div className="adm-modal-stack">
            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineGift size={17} />
                  Thông tin chương trình
                </span>
              </div>

              <Form.Item
                name="title"
                label="Tiêu đề khuyến mãi"
                rules={[
                  { required: true, message: 'Vui lòng nhập tiêu đề' },
                  { min: 5, message: 'Tiêu đề cần ít nhất 5 ký tự' },
                ]}
              >
                <Input placeholder="VD: Giảm 10% đơn điện thoại cuối tuần" />
              </Form.Item>

              <Row gutter={14}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="valueType"
                    label="Loại giảm giá"
                    rules={[
                      { required: true, message: 'Vui lòng chọn loại' },
                    ]}
                  >
                    <Select
                      placeholder="Chọn loại giảm giá"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                    >
                      <Option value="percent">Phần trăm (%)</Option>
                      <Option value="fixed">Số tiền cố định (₫)</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="value"
                    label="Giá trị ưu đãi"
                    rules={[
                      { required: true, message: 'Vui lòng nhập giá trị' },
                      {
                        type: 'number',
                        min: 0,
                        message: 'Giá trị phải lớn hơn 0',
                      },
                    ]}
                  >
                    <InputNumber
                      min={0}
                      className="w-full"
                      placeholder="Nhập mức giảm"
                      formatter={(value) =>
                        form.getFieldValue('valueType') === 'percent'
                          ? `${value}`
                          : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                      }
                      parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                      addonAfter={
                        <Form.Item
                          shouldUpdate={(prev, cur) =>
                            prev.valueType !== cur.valueType
                          }
                          noStyle
                        >
                          {({ getFieldValue }) =>
                            getFieldValue('valueType') === 'percent' ? '%' : '₫'
                          }
                        </Form.Item>
                      }
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                name="dateRange"
                label="Thời gian áp dụng"
                rules={[
                  {
                    required: true,
                    message: 'Vui lòng chọn thời gian áp dụng',
                  },
                ]}
              >
                <RangePicker
                  showTime
                  format="DD/MM/YYYY HH:mm"
                  placeholder={['Ngày bắt đầu', 'Ngày kết thúc']}
                  suffixIcon={<HiOutlineCalendarDays size={15} />}
                  className="w-full"
                />
              </Form.Item>

              <Form.Item
                name="categories"
                label="Danh mục áp dụng (để trống nếu áp dụng tất cả)"
                className="mb-0!"
              >
                <Select
                  mode="multiple"
                  placeholder="Chọn danh mục áp dụng"
                  suffixIcon={<HiOutlineChevronDown size={15} />}
                  allowClear
                  optionFilterProp="children"
                >
                  {categories.map((cat) => (
                    <Option key={cat._id} value={cat._id}>
                      {cat.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </div>

            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineCreditCard size={17} />
                  Điều kiện & Kích hoạt
                </span>
              </div>

              <Row gutter={14} align="middle">
                <Col xs={24} sm={10}>
                  <Form.Item
                    name="minOrder"
                    label="Đơn hàng tối thiểu"
                    className="mb-0!"
                    rules={[
                      {
                        type: 'number',
                        min: 0,
                        message: 'Giá trị phải lớn hơn hoặc bằng 0',
                      },
                    ]}
                  >
                    <InputNumber
                      min={0}
                      className="w-full"
                      placeholder="VD: 500,000"
                      formatter={(value) =>
                        `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                      }
                      parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                      addonAfter="₫"
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={9}>
                  <Form.Item
                    name="payment"
                    label="Phương thức thanh toán"
                    className="mb-0!"
                  >
                    <Select
                      placeholder="Tất cả phương thức"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      allowClear
                    >
                      <Option value="CASH">Tiền mặt</Option>
                      <Option value="VNPAY">VNPay</Option>
                      <Option value="BANK">Chuyển khoản</Option>
                      <Option value="COD">Thanh toán khi nhận hàng</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={5}>
                  <Form.Item
                    name="isActive"
                    label="Kích hoạt"
                    valuePropName="checked"
                    className="mb-0!"
                  >
                    <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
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

export default PromotionManagement;
