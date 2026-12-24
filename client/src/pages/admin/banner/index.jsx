import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Input, message, Image, Tooltip, Empty, Spin } from 'antd';
import {
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineEye,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
} from 'react-icons/hi2';
import ModalBanner from '@/components/admin/banner/ModalBanner';
import { callDeleteBanners, callFetchBanners } from '@/services/apis';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import dayjs from 'dayjs';

export const BannerPosition = {
  HOME_MAIN: 'HOME_MAIN',
  HOME_FEATURE: 'HOME_FEATURE',
  HORIZONTAL_BANNER: 'HORIZONTAL_BANNER',
  CATEGORY_TOP: 'CATEGORY_TOP',
  CATEGORY_SIDEBAR: 'CATEGORY_SIDEBAR',
  PRODUCT_DETAIL_TOP: 'PRODUCT_DETAIL_TOP',
  PRODUCT_DETAIL_BOTTOM: 'PRODUCT_DETAIL_BOTTOM',
  FOOTER_BANNER: 'FOOTER_BANNER',
  SIDEBAR_BANNER: 'SIDEBAR_BANNER',
};

export const BannerPositionLabels = {
  [BannerPosition.HOME_MAIN]: 'Trang chủ - Banner chính (1200 x 600px)',
  [BannerPosition.HOME_FEATURE]: 'Trang chủ - Nổi bật',
  [BannerPosition.HORIZONTAL_BANNER]: 'Trang chủ - Banner ngang (1200 x 300px)',
  [BannerPosition.CATEGORY_TOP]: 'Danh mục - Banner ngang đầu trang (1200 x 250px)',
  [BannerPosition.CATEGORY_SIDEBAR]: 'Danh mục - Cột bên',
  [BannerPosition.PRODUCT_DETAIL_TOP]: 'Chi tiết SP - Đầu trang',
  [BannerPosition.PRODUCT_DETAIL_BOTTOM]: 'Chi tiết SP - Cuối trang',
  [BannerPosition.FOOTER_BANNER]: 'Banner cuối trang (Footer)',
  [BannerPosition.SIDEBAR_BANNER]: 'Banner cột bên (Chung)',
};

