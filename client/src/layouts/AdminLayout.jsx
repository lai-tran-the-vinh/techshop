import { useAppContext } from '@contexts';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Layout, Typography, Menu, Button, Tooltip, Drawer, Dropdown } from 'antd';
import '@styles/admin-layout.css';
import '@styles/admin-common.css';
import { useEffect, useMemo, useState } from 'react';
import { callLogout } from '@/services/apis';
import { clearUserQueries } from '@/lib/queryClient';
import { clearAllPageStates } from '@/utils/pageState';
import { hasPermission } from '@/helpers';
import { Actions, Subjects } from '@/constants/permissions';
import { UserAvatar } from '@/components/app';
import {
  HiOutlineChartPie,
  HiOutlineCube,
  HiOutlineArchiveBox,
  HiOutlineShoppingBag,
  HiOutlineBuildingStorefront,
  HiOutlineSquares2X2,
  HiOutlineTag,
  HiOutlinePhoto,
  HiOutlineUsers,
  HiOutlineShieldCheck,
  HiOutlineTicket,
  HiOutlineBars3,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineArrowRightOnRectangle,
  HiOutlineChevronDown,
  HiOutlineXMark,
} from 'react-icons/hi2';

const ROUTE_TO_MENU = [
  { prefix: '/admin/dashboard', key: 'dashboard' },
  { prefix: '/admin/product/add', key: 'addproduct', parent: 'product' },
  { prefix: '/admin/product', key: 'allproducts', parent: 'product' },
  { prefix: '/admin/warehouse/import', key: 'importinventory', parent: 'inventory' },
  { prefix: '/admin/warehouse/export', key: 'exportinventory', parent: 'inventory' },
  { prefix: '/admin/warehouse/transfer', key: 'transferinventory', parent: 'inventory' },
  { prefix: '/admin/warehouse', key: 'allinventory', parent: 'inventory' },
  { prefix: '/admin/order', key: 'order' },
  { prefix: '/admin/branch', key: 'branch' },
  { prefix: '/admin/category', key: 'category' },
  { prefix: '/admin/brand', key: 'brand' },
  { prefix: '/admin/banner', key: 'banner' },
  { prefix: '/admin/user', key: 'user' },
  { prefix: '/admin/authorization/roleuser', key: 'user-role', parent: 'permissions' },
  { prefix: '/admin/authorization/role', key: 'role', parent: 'permissions' },
  { prefix: '/admin/authorization/permission', key: 'permission', parent: 'permissions' },
  { prefix: '/admin/policy/warranty', key: 'warranty', parent: 'policy' },
  { prefix: '/admin/policy/promotion', key: 'promotion', parent: 'policy' },
];

