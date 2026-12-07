import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Space,
  Card,
  Typography,
  message,
  Popconfirm,
  Tag,
  Row,
  Col,
  Statistic,
  Divider,
  Select,
  DatePicker,
  Switch,
  Progress,
  Tooltip,
  Badge,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  ReloadOutlined,
  GiftOutlined,
  PercentageOutlined,
  CalendarOutlined,
  EyeOutlined,
  DollarOutlined,
  CreditCardOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import Policy from '@/services/policy';
import { callFetchCategories } from '@/services/apis';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { Title, Text } = Typography;
const { TextArea } = Input;
const { RangePicker } = DatePicker;
const { Option } = Select;

const PromotionManagement = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [searchForm] = Form.useForm();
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

  const loading = isLoading || isFetching || submitting;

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
      message.success('Xóa thành công');
      invalidatePromotions();
    } catch (error) {
      message.error('Lỗi khi xóa');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    document.title = 'Quản lý chương trình khuyến mãi';
  }, []);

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
        message.success('Cập nhật thành công');
      } else {
        await Policy.createPromotions(formData);
        message.success('Thêm mới thành công');
      }

      setIsModalOpen(false);
      form.resetFields();
      invalidatePromotions();
    } catch (error) {
      message.error('Lỗi khi lưu dữ liệu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSearch = (values) => {
    setSearchText(values.search || '');
  };

  const getPromotionStatus = (promotion) => {
    if (!promotion.isActive) return 'inactive';
    const now = dayjs();
    const start = dayjs(promotion.startDate);
    const end = dayjs(promotion.endDate);

    if (now.isBefore(start)) return 'upcoming';
    if (now.isAfter(end)) return 'expired';
    return 'active';
  };

  const filteredData = promotion?.filter((item) => {
    const matchesSearch = item.title
      .toLowerCase()
      .includes(searchText.toLowerCase());
    const status = getPromotionStatus(item);
    const matchesStatus = statusFilter === 'all' || status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const formatValue = (valueType, value) => {
    if (valueType === 'percent') {
      return `${value}%`;
    }
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(value);
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(price);
  };

  const getPaymentMethodLabel = (method) => {
    const methods = {
      CASH: 'Tiền mặt',
      VNPAY: 'VNPay',
      BANK: 'Chuyển khoản',
      COD: 'Thanh toán khi nhận hàng',
    };
    return methods[method] || method;
  };

  const reloadTable = () => {
    refetch();
  };
  const getStatusTag = (promotion) => {
    const status = getPromotionStatus(promotion);
    const configs = {
      active: { color: 'green', text: 'Đang áp dụng' },
      upcoming: { color: 'blue', text: 'Sắp diễn ra' },
      expired: { color: 'red', text: 'Đã hết hạn' },
      inactive: { color: 'gray', text: 'Vô hiệu hóa' },
    };
    const config = configs[status];
    return <Badge color={config.color} text={config.text} />;
  };

  const columns = [
    {
      title: 'Tiêu đề',
      dataIndex: 'title',
      key: 'title',
      width: '20%',
      render: (text) => <Text strong>{text}</Text>,
    },
    {
      title: 'Giá trị',
      key: 'value',
      width: '12%',
      render: (_, record) => (
        <div className="flex items-center">
          <Text strong>{formatValue(record.valueType, record.value)}</Text>
        </div>
      ),
    },
    {
      title: 'Danh mục áp dụng',
      key: 'categories',
      width: '15%',
      render: (_, record) => (
        <div>
          {record.categories && record.categories.length > 0 ? (
            record.categories.map((catId) => {
              const cat = categories.find((c) => c._id === catId);
              return (
                <Tag key={catId} color="blue" className="mr-1 mb-1">
                  {cat ? cat.name : 'Unknown'}
                </Tag>
              );
            })
          ) : (
            <Tag color="green">Tất cả</Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Thời gian áp dụng',
      key: 'duration',
      width: '18%',
      render: (_, record) => (
        <div className="text-sm">
          <div>Từ: {dayjs(record.startDate).format('DD/MM/YYYY HH:mm')}</div>
          <div>Đến: {dayjs(record.endDate).format('DD/MM/YYYY HH:mm')}</div>
        </div>
      ),
    },
    {
      title: 'Điều kiện',
      key: 'conditions',
      width: '15%',
      render: (_, record) => (
        <div className="text-sm">
          {record.conditions?.minOrder > 0 && (
            <div>Đơn tối thiểu: {formatPrice(record.conditions.minOrder)}</div>
          )}
          {record.conditions?.payment && (
            <div className="flex items-center mt-1">
              <CreditCardOutlined className="mr-1" />
              {getPaymentMethodLabel(record.conditions.payment)}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: '12%',
      render: (_, record) => getStatusTag(record),
    },

    {
      title: 'Hành động',
      key: 'actions',
      width: '15%',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="primary"
            ghost
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xóa khuyến mãi"
            description="Bạn có chắc chắn muốn xóa khuyến mãi này?"
            onConfirm={() => handleDelete(record._id)}
            okText="Có"
            cancelText="Không"
          >
            <Button danger size="small" icon={<DeleteOutlined />}>
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const stats = {
    total: promotion?.length,
    active: promotion?.filter((item) => getPromotionStatus(item) === 'active')
      .length,
    upcoming: promotion?.filter(
      (item) => getPromotionStatus(item) === 'upcoming',
    ).length,
    expired: promotion?.filter((item) => getPromotionStatus(item) === 'expired')
      .length,
  };

  return (
    <div className="p-6  min-h-screen">
      <div>
        <div className="mb-6">
          <Title level={2} className="!mb-2">
            <GiftOutlined className="mr-2" />
            Quản lý chương trình khuyến mãi
          </Title>
          <Text type="secondary">
            Quản lý các chương trình khuyến mãi và ưu đãi
          </Text>
        </div>

        <Row gutter={16} className="mb-6">
          <Col span={6}>
            <Card>
              <Statistic
                title="Tổng số khuyến mãi"
                value={stats.total}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="Đang áp dụng"
                value={stats.active}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="Sắp diễn ra"
                value={stats.upcoming}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="Đã hết hạn"
                value={stats.expired}
                valueStyle={{ color: '#ff4d4f' }}
              />
            </Card>
          </Col>
        </Row>
        <Card className="mb-6">
          <Row gutter={[16, 16]} align="middle">
            <Col flex="auto">
              <Space>
                <Form form={searchForm} onFinish={handleSearch} layout="inline">
                  <Form.Item name="search" className="mb-0">
                    <Input
                      placeholder="Tìm kiếm theo tiêu đề..."
                      prefix={<SearchOutlined />}
                      className="w-80"
                      allowClear
                    />
                  </Form.Item>
                  <Form.Item className="mb-0">
                    <Button type="primary" htmlType="submit">
                      Tìm kiếm
                    </Button>
                  </Form.Item>
                </Form>
                <Select
                  value={statusFilter}
                  onChange={setStatusFilter}
                  className="w-[150px]"
                >
                  <Option value="all">Tất cả</Option>
                  <Option value="active">Đang áp dụng</Option>
                  <Option value="upcoming">Sắp diễn ra</Option>
                  <Option value="expired">Đã hết hạn</Option>
                  <Option value="inactive">Vô hiệu hóa</Option>
                </Select>
              </Space>
            </Col>
            <Col>
              <Space>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={() => {
                    searchForm.resetFields();
                    setStatusFilter('all');
                    setSearchText('');
                    reloadTable();
                  }}
                  loading={loading}
                >
                  Làm mới
                </Button>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAdd}
                >
                  Thêm mới
                </Button>
              </Space>
            </Col>
          </Row>
        </Card>

        {/* Table */}
        <Card>
          <Table
            columns={columns}
            dataSource={filteredData}
            loading={loading}
            rowKey="_id"
            pagination={{
              pageSize: 10,
            }}
          />
        </Card>

        {/* Modal */}
        <Modal
          title={editingRecord ? 'Cập nhật khuyến mãi' : 'Thêm khuyến mãi'}
          open={isModalOpen}
          onCancel={() => setIsModalOpen(false)}
          footer={null}
          width={700}
        >
          <Divider />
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
            <Form.Item
              name="title"
              label="Tiêu đề khuyến mãi"
              rules={[
                { required: true, message: 'Vui lòng nhập tiêu đề!' },
                { min: 5, message: 'Tiêu đề phải có ít nhất 5 ký tự!' },
              ]}
            >
              <Input placeholder="Nhập tiêu đề khuyến mãi..." />
            </Form.Item>

            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="valueType"
                  label="Loại giá trị"
                  rules={[
                    { required: true, message: 'Vui lòng chọn loại giá trị!' },
                  ]}
                >
                  <Select placeholder="Chọn loại giá trị">
                    <Option value="percent">Phần trăm (%)</Option>
                    <Option value="fixed">Số tiền cố định (VND)</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="value"
                  label="Giá trị"
                  rules={[
                    { required: true, message: 'Vui lòng nhập giá trị!' },
                    {
                      type: 'number',
                      min: 0,
                      message: 'Giá trị phải lớn hơn 0!',
                    },
                  ]}
                >
                  <InputNumber
                    placeholder="Nhập giá trị..."
                    min={0}
                    className="w-full"
                    formatter={(value) =>
                      form.getFieldValue('valueType') === 'percent'
                        ? `${value}`
                        : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                    }
                    parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                    addonAfter={
                      <Form.Item name="valueType" noStyle>
                        {({ getFieldValue }) =>
                          getFieldValue('valueType') === 'percent' ? '%' : 'VND'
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
                { required: true, message: 'Vui lòng chọn thời gian áp dụng!' },
              ]}
            >
              <RangePicker
                showTime
                format="DD/MM/YYYY HH:mm"
                placeholder={['Ngày bắt đầu', 'Ngày kết thúc']}
                className="w-full"
              />
            </Form.Item>

            <Form.Item
              name="categories"
              label="Danh mục áp dụng (Để trống nếu áp dụng cho tất cả)"
            >
              <Select
                mode="multiple"
                placeholder="Chọn danh mục áp dụng"
                allowClear
                filterOption={(input, option) =>
                  option.children.toLowerCase().indexOf(input.toLowerCase()) >=
                  0
                }
              >
                {categories.map((cat) => (
                  <Option key={cat._id} value={cat._id}>
                    {cat.name}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Divider orientation="left">Điều kiện áp dụng</Divider>

            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="minOrder"
                  label="Đơn hàng tối thiểu"
                  rules={[
                    {
                      type: 'number',
                      min: 0,
                      message: 'Giá trị phải lớn hơn hoặc bằng 0!',
                    },
                  ]}
                >
                  <InputNumber
                    placeholder="Nhập giá trị đơn hàng tối thiểu..."
                    min={0}
                    className="w-full"
                    formatter={(value) =>
                      `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                    }
                    parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                    addonAfter="VND"
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="payment" label="Phương thức thanh toán">
                  <Select
                    placeholder="Chọn phương thức thanh toán (tùy chọn)"
                    allowClear
                  >
                    <Option value="CASH">Tiền mặt</Option>
                    <Option value="VNPAY">VNPay</Option>
                    <Option value="BANK">Chuyển khoản</Option>
                    <Option value="COD">Thanh toán khi nhận hàng</Option>
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              name="isActive"
              label="Trạng thái"
              valuePropName="checked"
            >
              <Switch checkedChildren="Kích hoạt" unCheckedChildren="Tắt" />
            </Form.Item>

            <div className="flex justify-end space-x-2 mt-6">
              <Button onClick={() => setIsModalOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {editingRecord ? 'Cập nhật' : 'Thêm mới'}
              </Button>
            </div>
          </Form>
        </Modal>
      </div>
    </div>
  );
};

export default PromotionManagement;
