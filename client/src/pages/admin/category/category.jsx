import React, { useEffect, useState } from 'react';
import { Table, Button, Input, message, Tooltip, Modal, Empty, Spin } from 'antd';
import {
  HiOutlineTrash,
  HiOutlinePencilSquare,
  HiOutlinePlus,
  HiOutlineArrowPath,
  HiOutlineMagnifyingGlass,
  HiOutlinePhoto,
} from 'react-icons/hi2';
import { callDeleteCategory, callFetchCategories } from '@/services/apis';
import ModalCategory from '@/components/admin/category';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const CategoryManagement = () => {
  const queryClient = useQueryClient();
  const [openModal, setOpenModal] = useState(false);
  const [dataInit, setDataInit] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [deleteTargetIds, setDeleteTargetIds] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [openModalDelete, setOpenModalDelete] = useState(false);

  useEffect(() => {
    document.title = 'Quản lý danh mục';
  }, []);

  const {
    data: categories = [],
    isPending,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.categories,
    queryFn: async () => {
      const response = await callFetchCategories();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    if (isError) {
      message.error('Không thể tải danh sách danh mục');
    }
  }, [isError]);

  const reloadTable = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.categories }),
      queryClient.invalidateQueries({ queryKey: queryKeys.homeCategories }),
      queryClient.invalidateQueries({ queryKey: ['category'] }),
    ]);
  };

  const openDeleteConfirm = (ids) => {
    setDeleteTargetIds(ids);
    setOpenModalDelete(true);
  };

  const handleBulkDelete = async () => {
    if (deleteTargetIds.length === 0) return;
    try {
      setDeleting(true);
      await Promise.all(deleteTargetIds.map((id) => callDeleteCategory(id)));
      message.success(`Đã xóa ${deleteTargetIds.length} danh mục`);
      setSelectedRowKeys((prev) =>
        prev.filter((id) => !deleteTargetIds.includes(id)),
      );
      setDeleteTargetIds([]);
      setOpenModalDelete(false);
      await reloadTable();
    } catch (error) {
      console.error('Failed to delete categories:', error);
      message.error('Xóa danh mục thất bại');
    } finally {
      setDeleting(false);
    }
  };

  const filteredCategories = categories.filter((category) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      category.name?.toLowerCase().includes(q) ||
      category.description?.toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      title: 'Danh mục',
      dataIndex: 'name',
      key: 'name',
      width: 240,
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      render: (text, record) => (
        <div className="flex items-center gap-12">
          <div className="adm-thumb">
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
      dataIndex: 'isActive',
      key: 'isActive',
      width: 150,
      render: (isActive) => (
        <span className={`adm-pill ${isActive ? 'emerald' : 'slate'}`}>
          <span className="adm-pill-dot" />
          {isActive ? 'Hoạt động' : 'Ngưng hoạt động'}
        </span>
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

  const rowSelection = {
    selectedRowKeys,
    onChange: (selectedKeys) => setSelectedRowKeys(selectedKeys),
  };

  if (isPending) {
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
        title="Xóa danh mục"
        open={openModalDelete}
        onCancel={() => setOpenModalDelete(false)}
        onOk={handleBulkDelete}
        confirmLoading={deleting}
        okText="Xóa"
        cancelText="Hủy"
        okButtonProps={{ className: 'adm-btn-danger' }}
        cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
        centered
      >
        <p className="text-[13.5px] text-[#475569] m-0">
          Bạn có chắc chắn muốn xóa{' '}
          <strong className="text-[#111827]">{deleteTargetIds.length}</strong>{' '}
          danh mục đã chọn? Thao tác này không thể hoàn tác.
        </p>
      </Modal>

      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Danh mục sản phẩm</h1>
          <p className="adm-subtitle">
            Phân loại nhóm hàng và cấu hình trường thông số kỹ thuật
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
            Thêm danh mục
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm tên danh mục, mô tả..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredCategories.length}</strong> /{' '}
              {categories.length} danh mục
            </span>
          </div>
        </div>

        {selectedRowKeys.length > 0 && (
          <div className="adm-bulk-bar">
            <span>
              Đã chọn <strong>{selectedRowKeys.length}</strong> danh mục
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
          rowSelection={rowSelection}
          dataSource={filteredCategories}
          columns={columns}
          pagination={{
            defaultPageSize: 10,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50'],
            showTotal: (total, range) =>
              `${range[0]}–${range[1]} trong ${total} danh mục`,
          }}
          scroll={{ x: 760 }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy danh mục nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </div>

      <ModalCategory
        openModal={openModal}
        setOpenModal={setOpenModal}
        reloadTable={reloadTable}
        dataInit={dataInit}
        setDataInit={setDataInit}
        visible={openModal}
      />
    </div>
  );
};

export default CategoryManagement;
