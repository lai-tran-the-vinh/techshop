import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Table,
  Input,
  Select,
  Button,
  Empty,
  Spin,
  Alert,
  Checkbox,
} from 'antd';
import {
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineCube,
  HiOutlineArchiveBox,
  HiOutlineExclamationTriangle,
  HiOutlineXCircle,
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlineXMark,
} from 'react-icons/hi2';
import { callFetchInventories } from '@/services/apis';
import dayjs from 'dayjs';
import { useAppContext } from '@/contexts';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import { formatCurrency } from '@/helpers';

const { Option } = Select;

const getStockMeta = (stock) => {
  if (stock === 0) return { tone: 'rose', text: 'Hết hàng' };
  if (stock < 10) return { tone: 'amber', text: 'Sắp hết' };
  if (stock < 50) return { tone: 'blue', text: 'Bình thường' };
  return { tone: 'emerald', text: 'Ổn định' };
};

const WarehouseManagement = () => {
  const [searchText, setSearchText] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('all');
  const { notification } = useAppContext();
  const [showOutOfStockOnly, setShowOutOfStockOnly] = useState(false);
  const warnedOutOfStockRef = useRef(false);

  const {
    data: warehouses = [],
    isLoading: loading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.warehouses('all'),
    queryFn: async () => {
      const res = await callFetchInventories();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    document.title = 'Tồn kho';
  }, []);

  const filteredData = useMemo(() => {
    let filtered = warehouses;

    if (searchText) {
      const q = searchText.trim().toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.product?.name?.toLowerCase().includes(q) ||
          item.branch?.name?.toLowerCase().includes(q) ||
          item.createdBy?.name?.toLowerCase().includes(q),
      );
    }

    if (selectedBranch !== 'all') {
      filtered = filtered.filter(
        (item) => item.branch?.name === selectedBranch,
      );
    }
    if (showOutOfStockOnly) {
      filtered = filtered.filter((item) =>
        item.variants?.some((variant) => variant.stock === 0),
      );
    }

    return filtered;
  }, [searchText, selectedBranch, warehouses, showOutOfStockOnly]);

  const branches = useMemo(
    () => [
      ...new Set(warehouses.map((item) => item.branch?.name).filter(Boolean)),
    ],
    [warehouses],
  );

  const stats = useMemo(
    () => ({
      totalProducts: new Set(
        warehouses.map((item) => item.product?.name).filter(Boolean),
      ).size,
      totalStock: warehouses.reduce(
        (sum, inv) =>
          sum + (inv.variants || []).reduce((s, v) => s + (v.stock || 0), 0),
        0,
      ),
      lowStockItems: warehouses.reduce(
        (count, inv) =>
          count +
          (inv.variants || []).filter((v) => v.stock > 0 && v.stock < 10)
            .length,
        0,
      ),
      outOfStockItems: warehouses.reduce(
        (count, inv) =>
          count + (inv.variants || []).filter((v) => v.stock === 0).length,
        0,
      ),
    }),
    [warehouses],
  );

  const outOfStockProducts = useMemo(
    () =>
      warehouses.flatMap((warehouse) =>
        (warehouse.variants || []).filter((variant) => variant.stock === 0),
      ),
    [warehouses],
  );

  useEffect(() => {
    if (outOfStockProducts.length > 0 && !warnedOutOfStockRef.current) {
      warnedOutOfStockRef.current = true;
      notification.warning({
        message: `${outOfStockProducts.length} phiên bản đã hết hàng`,
        description: outOfStockProducts
          .slice(0, 5)
          .map((item) => item.variantId?.name)
          .filter(Boolean)
          .join(', '),
        duration: 3,
      });
    }
  }, [outOfStockProducts, notification]);

  const columns = [
    {
      title: 'Sản phẩm',
      dataIndex: ['product', 'name'],
      key: 'product',
      width: 280,
      sorter: (a, b) =>
        (a.product?.name || '').localeCompare(b.product?.name || ''),
      render: (name) => (
        <span className="text-[13.5px] font-medium text-[#111827]">{name}</span>
      ),
    },
    {
      title: 'Chi nhánh',
      dataIndex: ['branch', 'name'],
      key: 'branch',
      width: 180,
      render: (name) => (
        <span className="text-[13px] text-[#334155]">{name || '—'}</span>
      ),
    },
    {
      title: 'Số phiên bản',
      key: 'variantCount',
      width: 120,
      align: 'center',
      render: (_, record) => (
        <span className="adm-chip tabular-nums">
          {record.variants?.length || 0}
        </span>
      ),
    },
    {
      title: 'Tổng tồn kho',
      key: 'totalStock',
      width: 150,
      align: 'right',
      render: (_, record) => {
        const totalStock =
          record.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0;
        const meta = getStockMeta(totalStock);
        return (
          <div className="inline-flex items-center gap-8">
            <span className="text-[14px] font-semibold text-[#111827] tabular-nums">
              {totalStock.toLocaleString('vi-VN')}
            </span>
            <span className={`adm-pill ${meta.tone}`}>
              <span className="adm-pill-dot" />
              {meta.text}
            </span>
          </div>
        );
      },
    },
    {
      title: 'Ngày nhập gần nhất',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      sorter: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      render: (date) => (
        <span className="text-[13px] text-[#64748b] tabular-nums">
          {date ? dayjs(date).format('DD/MM/YYYY') : '—'}
        </span>
      ),
    },
  ];

  const expandedRowRender = (record) => {
    const variantColumns = [
      {
        title: 'Phiên bản',
        key: 'variant',
        render: (_, v) => (
          <div className="flex items-center gap-8 flex-wrap">
            <span className="text-[13px] font-medium text-[#111827]">
              {v.variantId?.name || 'Mặc định'}
            </span>
            {v.variantColor && (
              <span className="adm-chip">{v.variantColor}</span>
            )}
          </div>
        ),
      },
      {
        title: 'Số lượng tồn',
        dataIndex: 'stock',
        key: 'stock',
        align: 'center',
        width: 180,
        render: (stock) => {
          const meta = getStockMeta(stock);
          return (
            <span className={`adm-pill ${meta.tone}`}>
              <span className="adm-pill-dot" />
              {stock} · {meta.text}
            </span>
          );
        },
      },
      {
        title: 'Giá vốn',
        dataIndex: 'cost',
        key: 'cost',
        align: 'right',
        width: 150,
        render: (cost) => (
          <span className="text-[13px] font-medium text-[#111827] tabular-nums">
            {cost ? `${formatCurrency(cost)}₫` : '—'}
          </span>
        ),
      },
    ];

    return (
      <div className="adm-exp-wrap">
        <div className="adm-exp-sheet">
          <Table
            className="adm-table is-compact bg-white"
            columns={variantColumns}
            dataSource={record.variants || []}
            rowKey={(variant, index) => `${record._id}-${index}`}
            pagination={false}
            scroll={{ x: 480 }}
          />
        </div>
      </div>
    );
  };

  const hasActiveFilters = Boolean(
    searchText || selectedBranch !== 'all' || showOutOfStockOnly,
  );

  if (loading) {
    return (
      <div className="w-full h-[calc(100vh-120px)] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="adm-page">
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Tồn kho</h1>
          <p className="adm-subtitle">
            {branches.length > 0
              ? `Chi nhánh: ${branches.join(', ')}`
              : 'Theo dõi số lượng tồn kho theo từng chi nhánh'}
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
        </div>
      </div>

      {/* KPI Strip */}
      <div className="adm-kpi-grid">
        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Mặt hàng trong kho</span>
            <span className="adm-kpi-icon slate">
              <HiOutlineCube size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.totalProducts}</div>
          <span className="adm-kpi-caption">Theo danh mục sản phẩm</span>
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng số lượng tồn</span>
            <span className="adm-kpi-icon blue">
              <HiOutlineArchiveBox size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">
            {stats.totalStock.toLocaleString('vi-VN')}
          </div>
          <span className="adm-kpi-caption">Trên tất cả chi nhánh</span>
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Sắp hết hàng</span>
            <span className="adm-kpi-icon amber">
              <HiOutlineExclamationTriangle size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.lowStockItems}</div>
          <span className="adm-kpi-caption">Tồn kho dưới 10</span>
        </div>

        <div
          className={`adm-kpi-card is-clickable${showOutOfStockOnly ? ' is-active' : ''}`}
          onClick={() => setShowOutOfStockOnly((prev) => !prev)}
          role="button"
          tabIndex={0}
        >
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Đã hết hàng</span>
            <span className="adm-kpi-icon rose">
              <HiOutlineXCircle size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">{stats.outOfStockItems}</div>
          <span className="adm-kpi-caption">Nhấn để lọc nhanh</span>
        </div>
      </div>

      {outOfStockProducts.length > 0 && (
        <Alert
          type="warning"
          showIcon
          icon={<HiOutlineExclamationTriangle size={18} />}
          closable
          style={{ borderRadius: 10 }}
          message={`Có ${outOfStockProducts.length} phiên bản đã hết hàng`}
          description={
            <div className="text-[13px] text-[#475569]">
              {outOfStockProducts
                .slice(0, 5)
                .map((v) => v.variantId?.name)
                .filter(Boolean)
                .join(', ')}
              {outOfStockProducts.length > 5 && (
                <>
                  {' · '}
                  <a
                    onClick={() => setShowOutOfStockOnly(true)}
                    className="text-[#cb1c22] font-medium"
                  >
                    Lọc toàn bộ
                  </a>
                </>
              )}
            </div>
          }
        />
      )}

      <div className="adm-panel">
        <div className="adm-toolbar">
          <div className="adm-toolbar-left">
            <Input
              className="adm-search"
              placeholder="Tìm sản phẩm, chi nhánh..."
              prefix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />

            <Select
              className="adm-select"
              placeholder="Chi nhánh"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              value={selectedBranch}
              onChange={setSelectedBranch}
            >
              <Option value="all">Tất cả chi nhánh</Option>
              {branches.map((branch) => (
                <Option key={branch} value={branch}>
                  {branch}
                </Option>
              ))}
            </Select>

            <Checkbox
              checked={showOutOfStockOnly}
              onChange={(e) => setShowOutOfStockOnly(e.target.checked)}
            >
              <span className="text-[13px] text-[#475569]">Chỉ xem hết hàng</span>
            </Checkbox>
          </div>

          <div className="adm-toolbar-right">
            {hasActiveFilters && (
              <Button
                type="text"
                className="adm-btn-clear"
                icon={<HiOutlineXMark size={15} />}
                onClick={() => {
                  setSearchText('');
                  setSelectedBranch('all');
                  setShowOutOfStockOnly(false);
                }}
              >
                Xóa lọc
              </Button>
            )}
            <span className="adm-result-count">
              Hiển thị <strong>{filteredData.length}</strong> /{' '}
              {warehouses.length} dòng
            </span>
          </div>
        </div>

        <Table
          className="adm-table"
          columns={columns}
          dataSource={filteredData}
          rowKey="_id"
          expandable={{
            expandedRowRender,
            expandIcon: ({ expanded, onExpand, record }) => (
              <button
                type="button"
                className="w-26 h-26 inline-flex items-center justify-center rounded-md border-none bg-transparent text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#111827] cursor-pointer"
                onClick={(e) => onExpand(record, e)}
                aria-label="Xem biến thể"
              >
                {expanded ? (
                  <HiOutlineChevronDown size={15} />
                ) : (
                  <HiOutlineChevronRight size={15} />
                )}
              </button>
            ),
          }}
          pagination={{
            pageSize: 20,
            showTotal: (t, range) => `${range[0]}–${range[1]} trong ${t} dòng`,
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không có dữ liệu tồn kho"
              />
            ),
          }}
          scroll={{ x: 860 }}
        />
      </div>
    </div>
  );
};

export default WarehouseManagement;
