import { BannerSlot, SearchBox, UserAvatar } from '@/components/app';
import { useEffect, useState } from 'react';
import { useAppContext } from '@contexts';
import { ChatBot } from '@components/users';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { UserInformation } from '@components/users';
import { BsFillBagFill, BsGeoAltFill } from 'react-icons/bs';
import { FiArrowUpRight } from 'react-icons/fi';
import { HiChevronDown, HiMapPin } from 'react-icons/hi2';
import { IoPerson, IoSearch } from 'react-icons/io5';
import {
  Layout,
  Typography,
  Button,
  Flex,
  Spin,
  Dropdown,
  Popover,
  Drawer,
  Image,
  Collapse,
  Menu,
} from 'antd';
import FooterComponent from './footer';
import '@styles/users-layout.css';
import Branchs from '@/services/branches';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

function Header() {
  const { user, message, logout } = useAppContext();
  const navigate = useNavigate();
  const [branchOpen, setBranchOpen] = useState(false);
  const [branchSearch, setBranchSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const Text = Typography;

  const { data: allBrands = [] } = useQuery({
    queryKey: queryKeys.branches,
    queryFn: async () => {
      const res = await Branchs.getAll();
      return res?.data?.data || [];
    },
    staleTime: STALE_TIME.BRANCHES,
  });

  useEffect(() => {
    document.title = 'TechShop | Mua sắm thả ga';
  }, []);

  const openBranchDirection = (branch) => {
    const coords = branch?.location?.coordinates;
    const destination =
      Array.isArray(coords) && coords.length === 2
        ? `${coords[1]},${coords[0]}`
        : encodeURIComponent(`${branch?.name || ''}, ${branch?.address || ''}`);

    const openWithoutOrigin = () => {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const origin = `${position.coords.latitude},${position.coords.longitude}`;
          const url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
          window.open(url, '_blank', 'noopener,noreferrer');
        },
        () => {
          openWithoutOrigin();
        },
        { timeout: 4000 },
      );
    } else {
      openWithoutOrigin();
    }
  };

  const filteredBranches = allBrands.filter((branch) => {
    if (!branchSearch.trim()) return true;
    const q = branchSearch.trim().toLowerCase();
    return (
      branch.name?.toLowerCase().includes(q) ||
      branch.address?.toLowerCase().includes(q)
    );
  });

  const renderBranchRow = (branch, index, isMobile = false) => (
    <div
      key={branch._id || index}
      className={`branch-row flex items-center justify-between gap-[12px] transition-colors hover:bg-[#fff9f9] ${
        isMobile ? 'py-[11px] px-[4px]' : 'px-[16px] py-[13px]'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="branch-row-name text-[14px] font-semibold text-[#111827] leading-snug truncate transition-colors">
          {branch.name}
        </div>
        <div className="text-[12.5px] text-[#6b7280] mt-[2px] leading-snug line-clamp-2">
          {branch.address}
        </div>
        {branch.phone && (
          <a
            href={`tel:${branch.phone}`}
            onClick={(e) => e.stopPropagation()}
            className="branch-phone-link inline-block text-[12px] mt-[3px]"
          >
            {branch.phone}
          </a>
        )}
      </div>

      <button
        type="button"
        onClick={() => openBranchDirection(branch)}
        className="branch-dir-btn"
      >
        <span>Chỉ đường</span>
        <FiArrowUpRight size={14} />
      </button>
    </div>
  );

  const branchPopoverContent = (
    <div className="w-[348px] font-inter bg-white">
      <div className="px-[16px] py-[13px] bg-[#fafafa] border-b border-gray-200/80 flex items-center justify-between">
        <span className="inline-flex items-center gap-[7px] text-[14.5px] font-bold text-[#111827]">
          <BsGeoAltFill className="text-[#cb1c22] text-[15px]" />
          <span>Hệ thống cửa hàng</span>
        </span>
        <span className="text-[12px] font-semibold text-[#cb1c22] bg-[#fef2f2] px-[9px] py-[2px] rounded-full">
          {allBrands.length} chi nhánh
        </span>
      </div>

      {allBrands.length >= 5 && (
        <div className="px-[14px] pt-[10px] pb-[4px]">
          <div className="flex items-center gap-[8px] px-[10px] py-[7px] rounded-full bg-[#f3f4f6] border border-transparent focus-within:bg-white focus-within:border-gray-300 transition-colors">
            <IoSearch size={15} className="text-gray-400 shrink-0" />
            <input
              type="text"
              value={branchSearch}
              onChange={(e) => setBranchSearch(e.target.value)}
              placeholder="Tìm cửa hàng..."
              className="w-full bg-transparent border-none outline-none text-[12.5px] text-gray-800 placeholder:text-gray-400"
            />
          </div>
        </div>
      )}

      <div className="max-h-[320px] overflow-y-auto branch-list-scroll divide-y divide-gray-100">
        {filteredBranches.length > 0 ? (
          filteredBranches.map((branch, index) =>
            renderBranchRow(branch, index),
          )
        ) : (
          <div className="py-[24px] text-center text-[13px] text-gray-400">
            Không tìm thấy chi nhánh phù hợp
          </div>
        )}
      </div>
    </div>
  );

  const drawerBranchItems = [
    {
      key: '1',
      label: (
        <div className="flex items-center justify-between pr-[4px]">
          <span className="font-medium text-gray-800">Hệ thống chi nhánh</span>
          <span className="text-[12px] text-gray-400">{allBrands.length}</span>
        </div>
      ),
      children: (
        <div className="divide-y divide-gray-100">
          {allBrands.map((branch, index) =>
            renderBranchRow(branch, index, true),
          )}
        </div>
      ),
    },
  ];

  return (
    <Layout.Header
      id="main-header"
      className="print:hidden! font-inter! p-8! lg:px-4! w-full! fixed! top-0! left-0! right-0! z-[99]! lg:p-10! bg-gradient-primary-to-secondary! xl:h-70! flex! flex-col! lg:flex-row! items-center! justify-center! border-b! border-gray-200! h-auto! min-h-[60px]! lg:h-20!"
    >
      <div className="w-full lg:w-5/6 flex items-center justify-between gap-[8px] lg:gap-[28px] mb-2 lg:mb-0">
        {/* HAMBURGER MENU (MOBILE) */}
        <div className="lg:hidden flex items-center">
          <Button
            type="text"
            icon={
              <svg
                width="21"
                height="15"
                viewBox="0 0 21 15"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M0.777557 1.19531C0.777557 0.781099 1.11334 0.445312 1.52756 0.445312H19.5276C19.9418 0.445312 20.2776 0.781099 20.2776 1.19531C20.2776 1.60953 19.9418 1.94531 19.5276 1.94531H1.52756C1.11334 1.94531 0.777557 1.60953 0.777557 1.19531Z"
                  fill="white"
                ></path>
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M0.777557 7.69531C0.777557 7.2811 1.11334 6.94531 1.52756 6.94531H15.5276C15.9418 6.94531 16.2776 7.2811 16.2776 7.69531C16.2776 8.10953 15.9418 8.44531 15.5276 8.44531H1.52756C1.11334 8.44531 0.777557 8.10953 0.777557 7.69531Z"
                  fill="white"
                ></path>
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M0.777557 14.1953C0.777557 13.7811 1.11334 13.4453 1.52756 13.4453H19.5276C19.9418 13.4453 20.2776 13.7811 20.2776 14.1953C20.2776 14.6095 19.9418 14.9453 19.5276 14.9453H1.52756C1.11334 14.9453 0.777557 14.6095 0.777557 14.1953Z"
                  fill="white"
                ></path>
              </svg>
            }
            onClick={() => setMobileMenuOpen(true)}
            className="text-white! rounded-xl! w-[44px]! h-[44px]! flex! items-center! justify-center!"
          />
        </div>

        {/* LOGO */}
        <div className="flex-shrink-0 flex-1 lg:flex-none flex justify-center lg:justify-start">
          <Link to="/" className="inline-flex items-center leading-none">
            <Typography.Text className="font-inter! font-bold! text-[22px]! md:text-[24px]! xl:text-[26px]! leading-none! tracking-tight! cursor-pointer! text-white! m-0!">
              TechShop
            </Typography.Text>
          </Link>
        </div>

        {/* BRANCH (DESKTOP) */}
        <div className="hidden lg:flex shrink-0">
          <Popover
            content={branchPopoverContent}
            trigger={['hover', 'click']}
            placement="bottomLeft"
            arrow={false}
            open={branchOpen}
            onOpenChange={setBranchOpen}
            overlayClassName="branch-popover"
          >
            <button
              type="button"
              className={`branch-trigger-btn ${branchOpen ? 'is-open' : ''}`}
            >
              <HiMapPin size={16} className="branch-trigger-icon shrink-0" />
              <span className="text-[14px] font-semibold whitespace-nowrap">
                Chi nhánh
              </span>
              <span className="branch-trigger-divider" aria-hidden="true" />
              <HiChevronDown
                size={14}
                className="branch-trigger-chevron shrink-0"
              />
            </button>
          </Popover>
        </div>

        {/* SEARCH (DESKTOP) */}
        <div className="hidden lg:flex items-center flex-1 max-w-[460px]">
          <SearchBox />
        </div>

        <div className="flex items-center gap-4 sm:gap-15">
          {user || localStorage.getItem('access_token') ? (
            <div className="hidden! lg:flex! items-center">
              <UserInformation />
            </div>
          ) : (
            <div className="hidden lg:flex items-center">
              <Dropdown
                placement="bottomRight"
                menu={{
                  items: [
                    {
                      key: 'login',
                      label: 'Đăng nhập',
                      onClick: () => navigate('/login'),
                    },
                    {
                      key: 'signup',
                      label: 'Đăng ký',
                      onClick: () => navigate('/signup'),
                    },
                  ],
                }}
              >
                <span className="w-[44px] h-[44px] rounded-full bg-[#7d161c] hover:bg-[#661217] text-white flex items-center justify-center leading-none cursor-pointer transition-colors">
                  <IoPerson size={19} />
                </span>
              </Dropdown>
            </div>
          )}
          <Button
            onClick={() => {
              if (!user) {
                navigate('/login');
                message.warning('Vui lòng đăng nhập để mở giỏ hàng');
              } else {
                navigate('/cart');
              }
            }}
            type="primary"
            size="large"
            icon={<BsFillBagFill />}
            className="text-white! bg-[#7d161c]! rounded-full! lg:bg-black! hover:bg-primary/80 sm:w-full! w-[44px]! h-[44px]! border-none"
          >
            <span className="hidden lg:inline ml-2 ">Giỏ hàng</span>
          </Button>
        </div>
      </div>

      <div className="lg:hidden w-full px-2 mt-8">
        <SearchBox />
      </div>

      {/* MOBILE DRAWER */}
      <Drawer
        title={
          <Typography.Text className="font-inter! font-bold! m-0! text-[20px]! tracking-tight! text-white!">
            TechShop
          </Typography.Text>
        }
        placement="left"
        onClose={() => setMobileMenuOpen(false)}
        open={mobileMenuOpen}
        closable={false}
        extra={
          <div
            className="text-white text-xl cursor-pointer font-bold"
            onClick={() => setMobileMenuOpen(false)}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g id="Dismiss">
                <path
                  id="Shape"
                  d="M4.2097 4.3871L4.29289 4.29289C4.65338 3.93241 5.22061 3.90468 5.6129 4.2097L5.70711 4.29289L12 10.585L18.2929 4.29289C18.6834 3.90237 19.3166 3.90237 19.7071 4.29289C20.0976 4.68342 20.0976 5.31658 19.7071 5.70711L13.415 12L19.7071 18.2929C20.0676 18.6534 20.0953 19.2206 19.7903 19.6129L19.7071 19.7071C19.3466 20.0676 18.7794 20.0953 18.3871 19.7903L18.2929 19.7071L12 13.415L5.70711 19.7071C5.31658 20.0976 4.68342 20.0976 4.29289 19.7071C3.90237 19.3166 3.90237 18.6834 4.29289 18.2929L10.585 12L4.29289 5.70711C3.93241 5.34662 3.90468 4.77939 4.2097 4.3871L4.29289 4.29289L4.2097 4.3871Z"
                  fill="white"
                ></path>
              </g>
            </svg>
          </div>
        }
        className="font-inter!"
        classNames={{
          header: 'bg-gradient-primary-to-secondary! px-12! py-10!',
          body: 'bg-gray-100! p-0!',
        }}
        width={320}
      >
        <div className="flex flex-col gap-3">
          {user ? (
            <>
              <div className="bg-white p-[14px] border-b border-gray-100 flex items-center gap-[12px]">
                <UserAvatar name={user.name} src={user.avatar} size={42} />
                <div className="min-w-0 flex-1 flex flex-col">
                  <Text className="font-semibold text-[15px] text-gray-900 truncate">
                    {user.name}
                  </Text>
                  <Text className="text-gray-500 text-[12.5px] truncate">
                    {user.email}
                  </Text>
                </div>
              </div>
              <Menu
                className="bg-transparent! border-none!"
                mode="inline"
                onClick={() => setMobileMenuOpen(false)}
                items={[
                  {
                    key: 'account',
                    label: <Link to="/account-info">Tài khoản của tôi</Link>,
                  },
                  {
                    key: 'admin',
                    label: <Link to="/admin/dashboard">Quản trị viên</Link>,
                  },
                  {
                    key: 'cart',
                    label: <Link to="/cart">Giỏ hàng</Link>,
                  },
                  {
                    key: 'logout',
                    label: <span className="text-primary">Đăng xuất</span>,
                    onClick: () => {
                      setMobileMenuOpen(false);
                      logout();
                    },
                  },
                ]}
              />
            </>
          ) : (
            <div className="flex items-center gap-16 p-12">
              <Flex vertical gap={10}>
                <Typography.Text className="text-[14px]! font-bold!">
                  Đăng nhập ngay để nhận nhiều ưu đãi hấp dẫn
                </Typography.Text>
                <Button
                  type="primary"
                  size="large"
                  className="bg-gradient-primary-to-secondary! w-fit! px-16! hover:bg-[#a1161b] lg:text-base! rounded-lg! text-[14px]! font-medium! h-40!"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('/login');
                  }}
                >
                  Đăng nhập
                </Button>
              </Flex>
              <div className="flex-1">
                <Image
                  src="/authentication.svg"
                  preview={false}
                  width={110}
                  height={110}
                />
              </div>
            </div>
          )}
        </div>

        <Collapse
          className="mx-10! bg-white! rounded-[12px]! border-gray-200/80!"
          items={drawerBranchItems}
        />

        <BannerSlot
          position="SIDEBAR_BANNER"
          variant="sidebar"
          maxItems={1}
          className="mx-10 mt-10 mb-12"
        />
      </Drawer>
    </Layout.Header>
  );
}

function UsersLayout() {
  const { loading } = useAppContext();
  const { pathname } = useLocation();
  const [headerHeight, setHeaderHeight] = useState(80);
  const hideFooterBanner =
    pathname.startsWith('/cart') ||
    pathname.startsWith('/order') ||
    pathname.startsWith('/account-info') ||
    pathname.startsWith('/payment');

  useEffect(() => {
    const header = document.getElementById('main-header');
    if (!header) return;

    const observer = new ResizeObserver(() => {
      setHeaderHeight(header.offsetHeight);
    });

    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <Layout className="font-inter! relative! flex! flex-col! items-center! overflow-x-clip! min-h-screen!">
      <Header />

      <Layout.Content
        className="w-5/6! max-lg:w-full! bg-[#f3f4f6]! min-h-screen! flex flex-col items-center rounded-none! sm:rounded-[10px]"
        style={{ marginTop: headerHeight }}
      >
        {loading ? (
          <div className="w-full min-h-[calc(100vh-80px)] flex items-center justify-center">
            <Spin size="large" />
          </div>
        ) : (
          <>
            <Outlet />
            {!hideFooterBanner && (
              <BannerSlot
                position="FOOTER_BANNER"
                variant="footer"
                heading="Ưu đãi tại TechShop"
                className="mt-[20px] mb-[6px] px-[12px] sm:px-0 print:hidden"
              />
            )}
            <ChatBot />
          </>
        )}
      </Layout.Content>

      <FooterComponent />
      <style>{`
        .overflow-y-auto::-webkit-scrollbar {
          width: 4px;
        }
        .overflow-y-auto::-webkit-scrollbar-track {
          background: #f1f1f1;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb {
          background: #c1c1c1;
          border-radius: 2px;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb:hover {
          background: #a8a8a8;
        }
      `}</style>
    </Layout>
  );
}

export default UsersLayout;
