import React, { useState, useEffect, useMemo } from 'react';
import {
  Table,
  Button,
  Modal,
  Input,
  Select,
  message,
  Image,
  Tooltip,
  Spin,
} from 'antd';
import {
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineEye,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineChevronDown,
  HiOutlineXMark,
  HiOutlinePhoto,
  HiOutlineCheckCircle,
  HiOutlinePauseCircle,
  HiOutlineCursorArrowRays,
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

const BANNER_SHORT_LABELS = {
  [BannerPosition.HOME_MAIN]: 'Trang chủ · Banner chính',
  [BannerPosition.HOME_FEATURE]: 'Trang chủ · Nổi bật',
  [BannerPosition.HORIZONTAL_BANNER]: 'Trang chủ · Banner ngang',
  [BannerPosition.CATEGORY_TOP]: 'Danh mục · Đầu trang',
  [BannerPosition.CATEGORY_SIDEBAR]: 'Danh mục · Cột bên',
  [BannerPosition.PRODUCT_DETAIL_TOP]: 'Chi tiết SP · Đầu trang',
  [BannerPosition.PRODUCT_DETAIL_BOTTOM]: 'Chi tiết SP · Cuối trang',
  [BannerPosition.FOOTER_BANNER]: 'Cuối trang (Footer)',
  [BannerPosition.SIDEBAR_BANNER]: 'Cột bên (Chung)',
};

const getBannerStatus = (record) => {
  if (!record?.isActive) {
    return { key: 'paused', label: 'Tạm dừng', tone: 'slate' };
  }
  const now = new Date();
  if (record.endDate) {
    const end = new Date(record.endDate);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      if (now > end) {
        return { key: 'expired', label: 'Hết hạn', tone: 'rose' };
      }
    }
  }
  if (record.startDate) {
    const start = new Date(record.startDate);
    if (!Number.isNaN(start.getTime())) {
      start.setHours(0, 0, 0, 0);
      if (now < start) {
        return { key: 'scheduled', label: 'Chờ chạy', tone: 'amber' };
      }
    }
  }
  return { key: 'live', label: 'Đang hiển thị', tone: 'emerald' };
};