const BannerManagement = () => {
  const queryClient = useQueryClient();
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [deleteTargetIds, setDeleteTargetIds] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [dataInit, setDataInit] = useState(null);
  const [openModalDelete, setOpenModalDelete] = useState(false);

  const {
    data: banners = [],
    isPending,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.banners,
    queryFn: async () => {
      const res = await callFetchBanners();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    document.title = 'Quản lý banner';
  }, []);

  useEffect(() => {
    if (isError) {
      message.error('Không thể tải danh sách banner');
    }
  }, [isError]);

  const reloadBanners = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.banners }),
      queryClient.invalidateQueries({ queryKey: queryKeys.homeBanners }),
    ]);
  };

  const openDeleteConfirm = (ids) => {
    setDeleteTargetIds(ids);
    setOpenModalDelete(true);
  };

  const filteredData = banners.filter((item) =>
    (item.title || '').toLowerCase().includes(searchText.trim().toLowerCase()),
  );

  const handleBulkDelete = async () => {
    if (deleteTargetIds.length === 0) return;
    try {
      setDeleting(true);
      await Promise.all(deleteTargetIds.map((id) => callDeleteBanners(id)));
      message.success(`Đã xóa ${deleteTargetIds.length} banner`);
      setSelectedRowKeys((prev) =>
        prev.filter((id) => !deleteTargetIds.includes(id)),
      );
      setDeleteTargetIds([]);
      setOpenModalDelete(false);
      await reloadBanners();
    } catch (error) {
      console.error('Failed to delete banner:', error);
      message.error('Xóa banner thất bại');
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      title: 'Hình ảnh',
      dataIndex: 'imageUrl',
      key: 'image',
      width: 120,
      render: (imageUrl) => (
        <Image
          width={96}
          height={46}
          src={imageUrl}
          style={{
            objectFit: 'cover',
            borderRadius: 6,
            border: '1px solid #eaecf0',
          }}
          preview={{ mask: <HiOutlineEye size={16} /> }}
        />
      ),
    },
    {
      title: 'Tiêu đề',
      dataIndex: 'title',
      key: 'title',
      width: 240,
      render: (text, record) => (
        <div className="min-w-0">
          <div className="text-[13.5px] font-medium text-[#111827] truncate">
            {text}
          </div>
          {record.sectionTitle && (
            <div className="text-[12px] text-[#cb1c22] truncate mt-2">
              Mục: {record.sectionTitle}
            </div>
          )}
          {record.description && (
            <div className="text-[12px] text-[#64748b] truncate mt-2">
              {record.description}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Vị trí',
      dataIndex: 'position',
      key: 'position',
      width: 240,
      render: (position, record) => {
        const isCategorySlot =
          position === BannerPosition.CATEGORY_TOP ||
          position === BannerPosition.CATEGORY_SIDEBAR;
        const categoryName =
          typeof record.category === 'object' ? record.category?.name : null;

        return (
          <div className="min-w-0">
            <div className="text-[13px] text-[#334155]">
              {BannerPositionLabels[position] || position}
            </div>
            {isCategorySlot && (
              <div className="text-[12px] text-[#64748b] mt-2">
                Áp dụng:{' '}
                <span className="font-medium text-[#111827]">
                  {categoryName || 'Tất cả danh mục'}
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 145,
      render: (isActive) => (
        <span className={`adm-pill ${isActive ? 'emerald' : 'slate'}`}>
          <span className="adm-pill-dot" />
          {isActive ? 'Hoạt động' : 'Tạm dừng'}
        </span>
      ),
    },
    {
      title: 'Ưu tiên',
      dataIndex: 'priority',
      key: 'priority',
      width: 90,
      align: 'center',
      sorter: (a, b) => (a.priority || 0) - (b.priority || 0),
      render: (priority) => (
        <span className="adm-chip tabular-nums">{priority || 1}</span>
      ),
    },
    {
      title: 'Thời gian',
      key: 'duration',
      width: 165,
      render: (_, record) => (
        <div className="text-[12.5px] text-[#64748b] tabular-nums">
          <div>
            Từ:{' '}
            {record.startDate
              ? dayjs(record.startDate).format('DD/MM/YYYY')
              : '—'}
          </div>
          <div>
            Đến:{' '}
            {record.endDate ? dayjs(record.endDate).format('DD/MM/YYYY') : '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Lượt xem / Click',
      key: 'stats',
      width: 130,
      render: (_, record) => (
        <div className="text-[12.5px] text-[#64748b] tabular-nums">
          <div>
            Click: <strong className="text-[#111827]">{record.clicks || 0}</strong>
          </div>
          <div>
            Xem:{' '}
            <strong className="text-[#111827]">
              {record.views ?? record.impressions ?? 0}
            </strong>
          </div>
        </div>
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
        title="Xóa banner"
        open={openModalDelete}
        onOk={handleBulkDelete}
        onCancel={() => setOpenModalDelete(false)}
        confirmLoading={deleting}
        okButtonProps={{ className: 'adm-btn-danger' }}
        cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
        okText="Xóa"
        cancelText="Hủy"
        centered
      >
        <p className="text-[13.5px] text-[#475569] m-0">
          Bạn có chắc chắn muốn xóa{' '}
          <strong className="text-[#111827]">{deleteTargetIds.length}</strong>{' '}
          banner đã chọn?
        </p>
      </Modal>

      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Banner quảng cáo</h1>
          <p className="adm-subtitle">
            Quản lý hình ảnh và vị trí hiển thị banner trên cửa hàng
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
            Thêm banner
          </Button>
        </div>
      </div>

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm tiêu đề banner..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </div>
          <div className="adm-toolbar-right">
            <span className="adm-result-count">
              Hiển thị <strong>{filteredData.length}</strong> / {banners.length}{' '}
              banner
            </span>
          </div>
        </div>

        {selectedRowKeys.length > 0 && (
          <div className="adm-bulk-bar">
            <span>
              Đã chọn <strong>{selectedRowKeys.length}</strong> banner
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
          dataSource={filteredData}
          rowKey="_id"
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
          scroll={{ x: 1080 }}
          pagination={{
            pageSize: 10,
            showTotal: (total, range) =>
              `${range[0]}–${range[1]} trong ${total} banner`,
          }}
          locale={{
            emptyText: (
              <Empty
                description="Không tìm thấy banner nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </div>

      <ModalBanner
        openModal={openModal}
        setOpenModal={setOpenModal}
        reloadTable={reloadBanners}
        dataInit={dataInit}
        setDataInit={setDataInit}
      />
    </div>
  );
};

export default BannerManagement;
