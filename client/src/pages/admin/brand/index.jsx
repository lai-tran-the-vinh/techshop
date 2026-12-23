import React, { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Input,
  message,
  Tooltip,
  Modal,
  Empty,
  Form,
  Upload,
  Image,
  Spin,
} from 'antd';
import {
  HiOutlineTrash,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineArrowPath,
  HiOutlineMagnifyingGlass,
  HiOutlineEye,
  HiOutlinePhoto,
} from 'react-icons/hi2';
import {
  callFetchBrands,
  callDeleteBrand,
  callUpdateBrand,
  callCreateBrand,
} from '@/services/apis';
import useMessage from '@/hooks/useMessage';
import Files from '@/services/files';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { TextArea } = Input;

const BrandManagement = () => {
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const [openModal, setOpenModal] = useState(false);
  const [dataInit, setDataInit] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [deleteTargetIds, setDeleteTargetIds] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [openModalDelete, setOpenModalDelete] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState(null);
  const { success, error, contextHolder } = useMessage();
  const [fileList, setFileList] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');

  const {
    data: brands = [],
    isPending,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.brands,
    queryFn: async () => {
      const response = await callFetchBrands();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    document.title = 'Quản lý thương hiệu';
  }, []);

  useEffect(() => {
    if (isError) {
      error('Không thể tải danh sách thương hiệu');
    }
  }, [isError]);

  const invalidateBrands = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.admin.brands });
  };

  const openDeleteConfirm = (ids) => {
    setDeleteTargetIds(ids);
    setOpenModalDelete(true);
  };

  const handleBulkDelete = async () => {
    if (deleteTargetIds.length === 0) return;
    try {
      setSubmitting(true);
      await Promise.all(deleteTargetIds.map((id) => callDeleteBrand(id)));
      success(`Đã xóa ${deleteTargetIds.length} thương hiệu`);
      setSelectedRowKeys((prev) =>
        prev.filter((id) => !deleteTargetIds.includes(id)),
      );
      setDeleteTargetIds([]);
      setOpenModalDelete(false);
      await invalidateBrands();
    } catch (err) {
      console.error('Failed to delete brands:', err);
      error('Xóa thương hiệu thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (dataInit?._id) {
      form.setFieldsValue({
        _id: dataInit._id,
        name: dataInit.name,
        description: dataInit.description,
        logo: dataInit.logo,
      });
      if (dataInit?.logo && typeof dataInit?.logo === 'string') {
        setFileList([{ uid: '-1', url: dataInit.logo, status: 'done' }]);
      } else {
        setFileList([]);
      }
    } else {
      form.resetFields();
      setFileList([]);
    }
  }, [dataInit, form]);

  const filteredBrands = brands.filter((brand) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      brand.name?.toLowerCase().includes(q) ||
      brand.description?.toLowerCase().includes(q)
    );
  });

  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      let logoUrl = '';
      if (fileList.length > 0) {
        const file = fileList[0];
        if (file.originFileObj) {
          logoUrl = await Files.upload(file.originFileObj);
        } else if (file.url) {
          logoUrl = file.url;
        }
      }

      if (dataInit) {
        await callUpdateBrand({
          _id: dataInit._id,
          name: values.name,
          description: values.description,
          logo: logoUrl,
        });
        success('Cập nhật thương hiệu thành công');
      } else {
        await callCreateBrand({
          name: values.name,
          description: values.description,
          logo: logoUrl,
        });
        success('Thêm thương hiệu thành công');
      }

      handleCancel();
      await invalidateBrands();
    } catch (err) {
      console.error('Failed to save brand:', err);
      error('Lưu thương hiệu thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const getBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = (err) => reject(err);
    });

  const handlePreview = async (file) => {
    if (!file.url && !file.preview) {
      file.preview = await getBase64(file.originFileObj);
    }
    setPreviewImage(file.url || file.preview);
    setPreviewOpen(true);
  };

  const beforeUpload = (file) => {
    if (!file.type.startsWith('image/')) {
      message.error('Chỉ hỗ trợ file hình ảnh');
      return Upload.LIST_IGNORE;
    }
    if (file.size / 1024 / 1024 >= 2) {
      message.error('Kích thước ảnh phải nhỏ hơn 2MB');
      return Upload.LIST_IGNORE;
    }
    return false;
  };

  const handleCancel = () => {
    form.resetFields();
    setFileList([]);
    setPreviewOpen(false);
    setPreviewImage('');
    setOpenModal(false);
    setDataInit(null);
  };

  const columns = [
    {
      title: 'Thương hiệu',
      dataIndex: 'name',
      key: 'name',
      width: 240,
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      render: (text, record) => (
        <div className="flex items-center gap-12">
          <div
            className="adm-thumb cursor-pointer"
            onClick={() => {
              setSelectedBrand(record);
              setPreviewVisible(true);
            }}
          >
            {record.logo ? (
              <img src={record.logo} alt={text} />
            ) : (
              <HiOutlinePhoto size={17} className="text-[#cbd5e1]" />
            )}
          </div>
          <span className="text-[13.5px] font-medium text-[#111827]">
            {text}
          </span>
        </div>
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
      title: 'Trạng thái',
      key: 'isActive',
      width: 150,
      render: (_, record) => (
        <span className={`adm-pill ${record.isActive ? 'emerald' : 'slate'}`}>
          <span className="adm-pill-dot" />
          {record.isActive ? 'Hoạt động' : 'Ngưng hoạt động'}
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
                setSelectedBrand(record);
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

  if (isPending) {
    return (
      <div className="w-full h-[calc(100vh-140px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      {contextHolder}
      <Modal
        className="adm-modal"
        title="Xóa thương hiệu"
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
          thương hiệu đã chọn? Thao tác này không thể hoàn tác.
        </p>
      </Modal>

      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Thương hiệu</h1>
          <p className="adm-subtitle">
            Quản lý danh sách hãng sản xuất và logo hiển thị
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
            Thêm thương hiệu
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm tên thương hiệu, mô tả..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredBrands.length}</strong> / {brands.length}{' '}
              thương hiệu
            </span>
          </div>
        </div>

        {selectedRowKeys.length > 0 && (
          <div className="adm-bulk-bar">
            <span>
              Đã chọn <strong>{selectedRowKeys.length}</strong> thương hiệu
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
          dataSource={filteredBrands}
          columns={columns}
          pagination={{
            defaultPageSize: 10,
            showTotal: (t, range) =>
              `${range[0]}–${range[1]} trong ${t} thương hiệu`,
          }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy thương hiệu nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
          scroll={{ x: 760 }}
        />
      </div>

      <Modal
        className="adm-modal is-subtle-body"
        title={selectedBrand?.name || 'Chi tiết thương hiệu'}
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
              setDataInit(selectedBrand);
              setOpenModal(true);
              setPreviewVisible(false);
            }}
          >
            Chỉnh sửa
          </Button>,
        ]}
        width={520}
      >
        {selectedBrand && (
          <div className="adm-modal-stack">
            {selectedBrand.logo && (
              <div className="adm-modal-section flex items-center justify-center">
                <img
                  src={selectedBrand.logo}
                  alt={selectedBrand.name}
                  className="max-h-[110px] object-contain"
                />
              </div>
            )}
            <div className="adm-modal-section">
              <div className="adm-kv-list">
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Tên thương hiệu</span>
                  <span className="adm-kv-val">{selectedBrand.name}</span>
                </div>
                <div className="adm-kv-row">
                  <span className="adm-kv-label">Mô tả</span>
                  <span className="adm-kv-val font-normal text-[#475569]">
                    {selectedBrand.description || 'Chưa có mô tả.'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        className="adm-modal is-subtle-body"
        title={dataInit ? 'Cập nhật thương hiệu' : 'Thêm thương hiệu mới'}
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
            {dataInit ? 'Lưu thay đổi' : 'Thêm mới'}
          </Button>,
        ]}
        width={560}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          autoComplete="off"
        >
          <div className="adm-modal-section">
            <Form.Item
              label="Tên thương hiệu"
              name="name"
              rules={[
                { required: true, message: 'Vui lòng nhập tên thương hiệu' },
              ]}
            >
              <Input placeholder="VD: Apple, Samsung..." />
            </Form.Item>

            <Form.Item label="Mô tả" name="description">
              <TextArea rows={3} placeholder="Nhập mô tả thương hiệu" />
            </Form.Item>

            <Form.Item label="Logo thương hiệu" className="mb-0!">
              <Upload
                listType="picture-card"
                fileList={fileList}
                onPreview={handlePreview}
                onChange={({ fileList: next }) => setFileList(next.slice(-1))}
                beforeUpload={beforeUpload}
                onRemove={() => setFileList([])}
                maxCount={1}
                showUploadList={{
                  previewIcon: <HiOutlineEye size={15} />,
                  removeIcon: <HiOutlineTrash size={15} />,
                }}
              >
                {fileList.length >= 1 ? null : (
                  <div className="flex flex-col items-center gap-4 text-[#64748b]">
                    <HiOutlinePlus size={18} />
                    <span className="text-[12px]">Tải logo</span>
                  </div>
                )}
              </Upload>
            </Form.Item>
          </div>
        </Form>
      </Modal>

      {previewImage && (
        <Image
          wrapperStyle={{ display: 'none' }}
          preview={{
            visible: previewOpen,
            onVisibleChange: (visible) => setPreviewOpen(visible),
            afterOpenChange: (visible) => !visible && setPreviewImage(''),
          }}
          src={previewImage}
        />
      )}
    </div>
  );
};

export default BrandManagement;