const BannerManagement = () => {
  const queryClient = useQueryClient();
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [deleteTargetIds, setDeleteTargetIds] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [positionFilter, setPositionFilter] = useState(undefined);
  const [statusFilter, setStatusFilter] = useState(undefined);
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

  const openCreateModal = () => {
    setDataInit(null);
    setOpenModal(true);
  };

  const hasActiveFilters = Boolean(
    searchText.trim() || positionFilter || statusFilter,
  );

  const handleClearFilters = () => {
    setSearchText('');
    setPositionFilter(undefined);
    setStatusFilter(undefined);
  };

  const stats = useMemo(() => {
    let live = 0;
    let inactiveOrExpired = 0;
    let totalViews = 0;
    let totalClicks = 0;

    banners.forEach((b) => {
      const st = getBannerStatus(b);
      if (st.key === 'live') live += 1;
      else if (st.key === 'paused' || st.key === 'expired')
        inactiveOrExpired += 1;
      totalViews += Number(b.views ?? b.impressions ?? 0);
      totalClicks += Number(b.clicks ?? 0);
    });

    return {
      total: banners.length,
      live,
      inactiveOrExpired,
      totalViews,
      totalClicks,
    };
  }, [banners]);

  const filteredData = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return banners.filter((item) => {
      if (q) {
        const matchText =
          (item.title || '').toLowerCase().includes(q) ||
          (item.sectionTitle || '').toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q);
        if (!matchText) return false;
      }
      if (positionFilter && item.position !== positionFilter) {
        return false;
      }
      if (statusFilter && getBannerStatus(item).key !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [banners, searchText, positionFilter, statusFilter]);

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
      title: 'Banner',
      key: 'banner',
      width: 260,
      render: (_, record) => (
        <div className="flex items-center gap-12 min-w-0">
          <div className="w-[88px] h-[46px] rounded-[7px] border border-[#e5e7eb] bg-[#f8fafc] overflow-hidden shrink-0 flex items-center justify-center">
            {record.imageUrl ? (
              <Image
                width={88}
                height={46}
                src={record.imageUrl}
                style={{ objectFit: 'cover', display: 'block' }}
                preview={{ mask: <HiOutlineEye size={15} /> }}
              />
            ) : (
              <HiOutlinePhoto size={18} className="text-[#cbd5e1]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-medium text-[#111827] truncate">
              {record.title}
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
        </div>
      ),
    },
    {
      title: 'Vị trí',
      dataIndex: 'position',
      key: 'position',
      width: 185,
      render: (position, record) => {
        const isCategorySlot =
          position === BannerPosition.CATEGORY_TOP ||
          position === BannerPosition.CATEGORY_SIDEBAR;
        const categoryName =
          typeof record.category === 'object' ? record.category?.name : null;

        return (
          <div className="min-w-0">
            <div className="text-[13px] font-medium text-[#1f2937] truncate">
              {BANNER_SHORT_LABELS[position] || position}
            </div>
            <div className="text-[12px] text-[#64748b] mt-2 flex items-center gap-6 flex-wrap">
              {isCategorySlot && (
                <span>{categoryName || 'Tất cả danh mục'}</span>
              )}
              {isCategorySlot && <span className="text-[#cbd5e1]">·</span>}
              <span className="tabular-nums">
                Ưu tiên #{record.priority || 1}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Thời gian',
      key: 'duration',
      width: 130,
      render: (_, record) => (
        <div className="text-[12.5px] text-[#475569] tabular-nums leading-relaxed">
          <div>
            {record.startDate
              ? dayjs(record.startDate).format('DD/MM/YYYY')
              : '—'}
          </div>
          <div className="text-[#64748b]">
            đến{' '}
            {record.endDate ? dayjs(record.endDate).format('DD/MM/YYYY') : '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Hiệu quả',
      key: 'stats',
      width: 96,
      render: (_, record) => (
        <div className="text-[12.5px] text-[#64748b] tabular-nums leading-relaxed">
          <div>
            <strong className="font-semibold text-[#111827]">
              {record.views ?? record.impressions ?? 0}
            </strong>{' '}
            xem
          </div>
          <div>
            <strong className="font-semibold text-[#111827]">
              {record.clicks || 0}
            </strong>{' '}
            click
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 128,
      render: (_, record) => {
        const st = getBannerStatus(record);
        return (
          <span className={`adm-pill ${st.tone}`}>
            <span className="adm-pill-dot" />
            {st.label}
          </span>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 112,
      align: 'right',
      render: (_, record) => (
        <div className="inline-flex items-center justify-end gap-6">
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
        cancelButtonProps={{
          className: 'adm-btn-default',
          style: { height: 36 },
        }}
        okText="Xóa"
        cancelText="Hủy"
        centered
      >
        <p className="text-[13.5px] text-[#475569] m-0">
          Bạn có chắc chắn muốn xóa{' '}
          <strong className="text-[#111827]">{deleteTargetIds.length}</strong>{' '}
          banner đã chọn? Thao tác này không thể hoàn tác.
        </p>
      </Modal>

      {/* Header */}
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Banner quảng cáo</h1>
          <p className="adm-subtitle">
            Quản lý hình ảnh, lịch chạy và vị trí hiển thị banner trên cửa hàng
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
            onClick={openCreateModal}
          >
            Thêm banner
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="adm-kpi-grid">
        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng banner</span>
            <span className="adm-kpi-icon slate">
              <HiOutlinePhoto size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.total}</div>
          <span className="adm-kpi-caption">Toàn bộ vị trí hiển thị</span>
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Đang hiển thị</span>
            <span className="adm-kpi-icon emerald">
              <HiOutlineCheckCircle size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.live}</div>
          <span className="adm-kpi-caption">Hoạt động & còn thời hạn</span>
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tạm dừng / Hết hạn</span>
            <span className="adm-kpi-icon slate">
              <HiOutlinePauseCircle size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.inactiveOrExpired}</div>
          <span className="adm-kpi-caption">Không hiển thị ngoài trang</span>
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng lượt click</span>
            <span className="adm-kpi-icon rose">
              <HiOutlineCursorArrowRays size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.totalClicks}</div>
          <span className="adm-kpi-caption tabular-nums">
            {stats.totalViews} lượt hiển thị
          </span>
        </div>
      </div>

      {/* Main Panel */}
      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm tiêu đề hoặc mục hiển thị..."
              prefix={
                <HiOutlineMagnifyingGlass
                  size={16}
                  style={{ color: '#94a3b8' }}
                />
              }
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />

            <Select
              allowClear
              placeholder="Tất cả vị trí"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="adm-select"
              value={positionFilter}
              onChange={setPositionFilter}
              options={Object.values(BannerPosition).map((pos) => ({
                value: pos,
                label: BANNER_SHORT_LABELS[pos] || pos,
              }))}
            />

            <Select
              allowClear
              placeholder="Tất cả trạng thái"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              className="adm-select"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'live', label: 'Đang hiển thị' },
                { value: 'scheduled', label: 'Chờ chạy' },
                { value: 'paused', label: 'Tạm dừng' },
                { value: 'expired', label: 'Hết hạn' },
              ]}
            />
          </div>

          <div className="adm-toolbar-right">
            {hasActiveFilters && (
              <Button
                type="text"
                className="adm-btn-clear"
                icon={<HiOutlineXMark size={15} />}
                onClick={handleClearFilters}
              >
                Xóa lọc
              </Button>
            )}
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

        {filteredData.length === 0 ? (
          banners.length === 0 ? (
            <div className="adm-empty">
              <h3 className="adm-empty-title">Chưa có banner nào</h3>
              <p className="adm-empty-desc">
                Tạo banner để hiển thị chương trình khuyến mãi tại trang chủ,
                danh mục hoặc trang chi tiết sản phẩm.
              </p>
              <div className="adm-empty-action">
                <Button
                  className="adm-btn-soft"
                  icon={<HiOutlinePlus size={15} />}
                  onClick={openCreateModal}
                >
                  Thêm banner đầu tiên
                </Button>
              </div>
            </div>
          ) : (
            <div className="adm-empty">
              <h3 className="adm-empty-title">
                Không tìm thấy banner phù hợp
              </h3>
              <p className="adm-empty-desc">
                Thử đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc vị trí và trạng
                thái.
              </p>
              <div className="adm-empty-action">
                <Button
                  className="adm-btn-soft is-sm"
                  onClick={handleClearFilters}
                >
                  Xóa bộ lọc
                </Button>
              </div>
            </div>
          )
        ) : (
          <Table
            className="adm-table"
            columns={columns}
            dataSource={filteredData}
            rowKey="_id"
            rowSelection={{
              columnWidth: 44,
              selectedRowKeys,
              onChange: (keys) => setSelectedRowKeys(keys),
            }}
            scroll={{ x: 920 }}
            pagination={
              filteredData.length > 10
                ? {
                    pageSize: 10,
                    showTotal: (total, range) =>
                      `${range[0]}–${range[1]} trong ${total} banner`,
                  }
                : false
            }
          />
        )}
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
