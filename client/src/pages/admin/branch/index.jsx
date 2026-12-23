import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Input, message, Tooltip, Spin, Empty } from 'antd';
import {
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
} from 'react-icons/hi2';
import { callDeleteBranch, callFetchBranches } from '@/services/apis';
import ModalBranch from '@/components/admin/branch';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const BranchManagement = () => {
  const queryClient = useQueryClient();
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [deleteTargetIds, setDeleteTargetIds] = useState([]);
  const [openModalDelete, setOpenModalDelete] = useState(false);
  const [dataInit, setDataInit] = useState(null);
  const [openModal, setOpenModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    document.title = 'Quản lý chi nhánh';
  }, []);

  const {
    data: branches = [],
    isPending,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.branches,
    queryFn: async () => {
      const res = await callFetchBranches();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    if (isError) {
      message.error('Không thể tải danh sách chi nhánh');
    }
  }, [isError]);

  const reloadTable = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.branches }),
      queryClient.invalidateQueries({ queryKey: queryKeys.branches }),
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
      await Promise.all(deleteTargetIds.map((id) => callDeleteBranch(id)));
      message.success(`Đã xóa ${deleteTargetIds.length} chi nhánh`);
      setSelectedRowKeys((prev) =>
        prev.filter((id) => !deleteTargetIds.includes(id)),
      );
      setDeleteTargetIds([]);
      setOpenModalDelete(false);
      await reloadTable();
    } catch (error) {
      console.error('Failed to delete branch:', error);
      message.error('Xóa chi nhánh thất bại');
    } finally {
      setDeleting(false);
    }
  };

  const filteredBranch = branches.filter((branch) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      branch.name?.toLowerCase().includes(q) ||
      branch.address?.toLowerCase().includes(q) ||
      branch.phone?.toLowerCase().includes(q) ||
      branch.email?.toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      title: 'Chi nhánh',
      dataIndex: 'name',
      key: 'name',
      width: 210,
      render: (name, record) => (
        <div className="min-w-0">
          <div className="text-[13.5px] font-medium text-[#111827] truncate">
            {name}
          </div>
          <div className="text-[12px] text-[#64748b] truncate mt-2">
            {record.email || '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Địa chỉ',
      dataIndex: 'address',
      key: 'address',
      width: 260,
      render: (address) => (
        <Tooltip title={address}>
          <div className="text-[13px] text-[#334155] line-clamp-2">
            {address || '—'}
          </div>
        </Tooltip>
      ),
    },
    {
      title: 'Điện thoại',
      dataIndex: 'phone',
      key: 'phone',
      width: 140,
      render: (phone) => (
        <span className="text-[13px] text-[#334155] tabular-nums">
          {phone || '—'}
        </span>
      ),
    },
    {
      title: 'Quản lý',
      dataIndex: 'manager',
      key: 'manager',
      width: 170,
      render: (manager) => (
        <span className="text-[13px] text-[#334155]">
          {manager?.name || 'Chưa gán'}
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

  if (isPending && branches.length === 0) {
    return (
      <div className="w-full h-[calc(100vh-120px)] flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <Modal
        className="adm-modal"
        title="Xóa chi nhánh"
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
          chi nhánh đã chọn? Thao tác này không thể hoàn tác.
        </p>
      </Modal>

      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Chi nhánh</h1>
          <p className="adm-subtitle">
            Danh sách cửa hàng, địa chỉ và người phụ trách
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
            Thêm chi nhánh
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm tên chi nhánh, địa chỉ, SĐT..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredBranch.length}</strong> /{' '}
              {branches.length} chi nhánh
            </span>
          </div>
        </div>

        {selectedRowKeys.length > 0 && (
          <div className="adm-bulk-bar">
            <span>
              Đã chọn <strong>{selectedRowKeys.length}</strong> chi nhánh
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
          columns={columns}
          dataSource={filteredBranch}
          rowKey={(record) => record._id}
          rowSelection={rowSelection}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total, range) =>
              `${range[0]}–${range[1]} trong ${total} chi nhánh`,
          }}
          scroll={{ x: 900 }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy chi nhánh nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </div>

      <ModalBranch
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

export default BranchManagement;