function AdminLayout() {
  const { Text } = Typography;
  const { Header, Sider, Content } = Layout;

  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [drawerVisible, setDrawerVisible] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { user, message, permissions } = useAppContext();

  const activeRoute = useMemo(() => {
    const path = location.pathname;
    const match = ROUTE_TO_MENU.find((item) => path.startsWith(item.prefix));
    return match || { key: 'dashboard', parent: null };
  }, [location.pathname]);

  const [openKeys, setOpenKeys] = useState(() =>
    activeRoute.parent ? [activeRoute.parent] : [],
  );

  useEffect(() => {
    if (activeRoute.parent && !collapsed) {
      setOpenKeys((prev) =>
        prev.includes(activeRoute.parent)
          ? prev
          : [...prev, activeRoute.parent],
      );
    }
  }, [activeRoute.parent, collapsed]);

  const navItems = useMemo(() => {
    const items = [
      {
        key: 'dashboard',
        label: 'Tổng quan',
        icon: <HiOutlineChartPie size={19} className="adm-nav-icon" />,
        onClick: () => {
          navigate('/admin/dashboard');
          setDrawerVisible(false);
        },
      },
    ];

    if (hasPermission(permissions, Subjects.Product, Actions.Read)) {
      items.push({
        key: 'product',
        label: 'Sản phẩm',
        icon: <HiOutlineCube size={19} className="adm-nav-icon" />,
        children: [
          {
            key: 'allproducts',
            label: 'Danh sách sản phẩm',
            onClick: () => {
              navigate('/admin/product');
              setDrawerVisible(false);
            },
          },
          hasPermission(permissions, Subjects.Product, Actions.Create) && {
            key: 'addproduct',
            label: 'Thêm sản phẩm',
            onClick: () => {
              navigate('/admin/product/add');
              setDrawerVisible(false);
            },
          },
        ].filter(Boolean),
      });
    }

    if (
      hasPermission(permissions, Subjects.Inventory, Actions.Read) ||
      hasPermission(permissions, Subjects.Transfer, Actions.Read) ||
      hasPermission(permissions, Subjects.StockMovement, Actions.Read)
    ) {
      items.push({
        key: 'inventory',
        label: 'Kho hàng',
        icon: <HiOutlineArchiveBox size={19} className="adm-nav-icon" />,
        children: [
          hasPermission(permissions, Subjects.Inventory, Actions.Read) && {
            key: 'allinventory',
            label: 'Tồn kho',
            onClick: () => {
              navigate('/admin/warehouse');
              setDrawerVisible(false);
            },
          },
          (hasPermission(permissions, Subjects.StockMovement, Actions.Create) ||
            hasPermission(
              permissions,
              Subjects.StockMovement,
              Actions.Read,
            )) && {
            key: 'importinventory',
            label: 'Nhập hàng',
            onClick: () => {
              navigate('/admin/warehouse/import');
              setDrawerVisible(false);
            },
          },
          (hasPermission(permissions, Subjects.StockMovement, Actions.Create) ||
            hasPermission(
              permissions,
              Subjects.StockMovement,
              Actions.Read,
            )) && {
            key: 'exportinventory',
            label: 'Xuất hàng',
            onClick: () => {
              navigate('/admin/warehouse/export');
              setDrawerVisible(false);
            },
          },
          (hasPermission(permissions, Subjects.Transfer, Actions.Read) ||
            hasPermission(permissions, Subjects.Transfer, Actions.Create)) && {
            key: 'transferinventory',
            label: 'Chuyển kho',
            onClick: () => {
              navigate('/admin/warehouse/transfer');
              setDrawerVisible(false);
            },
          },
        ].filter(Boolean),
      });
    }

    if (hasPermission(permissions, Subjects.Order, Actions.Read)) {
      items.push({
        key: 'order',
        label: 'Đơn hàng',
        icon: <HiOutlineShoppingBag size={19} className="adm-nav-icon" />,
        onClick: () => {
          navigate('/admin/order');
          setDrawerVisible(false);
        },
      });
    }

    if (hasPermission(permissions, Subjects.Branch, Actions.Read)) {
      items.push({
        key: 'branch',
        label: 'Chi nhánh',
        icon: <HiOutlineBuildingStorefront size={19} className="adm-nav-icon" />,
        onClick: () => {
          navigate('/admin/branch/management');
          setDrawerVisible(false);
        },
      });
    }

    if (hasPermission(permissions, Subjects.Category, Actions.Read)) {
      items.push({
        key: 'category',
        label: 'Danh mục',
        icon: <HiOutlineSquares2X2 size={19} className="adm-nav-icon" />,
        onClick: () => {
          navigate('/admin/category/management');
          setDrawerVisible(false);
        },
      });
    }

    if (hasPermission(permissions, Subjects.Brand, Actions.Read)) {
      items.push({
        key: 'brand',
        label: 'Thương hiệu',
        icon: <HiOutlineTag size={19} className="adm-nav-icon" />,
        onClick: () => {
          navigate('/admin/brand/management');
          setDrawerVisible(false);
        },
      });
    }

    if (
      hasPermission(permissions, Subjects.Banner, Actions.Read) ||
      hasPermission(permissions, Subjects.Banner, Actions.Create) ||
      hasPermission(permissions, Subjects.Banner, Actions.Update) ||
      hasPermission(permissions, Subjects.Banner, Actions.Delete)
    ) {
      items.push({
        key: 'banner',
        label: 'Banner',
        icon: <HiOutlinePhoto size={19} className="adm-nav-icon" />,
        onClick: () => {
          navigate('/admin/banner/management');
          setDrawerVisible(false);
        },
      });
    }

    if (hasPermission(permissions, Subjects.Benefit, Actions.Read)) {
      items.push({
        key: 'policy',
        label: 'Chính sách',
        icon: <HiOutlineTicket size={19} className="adm-nav-icon" />,
        children: [
          {
            key: 'warranty',
            label: 'Chính sách bảo hành',
            onClick: () => {
              navigate('/admin/policy/warranty/management');
              setDrawerVisible(false);
            },
          },
          {
            key: 'promotion',
            label: 'Khuyến mãi',
            onClick: () => {
              navigate('/admin/policy/promotion/management');
              setDrawerVisible(false);
            },
          },
        ],
      });
    }

    if (hasPermission(permissions, Subjects.User, Actions.Read)) {
      items.push({
        key: 'user',
        label: 'Người dùng',
        icon: <HiOutlineUsers size={19} className="adm-nav-icon" />,
        onClick: () => {
          navigate('/admin/user/management');
          setDrawerVisible(false);
        },
      });
    }

    items.push({
      key: 'permissions',
      label: 'Phân quyền',
      icon: <HiOutlineShieldCheck size={19} className="adm-nav-icon" />,
      children: [
        {
          key: 'role',
          label: 'Vai trò',
          onClick: () => {
            navigate('/admin/authorization/role/management');
            setDrawerVisible(false);
          },
        },
        {
          key: 'permission',
          label: 'Quyền hạn',
          onClick: () => {
            navigate('/admin/authorization/permission/management');
            setDrawerVisible(false);
          },
        },
        {
          key: 'user-role',
          label: 'Gán vai trò',
          onClick: () => {
            navigate('/admin/authorization/roleuser/management');
            setDrawerVisible(false);
          },
        },
      ],
    });

    return items;
  }, [navigate, permissions]);

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);

      if (width < 1200) {
        setCollapsed(true);
      } else {
        setCollapsed(false);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = async () => {
    await callLogout();
    localStorage.removeItem('access_token');
    clearUserQueries();
    clearAllPageStates();
    message.success('Đăng xuất thành công');
    navigate('/');
  };

  const handleMenuToggle = () => {
    if (isMobile) {
      setDrawerVisible(!drawerVisible);
    } else {
      setCollapsed(!collapsed);
    }
  };

  const isCollapsedDesktop = collapsed && !isMobile;

  const userMenuItems = [
    {
      key: 'profile-info',
      disabled: true,
      label: (
        <div className="py-[2px] min-w-[180px] cursor-default">
          <div className="text-[13.5px] font-semibold text-[#0f172a] leading-snug">
            {user?.name || 'Quản trị viên'}
          </div>
          {user?.email && (
            <div className="text-[12px] text-[#4b5563] mt-[1px]">
              {user.email}
            </div>
          )}
        </div>
      ),
    },
    { type: 'divider' },
    {
      key: 'storefront',
      icon: <HiOutlineArrowTopRightOnSquare size={15} />,
      label: 'Xem cửa hàng',
      onClick: () => navigate('/'),
    },
    {
      key: 'logout',
      danger: true,
      icon: <HiOutlineArrowRightOnRectangle size={15} />,
      label: 'Đăng xuất',
      onClick: handleLogout,
    },
  ];

  const SidebarContent = () => (
    <div className="h-full flex flex-col bg-white">
      <div className="flex-1 overflow-y-auto py-10">
        <Menu
          mode="inline"
          items={navItems}
          selectedKeys={[activeRoute.key]}
          openKeys={isCollapsedDesktop ? undefined : openKeys}
          onOpenChange={(keys) => setOpenKeys(keys)}
          expandIcon={({ isOpen }) => (
            <HiOutlineChevronDown
              size={14}
              className={`adm-nav-chevron ${isOpen ? 'is-open' : ''}`}
            />
          )}
          className="adm-sider-menu border-none! bg-transparent"
          theme="light"
        />
      </div>

      <div
        className={`mt-auto py-10 border-t border-[#e5e7eb] flex flex-col gap-4 ${
          isCollapsedDesktop ? 'px-0 items-center' : 'px-10'
        }`}
      >
        <Tooltip
          title={isCollapsedDesktop ? 'Về trang chủ' : ''}
          placement="right"
        >
          <Button
            type="default"
            className={`adm-sider-footer-btn ${
              isCollapsedDesktop ? 'is-collapsed' : ''
            }`}
            onClick={() => navigate('/')}
          >
            <HiOutlineArrowTopRightOnSquare size={18} />
            {!isCollapsedDesktop && <span>Về trang chủ</span>}
          </Button>
        </Tooltip>

        <Tooltip title={isCollapsedDesktop ? 'Đăng xuất' : ''} placement="right">
          <Button
            type="default"
            className={`adm-sider-footer-btn is-logout ${
              isCollapsedDesktop ? 'is-collapsed' : ''
            }`}
            onClick={handleLogout}
          >
            <HiOutlineArrowRightOnRectangle size={18} />
            {!isCollapsedDesktop && <span>Đăng xuất</span>}
          </Button>
        </Tooltip>
      </div>
    </div>
  );

  return (
    <Layout className="w-full max-w-[100vw] overflow-x-hidden">
      <Header
        className="font-inter!"
        style={{
          padding: isMobile ? '0 14px' : '0 20px',
          width: '100%',
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1000,
          height: isMobile ? 56 : 60,
          lineHeight: 'normal',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#ffffff',
          borderBottom: '1px solid #e2e6ec',
        }}
      >
        <div className="flex items-center gap-[10px]">
          <button
            type="button"
            className="adm-header-menu-btn"
            onClick={handleMenuToggle}
            aria-label="Mở/đóng thanh điều hướng"
          >
            <HiOutlineBars3 size={21} />
          </button>

          <Link
            to="/admin/dashboard"
            className="inline-flex items-center gap-[10px] leading-none"
          >
            <Text className="font-bold! text-[21px]! lg:text-[22px]! leading-none! m-0! text-[#cb1c22]! tracking-tight">
              TechShop
            </Text>
            <span
              className="hidden sm:inline-block w-[1px] h-[14px] bg-[#d1d5db]"
              aria-hidden="true"
            />
            <span className="hidden sm:inline-block text-[12.5px] font-medium text-[#4b5563]">
              Quản trị
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-[10px]">
          <Tooltip title={isMobile ? 'Xem cửa hàng' : ''} placement="bottom">
            <button
              type="button"
              className="adm-header-store-btn"
              onClick={() => navigate('/')}
              aria-label="Xem cửa hàng"
            >
              <HiOutlineArrowTopRightOnSquare size={15} />
              <span className="hidden sm:inline">Xem cửa hàng</span>
            </button>
          </Tooltip>

          <span
            className="hidden sm:inline-block w-[1px] h-[18px] bg-[#e5e7eb]"
            aria-hidden="true"
          />

          <Dropdown
            menu={{ items: userMenuItems }}
            trigger={['click']}
            placement="bottomRight"
          >
            <button
              type="button"
              className="adm-header-user-btn"
              aria-label="Tài khoản quản trị"
            >
              <UserAvatar name={user?.name} src={user?.avatar} size={30} />
              <span className="hidden md:inline text-[13.5px] font-medium text-[#111827] max-w-[160px] truncate">
                {user?.name || 'Quản trị viên'}
              </span>
              <HiOutlineChevronDown size={14} className="text-[#4b5563]" />
            </button>
          </Dropdown>
        </div>
      </Header>

      <Layout style={{ marginTop: isMobile ? 56 : 60 }}>
        {!isMobile && (
          <Sider
            trigger={null}
            collapsible
            collapsed={collapsed}
            width={256}
            collapsedWidth={76}
            style={{
              overflow: 'hidden',
              height: 'calc(100vh - 60px)',
              position: 'fixed',
              left: 0,
              top: 60,
              background: '#ffffff',
              borderRight: '1px solid #e2e6ec',
              transition: 'all 0.2s ease',
              zIndex: 999,
            }}
          >
            <SidebarContent />
          </Sider>
        )}

        {isMobile && (
          <Drawer
            title={
              <span className="inline-flex items-center gap-[8px] leading-none">
                <Text className="font-bold! text-[20px]! m-0! text-[#cb1c22]! tracking-tight">
                  TechShop
                </Text>
                <span className="w-[1px] h-[13px] bg-[#d1d5db]" aria-hidden="true" />
                <span className="text-[12px] font-medium text-[#4b5563]">
                  Quản trị
                </span>
              </span>
            }
            placement="left"
            onClose={() => setDrawerVisible(false)}
            open={drawerVisible}
            width={260}
            closeIcon={<HiOutlineXMark size={20} className="text-[#4b5563]" />}
            classNames={{
              header:
                'bg-white! border-b! border-[#e2e6ec]! h-[56px]! min-h-[56px]! max-h-[56px]! py-0! px-16!',
            }}
            styles={{
              body: {
                padding: 0,
                height: '100%',
                overflow: 'auto',
              },
            }}
          >
            <SidebarContent />
          </Drawer>
        )}

        <Layout
          style={{
            marginLeft: isMobile ? 0 : collapsed ? 76 : 256,
            transition: 'margin-left 0.2s',
            minHeight: `calc(100vh - ${isMobile ? 56 : 60}px)`,
            background: '#f4f5f7',
          }}
        >
          <Content
            style={{
              padding: isMobile ? '16px' : '24px 28px',
              background: '#f4f5f7',
              minHeight: `calc(100vh - ${isMobile ? 56 : 60}px)`,
              overflowX: 'hidden',
            }}
          >
            <Outlet />
          </Content>
        </Layout>
      </Layout>
    </Layout>
  );
}

export default AdminLayout;
