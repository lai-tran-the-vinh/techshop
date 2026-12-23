import React, { useState, useEffect } from 'react';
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
  HiOutlineShieldCheck,
  HiOutlineClock,
  HiOutlineChevronDown,
  HiOutlineExclamationCircle,
} from 'react-icons/hi2';
import Policy from '@/services/policy';
import { formatCurrency } from '@/helpers';
import { callFetchCategories } from '@/services/apis';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { TextArea } = Input;
const { Option } = Select;

const WarrantyPolicyManagement = () => {
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [searchText, setSearchText] = useState('');

  const {
    data: warrantyPolicy = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.warranties,
    queryFn: async () => {
      const res = await Policy.getAllWarranties();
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
    document.title = 'Quản lý chính sách bảo hành';
  }, []);

  const invalidateWarranties = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.warranties });
    queryClient.invalidateQueries({ queryKey: ['warranties'] });
  };

  const handleAdd = () => {
    setEditingRecord(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleEdit = (record) => {
    setEditingRecord(record);
    form.setFieldsValue({
      name: record.name,
      description: record.description,
      durationMonths: record.durationMonths,
      price: record.price,
      categories: record.categories || [],
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    setSubmitting(true);
    try {
      await Policy.deleteWarranties(id);
      message.success('Đã xóa chính sách bảo hành');
      invalidateWarranties();
    } catch {
      message.error('Lỗi khi xóa chính sách');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      const formData = {
        ...values,
        categories: values.categories || [],
      };
      if (editingRecord) {
        await Policy.updateWarranties(editingRecord._id, formData);
        message.success('Cập nhật thành công');
      } else {
        await Policy.createWarranties(formData);
        message.success('Thêm mới thành công');
      }
      setIsModalOpen(false);
      form.resetFields();
      invalidateWarranties();
    } catch {
      message.error('Lỗi khi lưu dữ liệu');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredData = warrantyPolicy.filter((item) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.name || '').toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      title: 'Tên chính sách',
      dataIndex: 'name',
      key: 'name',
      width: 220,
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
      title: 'Danh mục áp dụng',
      key: 'categories',
      width: 190,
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
      title: 'Thời hạn',
      dataIndex: 'durationMonths',
      key: 'durationMonths',
      width: 120,
      render: (months) => (
        <span className="adm-pill blue">{months} tháng</span>
      ),
    },
    {
      title: 'Chi phí',
      dataIndex: 'price',
      key: 'price',
      width: 130,
      align: 'right',
      render: (price) =>
        price > 0 ? (
          <span className="text-[13.5px] font-semibold text-[#111827] tabular-nums">
            {formatCurrency(price)}₫
          </span>
        ) : (
          <span className="adm-pill emerald">Miễn phí</span>
        ),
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
            title="Xóa chính sách bảo hành này?"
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
          <h1 className="adm-title">Chính sách bảo hành</h1>
          <p className="adm-subtitle">
            Thiết lập gói bảo hành tiêu chuẩn và bảo hành mở rộng theo danh mục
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
            Thêm chính sách
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm theo tên hoặc mô tả..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredData.length}</strong> /{' '}
              {warrantyPolicy.length} chính sách
            </span>
          </div>
        </div>

        <Table
          className="adm-table"
          columns={columns}
          dataSource={filteredData}
          rowKey="_id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 920 }}
          locale={{
            emptyText: (
              <Empty
                description="Không có chính sách bảo hành nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </div>

      <Modal
        className="adm-modal is-subtle-body"
        title={
          editingRecord
            ? 'Cập nhật chính sách bảo hành'
            : 'Thêm chính sách bảo hành'
        }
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
        width={620}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <div className="adm-modal-stack">
            <div className="adm-modal-section">
              <div className="adm-modal-section-title">
                <span className="adm-modal-section-title-left">
                  <HiOutlineShieldCheck size={17} />
                  Thông tin chính sách
                </span>
              </div>

              <Form.Item
                name="name"
                label="Tên chính sách"
                rules={[
                  { required: true, message: 'Vui lòng nhập tên chính sách' },
                  { min: 2, message: 'Tên chính sách cần ít nhất 2 ký tự' },
                ]}
              >
                <Input placeholder="VD: Bảo hành chính hãng 12 tháng" />
              </Form.Item>

              <Form.Item
                name="description"
                label="Mô tả quyền lợi"
                rules={[{ max: 500, message: 'Mô tả tối đa 500 ký tự' }]}
              >
                <TextArea
                  rows={3}
                  placeholder="Nhập nội dung quyền lợi bảo hành..."
                  showCount
                  maxLength={500}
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
                  <HiOutlineClock size={17} />
                  Thời hạn & Chi phí
                </span>
              </div>

              <Row gutter={14}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="durationMonths"
                    label="Thời hạn bảo hành"
                    className="mb-0!"
                    rules={[
                      { required: true, message: 'Vui lòng nhập thời hạn' },
                      {
                        type: 'number',
                        min: 1,
                        max: 120,
                        message: 'Thời hạn từ 1 đến 120 tháng',
                      },
                    ]}
                  >
                    <InputNumber
                      min={1}
                      max={120}
                      className="w-full"
                      placeholder="VD: 12"
                      addonAfter="tháng"
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="price"
                    label="Chi phí áp dụng"
                    className="mb-0!"
                    rules={[
                      {
                        type: 'number',
                        min: 0,
                        message: 'Giá phải lớn hơn hoặc bằng 0',
                      },
                    ]}
                    initialValue={0}
                  >
                    <InputNumber
                      min={0}
                      className="w-full"
                      placeholder="0 (miễn phí)"
                      formatter={(value) =>
                        `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                      }
                      parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                      addonAfter="₫"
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

export default WarrantyPolicyManagement;
