import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  Card,
  Row,
  Col,
  Statistic,
  Table,
  Select,
  DatePicker,
  Spin,
  Alert,
  Typography,
  Space,
  Tag,
  Segmented,
} from 'antd';
import {
  HiOutlineArrowTrendingUp,
  HiOutlineArrowTrendingDown,
  HiOutlineMinus,
  HiOutlineWallet,
  HiOutlineShoppingBag,
  HiOutlineCurrencyDollar,
  HiOutlineArrowPath,
  HiOutlineChevronDown,
  HiOutlineCalendarDays,
  HiOutlineExclamationCircle,
  HiOutlineExclamationTriangle,
} from 'react-icons/hi2';
import {
  Bar,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  Area,
  ComposedChart,
  Brush,
} from 'recharts';
import dayjs from 'dayjs';

import axiosInstance from '@/services/apis';
import { formatCurrency } from '@/helpers';
import Branchs from '@/services/branches';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { Option } = Select;
const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

const CHART_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#475569',
  '#e11d48',
  '#0891b2',
  '#4f46e5',
  '#65a30d',
];

const BRANCH_COLORS = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#475569',
  '#e11d48',
  '#0891b2',
  '#4f46e5',
  '#65a30d',
  '#0284c7',
  '#0d9488',
  '#ea580c',
  '#64748b',
];

const Dashboard = () => {
  const [selectedPeriod, setSelectedPeriod] = useState('daily');
  const [dateRange, setDateRange] = useState(null);

  // Thêm state cho date range filter
  const [chartDateRange, setChartDateRange] = useState(null);

  useEffect(() => {
    document.title = 'Dashboard';
  }, []);

  // Hàm để lấy preset date ranges phổ biến
  const getDatePresets = () => {
    const today = dayjs();
    return {
      'Hôm nay': [today, today],
      '7 ngày qua': [today.subtract(6, 'day'), today],
      '30 ngày qua': [today.subtract(29, 'day'), today],
      '3 tháng qua': [today.subtract(3, 'month'), today],
      '6 tháng qua': [today.subtract(6, 'month'), today],
      'Năm nay': [today.startOf('year'), today],
      'Năm trước': [
        today.subtract(1, 'year').startOf('year'),
        today.subtract(1, 'year').endOf('year'),
      ],
    };
  };

  const fetchStats = async (period) => {
    try {
      const response = await axiosInstance.get(
        `/api/v1/dashboard/stats/${period}/current`,
        { timeout: 15000 },
      );
      return response.data?.data || null;
    } catch (error) {
      console.error(`Error fetching ${period} stats:`, error);
      return null;
    }
  };

  const fetchStatsWithComparison = async (period, date) => {
    try {
      const dateParam = date ? `?date=${date.toISOString()}` : '';
      const response = await axiosInstance.get(
        `/api/v1/dashboard/stats/${period}${dateParam}`,
        { timeout: 10000 },
      );
      return response.data?.data || {};
    } catch (error) {
      console.error(`Error fetching ${period} comparison data:`, error);
      return null;
    }
  };

  const fetchHistoricalData = async (
    period,
    startDate = null,
    endDate = null,
  ) => {
    try {
      let url = `/api/v1/dashboard/stats/${period}/historical?limit=30`;

      // Thêm date range nếu có
      if (startDate && endDate) {
        url += `&startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`;
      }

      const response = await axiosInstance.get(url, { timeout: 15000 });
      return response.data?.data || [];
    } catch (error) {
      console.error(`Error fetching ${period} historical data:`, error);
      return [];
    }
  };

  const { data: branch = [] } = useQuery({
    queryKey: queryKeys.admin.branches,
    queryFn: async () => {
      const response = await Branchs.getAll();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
  });

  const rangeKey = useMemo(() => {
    const d = dateRange?.[0] ? dateRange[0].format('YYYY-MM-DD') : '';
    const s = chartDateRange?.[0] ? chartDateRange[0].format('YYYY-MM-DD') : '';
    const e = chartDateRange?.[1] ? chartDateRange[1].format('YYYY-MM-DD') : '';
    return `${d}|${s}|${e}`;
  }, [dateRange, chartDateRange]);

  const {
    data: dashboardData,
    isLoading: loading,
    isFetching,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.dashboard('all', 'all', rangeKey),
    queryFn: async () => {
      const periods = ['daily', 'weekly', 'monthly', 'yearly'];
      const startDate = chartDateRange?.[0];
      const endDate = chartDateRange?.[1];

      const [statsResults, comparisonResults, historicalResults] =
        await Promise.all([
          Promise.all(periods.map((period) => fetchStats(period))),
          Promise.all(
            periods.map((period) =>
              fetchStatsWithComparison(period, dateRange?.[0]),
            ),
          ),
          Promise.all(
            periods.map((period) =>
              fetchHistoricalData(period, startDate, endDate),
            ),
          ),
        ]);

      const newAllStats = {};
      const newAllComparison = {};
      const newAllHistorical = {};
      const newAllBranchData = {};

      periods.forEach((period, index) => {
        newAllStats[period] = statsResults[index];
        newAllBranchData[period] = historicalResults[index];
        newAllComparison[period] = comparisonResults[index];
        newAllHistorical[period] = historicalResults[index];
      });

      return {
        allStats: newAllStats,
        allComparison: newAllComparison,
        allHistorical: newAllHistorical,
        allBranchData: newAllBranchData,
      };
    },
    staleTime: STALE_TIME.ADMIN,
    placeholderData: keepPreviousData,
  });

  const error = queryError
    ? queryError.message || 'Đã xảy ra lỗi khi tải dữ liệu'
    : null;
  const rawCurrentStats = dashboardData?.allStats?.[selectedPeriod] || null;
  const comparisonData = dashboardData?.allComparison?.[selectedPeriod] || null;
  const historicalData = dashboardData?.allHistorical?.[selectedPeriod] || [];
  const currentBranchData =
    dashboardData?.allBranchData?.[selectedPeriod] || [];

  const currentStats = useMemo(() => {
    const hasStatsData =
      rawCurrentStats &&
      (rawCurrentStats.totalOrders > 0 ||
        rawCurrentStats.totalRevenue > 0 ||
        rawCurrentStats._id);
    if (hasStatsData) return rawCurrentStats;

    if (!historicalData.length) return rawCurrentStats;

    const now = dayjs();
    const matched = historicalData.find((item) => {
      const d = dayjs(item.date);
      if (selectedPeriod === 'yearly') return d.year() === now.year();
      if (selectedPeriod === 'monthly') {
        return d.year() === now.year() && d.month() === now.month();
      }
      if (selectedPeriod === 'weekly') {
        return d.isSame(now, 'week');
      }
      return d.isSame(now, 'day');
    });

    return matched || rawCurrentStats;
  }, [rawCurrentStats, historicalData, selectedPeriod]);

  const handlePeriodChange = (value) => {
    setSelectedPeriod(value);
  };

  // Hàm xử lý thay đổi date range cho biểu đồ
  const handleChartDateRangeChange = (dates) => {
    setChartDateRange(dates);
  };

  // Hàm reset date filter
  const handleResetDateFilter = () => {
    setChartDateRange(null);
  };

  const ChangeIndicator = ({ change, showIcon = true }) => {
    const isPositive = change > 0;
    const isNegative = change < 0;

    const color = isPositive ? '#047857' : isNegative ? '#b91c1c' : '#374151';
    const bg = isPositive ? '#ecfdf5' : isNegative ? '#fef2f2' : '#f1f5f9';
    const Icon = isPositive
      ? HiOutlineArrowTrendingUp
      : isNegative
        ? HiOutlineArrowTrendingDown
        : HiOutlineMinus;

    return (
      <div className="inline-flex flex-wrap items-center gap-x-[6px] gap-y-[2px] mt-[2px]">
        <span
          className="inline-flex items-center gap-[4px] px-[7px] py-[2px] rounded-full text-[11.5px] sm:text-[12px] font-semibold tabular-nums shrink-0"
          style={{ color, backgroundColor: bg }}
        >
          {showIcon && <Icon size={13} />}
          {isPositive ? '+' : isNegative ? '-' : ''}
          {Math.abs(change).toFixed(1)}%
        </span>
        <span className="text-[12px] sm:text-[12.5px] font-medium text-[#4b5563]">
          so với kỳ trước
        </span>
      </div>
    );
  };

  const BranchOverview = () => {
    const [selectedBranch, setSelectedBranch] = useState(null);
    const activeBranch = selectedBranch ?? branch?.[0]?._id;

    const branchStats = currentBranchData || [];

    const filteredBranchStats = useMemo(() => {
      let data = Object.values(branchStats);
      data = data.filter((b) =>
        b?.branchOverview?.branchStats?.some(
          (bs) => bs.branchId === activeBranch,
        ),
      );
      return data;
    }, [branchStats, activeBranch]);

    const branchChartData = useMemo(() => {
      return filteredBranchStats?.flatMap((branch, index) => {
        const formattedDate = dayjs(branch.date).format(
          selectedPeriod === 'daily' || selectedPeriod === 'weekly'
            ? 'DD/MM'
            : selectedPeriod === 'monthly'
              ? 'MM/YYYY'
              : 'YYYY',
        );

        const branchData = branch.branchOverview?.branchStats.find(
          (bs) => bs.branchId === activeBranch,
        );

        return {
          branchId: activeBranch,
          branchName: branchData?.branchName,
          profitBranch: branchData?.totalProfit || 0,
          totalRevenueBranch: branchData?.totalRevenue,
          totalOrdersBranch: branchData?.totalOrders,
          date: formattedDate,
          color: BRANCH_COLORS[index % BRANCH_COLORS.length],
        };
      });
    }, [filteredBranchStats, activeBranch, selectedPeriod]);

    const pieChartData = useMemo(() => {
      if (!filteredBranchStats) return [];

      const branchMap = {};
      filteredBranchStats.forEach((day) => {
        day.branchOverview?.branchStats.forEach((branch) => {
          const id = branch.branchId;
          if (!branchMap[id]) {
            branchMap[id] = {
              branchId: id,
              branchName: branch.branchName,
              totalRevenue: 0,
            };
          }
          branchMap[id].totalRevenue += branch.totalRevenue;
        });
      });

      return Object.values(branchMap);
    }, [filteredBranchStats]);

    if (!branchStats || branchStats.length === 0) {
      return (
        <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
          Chưa có dữ liệu chi nhánh
        </div>
      );
    }

    return (
      <Row gutter={[12, 12]}>
        <Col xs={24} lg={16}>
          <div className="adm-panel h-full">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">Doanh thu theo chi nhánh</h2>
              <Select
                size="middle"
                className="adm-select md:w-[220px]!"
                value={activeBranch}
                onChange={(value) => setSelectedBranch(value)}
                placeholder="Chọn chi nhánh"
                suffixIcon={<HiOutlineChevronDown size={15} />}
              >
                {branch?.map((b) => (
                  <Option key={b._id} value={b._id}>
                    {b.name}
                  </Option>
                ))}
              </Select>
            </div>
            <div className="p-12 sm:p-16">
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart
                  data={branchChartData?.length ? branchChartData : []}
                  margin={{ top: 12, right: 8, bottom: 8, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis
                    dataKey="date"
                    stroke="#d1d5db"
                    fontSize={11.5}
                    tick={{ fill: '#374151' }}
                  />
                  <YAxis
                    width={42}
                    stroke="#d1d5db"
                    fontSize={11.5}
                    tick={{ fill: '#374151' }}
                    tickFormatter={(value) => `${(value / 1000000).toFixed(0)}M`}
                  />
                  <Legend
                    wrapperStyle={{
                      paddingTop: 12,
                      fontSize: 13,
                      color: '#1f2937',
                      fontWeight: 500,
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                      padding: '10px 12px',
                      fontSize: '13px',
                    }}
                    formatter={(value, name) => {
                      if (name === 'Doanh thu' || name === 'Lợi nhuận') {
                        return [`${formatCurrency(value)}đ`, name];
                      }
                      return [value.toLocaleString(), name];
                    }}
                  />
                  <Bar
                    dataKey="totalRevenueBranch"
                    fill="#2563eb"
                    name="Doanh thu"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="profitBranch"
                    fill="#059669"
                    name="Lợi nhuận"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={36}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Col>

        <Col xs={24} lg={8}>
          <div className="adm-panel h-full">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">Phân bổ theo chi nhánh</h2>
            </div>
            <div className="p-16">
              {pieChartData.length === 0 ? (
                <div className="h-[260px] flex items-center justify-center">
                  <div className="adm-empty py-[24px]!">
                    <p className="adm-empty-title">Chưa có dữ liệu chi nhánh</p>
                    <p className="adm-empty-desc">
                      Doanh thu phân bổ theo cửa hàng sẽ hiển thị tại đây khi phát sinh đơn hàng.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie
                        data={pieChartData}
                        dataKey="totalRevenue"
                        nameKey="branchName"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={82}
                        label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
                      >
                        {pieChartData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={BRANCH_COLORS[index % BRANCH_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #e5e7eb',
                          borderRadius: '8px',
                          boxShadow: 'none',
                          padding: '10px 12px',
                          fontSize: '13px',
                        }}
                        formatter={(value) => [
                          `${formatCurrency(value)}đ`,
                          'Doanh thu',
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="mt-12 flex flex-col gap-6">
                    {pieChartData.map((item, index) => (
                      <div
                        key={item.branchName}
                        className="flex items-center justify-between px-8 py-6 rounded-lg text-[13px]"
                        style={{
                          backgroundColor:
                            index % 2 === 0 ? '#fafafa' : 'transparent',
                        }}
                      >
                        <div className="flex items-center gap-8 min-w-0">
                          <span
                            className="w-10 h-10 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                BRANCH_COLORS[index % BRANCH_COLORS.length],
                            }}
                          />
                          <span className="text-[#334155] font-medium truncate">
                            {item.branchName}
                          </span>
                        </div>
                        <span className="text-[#111827] font-semibold tabular-nums whitespace-nowrap ml-8">
                          {formatCurrency(item.totalRevenue)}đ
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </Col>
      </Row>
    );
  };

  // Filtered chart data dựa trên date range
  const chartData = useMemo(() => {
    if (!historicalData || historicalData.length === 0) return [];

    let filteredData = historicalData
      .slice()
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    // Áp dụng date range filter nếu có
    if (chartDateRange && chartDateRange[0] && chartDateRange[1]) {
      const startDate = chartDateRange[0].startOf('day');
      const endDate = chartDateRange[1].endOf('day');

      filteredData = filteredData.filter((item) => {
        const itemDate = dayjs(item.date);
        return itemDate.isAfter(startDate) && itemDate.isBefore(endDate);
      });
    }

    return filteredData.map((item) => ({
      date: dayjs(item.date).format(
        selectedPeriod === 'daily'
          ? 'DD/MM'
          : selectedPeriod === 'weekly'
            ? 'DD/MM'
            : selectedPeriod === 'monthly'
              ? 'MM/YYYY'
              : 'YYYY',
      ),
      revenue: item.totalRevenue,
      profit: item.totalProfit || 0,
      orders: item.totalOrders,
      customers: item.totalCustomers || 0,
    }));
  }, [historicalData, selectedPeriod, chartDateRange]);

  const paymentMethodData = useMemo(() => {
    if (!currentStats?.paymentMethods) return [];

    return currentStats.paymentMethods.map((method, index) => ({
      name: method.method,
      value: method.amount,
      count: method.count,
      percentage: method.percentage,
      color: CHART_COLORS[index % CHART_COLORS.length],
    }));
  }, [currentStats]);

  const topProductsColumns = [
    {
      title: '#',
      dataIndex: 'index',
      key: 'index',
      width: 48,
      render: (_, __, index) => (
        <span
          className="inline-flex items-center justify-center w-24 h-24 rounded-md text-[12px] font-semibold tabular-nums"
          style={{
            backgroundColor: index < 3 ? '#fef2f2' : '#f1f5f9',
            color: index < 3 ? '#cb1c22' : '#64748b',
          }}
        >
          {index + 1}
        </span>
      ),
    },
    {
      title: 'Tên sản phẩm',
      dataIndex: 'productName',
      key: 'productName',
      ellipsis: true,
      render: (text) => (
        <span className="text-[13.5px] font-medium text-[#111827]">{text}</span>
      ),
    },
    {
      title: 'Đã bán',
      dataIndex: 'soldCount',
      key: 'soldCount',
      align: 'right',
      width: 90,
      render: (value) => (
        <span className="adm-chip tabular-nums">
          {value?.toLocaleString('vi-VN')}
        </span>
      ),
    },
    {
      title: 'Doanh thu',
      dataIndex: 'revenue',
      key: 'revenue',
      align: 'right',
      width: 130,
      render: (value) => (
        <span className="text-[13.5px] font-semibold text-[#111827] tabular-nums whitespace-nowrap">
          {formatCurrency(value || 0)}đ
        </span>
      ),
    },
  ];

  const topViewCountColumns = [
    {
      title: '#',
      dataIndex: 'index',
      key: 'index',
      width: 48,
      render: (_, __, index) => (
        <span
          className="inline-flex items-center justify-center w-24 h-24 rounded-md text-[12px] font-semibold tabular-nums"
          style={{
            backgroundColor: index < 3 ? '#f1f5f9' : '#f8fafc',
            color: index < 3 ? '#111827' : '#64748b',
          }}
        >
          {index + 1}
        </span>
      ),
    },
    {
      title: 'Tên sản phẩm',
      dataIndex: 'productName',
      key: 'productName',
      ellipsis: true,
      render: (text) => (
        <span className="text-[13.5px] font-medium text-[#111827]">{text}</span>
      ),
    },
    {
      title: 'Lượt xem',
      dataIndex: 'viewCount',
      key: 'viewCount',
      align: 'right',
      width: 100,
      render: (value) => (
        <span className="adm-chip tabular-nums">
          {value?.toLocaleString('vi-VN')}
        </span>
      ),
    },
  ];

  if (loading) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f4f5f7',
        }}
      >
        <Spin size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '24px' }}>
        <Alert
          message="Lỗi tải dữ liệu"
          description={error}
          type="error"
          showIcon
          icon={<HiOutlineExclamationCircle size={18} />}
          style={{ borderRadius: '8px' }}
          action={
            <Space>
              <a onClick={() => refetch()}>Thử lại</a>
            </Space>
          }
        />
      </div>
    );
  }

  if (!currentStats) {
    return (
      <div style={{ padding: '24px' }}>
        <Alert
          message="Chưa có dữ liệu"
          description={`Dữ liệu cho ${selectedPeriod} chưa được tải`}
          type="warning"
          showIcon
          icon={<HiOutlineExclamationTriangle size={18} />}
          style={{ borderRadius: '8px' }}
        />
      </div>
    );
  }

  return (
    <div className="adm-page">
      {/* Header */}
      <div className="adm-header">
        <div className="adm-header-left">
          <h1 className="adm-title">Tổng quan</h1>
          <p className="adm-subtitle">
            Theo dõi doanh thu, đơn hàng và tình hình bán hàng theo kỳ
          </p>
        </div>

        <div className="adm-header-actions">
          <Segmented
            value={selectedPeriod}
            onChange={handlePeriodChange}
            options={[
              { label: 'Hôm nay', value: 'daily' },
              { label: 'Tuần', value: 'weekly' },
              { label: 'Tháng', value: 'monthly' },
              { label: 'Năm', value: 'yearly' },
            ]}
          />
          <button
            type="button"
            onClick={() => refetch()}
            className="adm-btn-default cursor-pointer border"
            style={{ padding: '0 13px', height: 34, fontSize: 13 }}
          >
            <HiOutlineArrowPath
              size={15}
              className={isFetching ? 'animate-spin' : ''}
            />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="adm-kpi-grid cols-3">
        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng doanh thu</span>
            <span className="adm-kpi-icon emerald">
              <HiOutlineWallet size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">
            {formatCurrency(Number(currentStats?.totalRevenue || 0))}đ
          </div>
          {comparisonData?.comparison ? (
            <ChangeIndicator change={comparisonData.comparison.revenueChange} />
          ) : (
            <span className="adm-kpi-caption">Kỳ hiện tại</span>
          )}
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng đơn hàng</span>
            <span className="adm-kpi-icon slate">
              <HiOutlineShoppingBag size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">
            {Number(currentStats?.totalOrders || 0).toLocaleString('vi-VN')}
          </div>
          {comparisonData?.comparison ? (
            <ChangeIndicator change={comparisonData.comparison.ordersChange} />
          ) : (
            <span className="adm-kpi-caption">Kỳ hiện tại</span>
          )}
        </div>

        <div className="adm-kpi-card">
          <div className="adm-kpi-top">
            <span className="adm-kpi-label">Tổng lợi nhuận</span>
            <span className="adm-kpi-icon blue">
              <HiOutlineCurrencyDollar size={17} />
            </span>
          </div>
          <div className="adm-kpi-value">
            {formatCurrency(Number(currentStats?.totalProfit || 0))}đ
          </div>
          {comparisonData?.comparison ? (
            <ChangeIndicator
              change={comparisonData.comparison.profitChange || 0}
            />
          ) : (
            <span className="adm-kpi-caption">Kỳ hiện tại</span>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <Row gutter={[12, 12]}>
        <Col xs={24} lg={16}>
          <div className="adm-panel h-full">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">
                Doanh thu, lợi nhuận & đơn hàng
              </h2>
              <RangePicker
                value={chartDateRange}
                onChange={handleChartDateRangeChange}
                presets={getDatePresets()}
                format="DD/MM/YYYY"
                placeholder={['Từ ngày', 'Đến ngày']}
                suffixIcon={<HiOutlineCalendarDays size={15} />}
                className="adm-range"
                allowClear
              />
            </div>
            <div className="p-12 sm:p-16">
              <ResponsiveContainer width="100%" height={360}>
                <ComposedChart
                  data={chartData}
                  margin={{ top: 12, right: 0, bottom: 16, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis
                    dataKey="date"
                    stroke="#d1d5db"
                    fontSize={11.5}
                    tick={{ fill: '#374151' }}
                    padding={{ left: 6, right: 6 }}
                  />
                  <Brush
                    dataKey="date"
                    height={16}
                    stroke="#64748b"
                    fill="#f8fafc"
                    travellerWidth={10}
                    traveller={false}
                    strokeDasharray="3 3"
                  />
                  <YAxis
                    yAxisId="left"
                    width={42}
                    stroke="#d1d5db"
                    fontSize={11.5}
                    tickFormatter={(value) => `${(value / 1000000).toFixed(0)}M`}
                    tick={{ fill: '#374151' }}
                  />
                  <YAxis
                    yAxisId="right"
                    width={32}
                    orientation="right"
                    stroke="#d1d5db"
                    fontSize={11.5}
                    tick={{ fill: '#374151' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                      fontSize: '13px',
                    }}
                    formatter={(value, name) => {
                      if (name === 'Doanh thu' || name === 'Lợi nhuận') {
                        return [`${formatCurrency(value)}đ`, name];
                      }
                      return [value.toLocaleString(), name];
                    }}
                  />
                  <Legend
                    wrapperStyle={{
                      paddingTop: 10,
                      fontSize: 13,
                      color: '#1f2937',
                      fontWeight: 500,
                    }}
                  />
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <Bar
                    yAxisId="right"
                    dataKey="orders"
                    fill="#f59e0b"
                    name="Số đơn hàng"
                    radius={[5, 5, 0, 0]}
                    opacity={0.85}
                    maxBarSize={28}
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="revenue"
                    stroke="#2563eb"
                    fill="url(#colorRevenue)"
                    strokeWidth={2.2}
                    name="Doanh thu"
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="profit"
                    stroke="#059669"
                    fill="url(#colorProfit)"
                    strokeWidth={2.2}
                    name="Lợi nhuận"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Col>

        <Col xs={24} lg={8}>
          <div className="adm-panel h-full">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">Phương thức thanh toán</h2>
            </div>
            <div className="p-16">
              {paymentMethodData.length === 0 ? (
                <div className="h-[340px] flex items-center justify-center">
                  <div className="adm-empty py-[24px]!">
                    <p className="adm-empty-title">
                      Chưa có giao dịch trong kỳ này
                    </p>
                    <p className="adm-empty-desc">
                      Tỉ trọng thanh toán tiền mặt và VNPay sẽ tự động cập nhật khi có đơn phát sinh.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={270}>
                    <PieChart>
                      <Pie
                        data={paymentMethodData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        outerRadius={88}
                        innerRadius={48}
                        fill="#2563eb"
                        dataKey="value"
                        label={({ percentage }) => `${percentage.toFixed(1)}%`}
                      >
                        {paymentMethodData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #e5e7eb',
                          borderRadius: '8px',
                          boxShadow: 'none',
                          fontSize: '13px',
                        }}
                        formatter={(value) => [
                          `${formatCurrency(value)}đ`,
                          'Giá trị',
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-12 flex flex-col">
                    {paymentMethodData.map((item, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between py-8 text-[13px]"
                        style={{
                          borderBottom:
                            index < paymentMethodData.length - 1
                              ? '1px solid #f1f5f9'
                              : 'none',
                        }}
                      >
                        <div className="flex items-center gap-8">
                          <span
                            className="w-10 h-10 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="text-[#334155] font-medium">
                            {item.name === 'cash'
                              ? 'Tiền mặt'
                              : item.name === 'vnpay'
                                ? 'VNPay'
                                : item.name === 'momo'
                                  ? 'Ví MoMo'
                                  : item.name === 'bank'
                                    ? 'Chuyển khoản'
                                    : item.name}
                          </span>
                        </div>
                        <span className="text-[#111827] font-semibold tabular-nums">
                          {formatCurrency(item.value)}đ
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </Col>
      </Row>

      {/* Branch Overview */}
      <BranchOverview />

      {/* Product Tables */}
      <Row gutter={[12, 12]}>
        <Col xs={24} lg={12}>
          <div className="adm-panel h-full">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">Top sản phẩm bán chạy</h2>
            </div>
            {(currentStats?.topSellingProducts || []).length === 0 ? (
              <div className="adm-empty py-[36px]!">
                <p className="adm-empty-title">Chưa có sản phẩm bán ra</p>
                <p className="adm-empty-desc">
                  Danh sách bán chạy nhất sẽ tự động cập nhật khi có đơn hoàn tất trong kỳ.
                </p>
              </div>
            ) : (
              <Table
                className="adm-table is-compact"
                dataSource={currentStats?.topSellingProducts || []}
                columns={topProductsColumns}
                pagination={false}
                rowKey="productId"
                scroll={{ x: 460 }}
              />
            )}
          </div>
        </Col>

        <Col xs={24} lg={12}>
          <div className="adm-panel h-full">
            <div className="adm-panel-head">
              <h2 className="adm-panel-title">Sản phẩm được xem nhiều</h2>
            </div>
            {(currentStats?.mostViewedProducts || []).length === 0 ? (
              <div className="adm-empty py-[36px]!">
                <p className="adm-empty-title">Chưa có dữ liệu lượt xem</p>
                <p className="adm-empty-desc">
                  Các sản phẩm được khách quan tâm nhiều nhất sẽ hiển thị tại đây.
                </p>
              </div>
            ) : (
              <Table
                className="adm-table is-compact"
                dataSource={currentStats?.mostViewedProducts || []}
                columns={topViewCountColumns}
                pagination={false}
                rowKey="productId"
                scroll={{ x: 360 }}
              />
            )}
          </div>
        </Col>
      </Row>

      {currentStats?.lastUpdated && (
        <div className="text-center text-[12.5px] text-[#4b5563] py-4">
          Cập nhật lần cuối:{' '}
          <span className="text-[#0f172a] font-semibold">
            {dayjs(currentStats.lastUpdated).format('DD/MM/YYYY · HH:mm:ss')}
          </span>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
