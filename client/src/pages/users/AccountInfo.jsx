import React, { useEffect, useState } from 'react';
import {
  Menu,
  Spin,
  Card,
  Select,
  Flex,
  Input,
  Button,
  Space,
  List,
  Modal,
  Tabs,
  Steps,
  Tag,
  Table,
  Typography,
  Row,
  Col,
  Divider,
  Form,
} from 'antd';
import Products from '@/services/products';
import { useAppContext } from '@/contexts';
import '@styles/account-info.css';
import dayjs from 'dayjs';
import ProductService from '@services/products';
import {
  UserOutlined,
  ShoppingOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  LogoutOutlined,
  ShopOutlined,
  PhoneOutlined,
  EnvironmentOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import Address from '@services/address';
import UserService from '@services/users';
import { callLogout } from '@/services/apis';
import Order from './Order';
import { formatCurrency } from '@/helpers';
import OrderTrackingMap from '@/components/app/ordertrackingmap';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import { getPageState, savePageState } from '@/utils/pageState';

const AccountInfoPage = () => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const queryClient = useQueryClient();
  const { user, message, logout } = useAppContext();

  const initialSaved =
    navigationType === 'POP' ? getPageState(location.key) : null;

  const { data: provinces = [] } = useQuery({
    queryKey: queryKeys.provinces,
    queryFn: async () => (await Address.getAllProvinces()) || [],
    staleTime: STALE_TIME.PROVINCES,
  });

  const { data: userInfo = null, isPending: isUserPending } = useQuery({
    queryKey: queryKeys.userProfile(user?._id),
    queryFn: async () => {
      const response = await UserService.get(user._id);
      if (response.status === 200) {
        return response.data.data;
      }
      if (response.status === 401 || response.status === 403) {
        window.location.reload();
      }
      throw new Error('Lỗi khi lấy thông tin người dùng.');
    },
    enabled: Boolean(user?._id),
    staleTime: STALE_TIME.USER_DATA,
  });

  const { data: orders = null } = useQuery({
    queryKey: queryKeys.orders(user?._id),
    queryFn: async () => {
      const productService = new ProductService();
      const response = await productService.getAllOrder();
      if (response.status === 200) {
        return response.data.data;
      }
      throw new Error('Không thể lấy danh sách đơn hàng.');
    },
    enabled: Boolean(user?._id),
    staleTime: STALE_TIME.USER_DATA,
  });

  const [discount, setDiscount] = useState(null);
  const [editingAddressIndex, setEditingAddressIndex] = useState(null);
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [deleteAddressIndex, setDeleteAddressIndex] = useState(null);
  const [selectedCommune, setSelectedCommune] = useState(null);
  const [communes, setCommunes] = useState([]);
  const [isDeleteAddressModalOpen, setIsDeleteAddressModalOpen] =
    useState(false);
  const [selectedMenu, setSelectedMenu] = useState(
    () => initialSaved?.selectedMenu ?? 'personal',
  );
  const [isAddressModalVisible, setIsAddressModalVisible] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [updateUserInfo, setUpdateUserInfo] = useState(() => userInfo);
  const [activeOrderTab, setActiveOrderTab] = useState(
    () => initialSaved?.activeOrderTab ?? 'all',
  );
  const [ordersToShow, setOrdersToShow] = useState(() =>
    orders
      ? orders.map((order) => ({
          id: order._id,
          date: order.createdAt,
          total: order.totalPrice,
          items: order.items,
          status: order.status,
        }))
      : null,
  );
  const [isOrderDetailModalOpen, setIsOrderDetailModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isReturned, setIsReturned] = useState(false);
  const [form] = Form.useForm();
  const loading = Boolean(user?._id) && isUserPending;

  useEffect(() => {
    if (userInfo) {
      setUpdateUserInfo(userInfo);
    }
  }, [userInfo]);

  useEffect(() => {
    savePageState(location.key, { selectedMenu, activeOrderTab });
  }, [location.key, selectedMenu, activeOrderTab]);
  useEffect(() => {
    if (orders) {
      const ordersToShow = orders.map((order) => {
        return {
          id: order._id,
          date: order.createdAt,
          total: order.totalPrice,
          items: order.items,
          status: order.status,
        };
      });
      setOrdersToShow(ordersToShow);
    }
  }, [orders]);

  useEffect(() => {
    if (selectedOrder && orders) {
      const selectedOrderDiscount = orders.find(
        (order) => order._id === selectedOrder.id,
      )?.appliedPromotions[0];
      if (!selectedOrderDiscount) {
        setDiscount('0%');
        return;
      }
      if (selectedOrderDiscount?.valueType === 'percent') {
        setDiscount(`${selectedOrderDiscount?.value}%`);
      } else {
        setDiscount(`${selectedOrderDiscount?.value}VNĐ`);
      }
    }
  }, [selectedOrder]);

  const fetchCommunes = async (provinceCode) => {
    try {
      const communesData = await queryClient.fetchQuery({
        queryKey: queryKeys.communes(provinceCode),
        queryFn: async () => (await Address.getCommunes(provinceCode)) || [],
        staleTime: STALE_TIME.PROVINCES,
      });
      setCommunes(communesData || []);
      return communesData || [];
    } catch (error) {
      message.error('Không thể tải danh sách quận/huyện');
      return [];
    }
  };

  const refreshUser = async () => {
    if (!user?._id) return;
    await queryClient.invalidateQueries({
      queryKey: queryKeys.userProfile(user._id),
    });
  };

  const refreshOrders = async () => {
    if (!user?._id) return;
    await queryClient.invalidateQueries({
      queryKey: queryKeys.orders(user._id),
    });
  };

  const handlePayment = async (paymentInformation) => {
    try {
      message.loading('Đang xử lý');
      const productService = new Products();
      const response = await productService.payment(paymentInformation);
      if (response.status === 201) {
        window.location.href = response.data.data.payUrl;
        return;
      }
    } catch (error) {
      console.error('Đã có lỗi:', error);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    try {
      message.loading('Đang xóa địa chỉ');

      const isDefault = updateUserInfo.addresses[addressId].default;

      const updatedAddresses = updateUserInfo.addresses.filter(
        (_, index) => index !== addressId,
      );

      // Nếu địa chỉ bị xóa là mặc định, gán địa chỉ đầu tiên còn lại làm mặc định
      if (isDefault && updatedAddresses.length > 0) {
        updatedAddresses[0].default = true;
      }

      const updatedUser = {
        ...updateUserInfo,
        addresses: updatedAddresses,
      };

      const response = await UserService.update(updatedUser);

      if (response.status === 200) {
        await refreshUser();
        message.destroy();
        message.success('Xóa địa chỉ thành công');
      } else {
        throw new Error('Xóa thất bại');
      }
    } catch (error) {
      message.destroy();
      console.error('Lỗi khi xóa địa chỉ:', error);
      message.error('Xóa địa chỉ thất bại');
    }
  };

  const handleSetDefaultAddress = async (index) => {
    try {
      message.loading('Đang cập nhật địa chỉ mặc định...');

      const updatedAddresses = updateUserInfo.addresses.map((addr, i) => ({
        ...addr,
        default: i === index, // Địa chỉ được chọn sẽ là mặc định
      }));

      const updatedUser = {
        ...updateUserInfo,
        addresses: updatedAddresses,
      };

      const response = await UserService.update(updatedUser);
      if (response.status === 200) {
        await refreshUser();
        message.destroy();
      } else {
        throw new Error('Lỗi khi cập nhật');
      }
    } catch (error) {
      message.destroy();
      message.error('Không thể đặt làm mặc định');
      console.error(error);
    }
  };

  const getStatusSteps = (status) => {
    const steps = [
      { title: 'Chờ xử lý' },
      { title: 'Đang xử lý' },
      { title: 'Đã xác nhận' },
      { title: 'Đang vận chuyển' },
      { title: 'Đã giao hàng' },
    ];

    let current;
    switch (status) {
      case 'PENDING':
        current = 0;
        break;
      case 'PROCESSING':
        current = 1;
        break;
      case 'CONFIRMED':
        current = 2;
        break;
      case 'SHIPPING':
        current = 3;
        break;
      case 'DELIVERED':
        current = 4;
        break;
      default:
        break;
    }

    return { steps, current };
  };

  const getAddress = async (editingAddress) => {
    if (editingAddress) {
      const provincesData = await queryClient.fetchQuery({
        queryKey: queryKeys.provinces,
        queryFn: async () => (await Address.getAllProvinces()) || [],
        staleTime: STALE_TIME.PROVINCES,
      });
      const addressDetailParts = editingAddress.addressDetail
        ? editingAddress.addressDetail.split(', ')
        : [];
      const editingProvince = addressDetailParts[1] || '';
      const editingCommune = addressDetailParts[0] || '';

      const selectedProvince = provincesData.find(
        (province) => province.name === editingProvince,
      );
      setSelectedProvince(selectedProvince);

      if (selectedProvince) {
        const communesData = await fetchCommunes(selectedProvince.code);
        const selectedCommune = communesData.find(
          (commune) => commune.name === editingCommune,
        );
        setSelectedCommune(selectedCommune);
      }
    }
  };

  const updateAddress = async (updateUser) => {
    try {
      message.loading('Đang cập nhật');
      const response = await UserService.update(updateUser);
      if (response.status === 200) {
        await refreshUser();
        message.destroy();
        message.success('Cập nhật thông tin thành công');
        setIsAddressModalVisible(false);
        setEditingAddress(null);
        return;
      }
      throw new Error('Cập nhật thông tin thất bại');
    } catch (error) {
      console.error(error);
      message.destroy();
      message.error('Cập nhật thông tin thất bại');
    }
  };

  useEffect(() => {
    if (selectedMenu === 'personal') {
      document.title = 'Thông tin cá nhân';
    }
    if (selectedMenu === 'orders') {
      document.title = 'Danh sách đơn hàng';
    }
  }, [selectedMenu]);

  const listProductsColumn = [
    {
      title: 'Sản phẩm',
      dataIndex: 'product',
      key: 'product',
      render: (product, record) => {
        return (
          <>
            <div>{product?.name}</div>
            <div className="text-xs text-gray-500">{record?.variant?.name}</div>
            <div className="text-xs text-gray-500">{record?.variantColor}</div>
            {record?.warranty && (
              <div className="text-xs text-orange-500">
                Bảo hành: {record.warranty.name} (+
                {formatCurrency(record.warrantyPrice || 0)}đ)
              </div>
            )}
          </>
        );
      },
    },
    {
      title: 'Số lượng',
      dataIndex: 'quantity',
      key: 'quantity',
      align: 'center',
    },
    // {
    //   title: 'Giảm giá',
    //   dataIndex: 'discount',
    //   key: 'discount',
    //   align: 'center',
    //   render: () => <Typography.Text>{discount}</Typography.Text>,
    // },
    {
      title: 'Đơn giá',
      dataIndex: 'price',
      key: 'price',
      render: (price) => (
        <Typography.Text strong className="text-primary!">
          {`${price.toLocaleString()}đ`}
        </Typography.Text>
      ),
      align: 'right',
    },
    {
      title: 'Thành tiền',
      key: 'total',
      render: (total, record) => {
        let discountPercent = null;
        let discountMoney = null;

        if (discount?.includes('%')) {
          discountPercent = discount?.slice(0, discount?.length - 1);
        }

        if (discount?.includes('VNĐ')) {
          discountMoney = discount?.slice(0, discount?.length - 3);
        }

        return (
          <Typography.Text strong className="text-primary!">
            {`${(record.price * record.quantity).toLocaleString()}đ`}
          </Typography.Text>
        );
      },
      align: 'right',
    },
  ];

  const menuItems = [
    {
      key: 'personal',
      icon: <UserOutlined />,
      label: 'Thông tin cá nhân',
    },
    {
      key: 'orders',
      icon: <ShoppingOutlined />,
      label: 'Danh sách đơn hàng',
    },
  ];

  const handleMenuClick = (e) => {
    setSelectedMenu(e.key);
  };

  const getStatusColor = (status) => {
    const colors = {
      PENDING: 'orange',
      PROCESSING: 'cyan',
      CONFIRMED: 'blue',
      SHIPPING: 'purple',
      DELIVERED: 'green',
      CANCELLED: 'red',
      RETURNED: 'gray',
    };
    return colors[status] || 'gray';
  };

  const getStatusText = (status) => {
    const texts = {
      PROCESSING: 'Đang xử lý',
      CONFIRMED: 'Đã xác nhận',
      DELIVERED: 'Đã giao',
      SHIPPING: 'Đang giao',
      PENDING: 'Chờ xử lý',
      CANCELLED: 'Đã hủy',
      RETURNED: 'Đã trả hàng',
    };
    return texts[status] || status;
  };

  const getFilteredOrders = () => {
    if (!ordersToShow) return [];

    if (activeOrderTab === 'all') return ordersToShow;

    const statusMap = {
      pending: 'PENDING',
      processing: 'PROCESSING',
      confirmed: 'CONFIRMED',
      shipping: 'SHIPPING',
      delivered: 'DELIVERED',
      cancelled: 'CANCELLED',
      returned: 'RETURNED',
    };

    return ordersToShow.filter(
      (order) => order.status === statusMap[activeOrderTab],
    );
  };

  const handleCancel = async () => {
    try {
      message.loading('Đang hủy đơn hàng...');

      const response = await Products.cancelOrder(selectedOrder.id);

      message.destroy();

      if (response.status === 200) {
        queryClient.invalidateQueries({ queryKey: ['stock'] });
        await refreshOrders();
        setSelectedOrder(null);
        setIsOrderDetailModalOpen(false);
        message.success('Đã hủy đơn hàng thành công');
      } else {
        throw new Error('Không thể hủy đơn hàng');
      }
    } catch (error) {
      message.destroy();
      console.error('Lỗi khi hủy đơn hàng:', error);
      message.error('Không thể hủy đơn hàng. Vui lòng thử lại sau.');
    }
  };

  const handleReturnSubmit = async () => {
    try {
      const values = await form.validateFields();
      message.loading('Đang xử lý yêu cầu trả hàng...');
      const response = await Products.requestReturn(selectedOrder.id, {
        returnReason: values.returnReason,
      });

      message.destroy();

      if (response.status === 200) {
        queryClient.invalidateQueries({ queryKey: ['stock'] });
        await refreshOrders();
        setSelectedOrder(null);
        setIsOrderDetailModalOpen(false);

        form.resetFields();
        message.success('Yêu cầu trả hàng đã được gửi thành công');
      } else {
        throw new Error('Không thể tạo yêu cầu trả hàng');
      }
    } catch (error) {
      message.destroy();
      console.error('Lỗi khi tạo yêu cầu trả hàng:', error);
      message.error('Không thể tạo yêu cầu trả hàng. Vui lòng thử lại sau.');
    }
  };

  const orderColumns = [
    {
      title: 'Mã đơn hàng',
      dataIndex: 'id',
      key: 'id',
    },
    {
      title: 'Ngày đặt',
      dataIndex: 'date',
      key: 'date',
      render: (_, record) => {
        return dayjs(record.date).format('HH:mm:ss DD/MM/YYYY');
      },
    },
    {
      title: 'Sản phẩm',
      dataIndex: 'items',
      key: 'items',
      render: (item) => {
        if (!item) return 'Không có sản phẩm';

        return item.map((i) => i?.product?.name).join(', ');
      },
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'total',
      key: 'total',
      render: (total) => `${total.toLocaleString()} VND`,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        return (
          <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
        );
      },
    },
    {
      title: 'Hành động',
      key: 'action',
      render: (_, record) => (
        <EyeOutlined
          onClick={() => {
            setSelectedOrder(record);
            setIsOrderDetailModalOpen(true);
          }}
        />
      ),
      align: 'center',
    },
  ];

  const renderPersonalInfo = () => (
    <Card className="p-4 lg:p-12! max-lg:rounded-none!">
      <Typography.Title level={5}>Thông tin cá nhân</Typography.Title>
      <div style={{ marginBottom: '10px' }}>
        <label
          className="text-primary"
          style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}
        >
          Họ tên
        </label>
        <Input
          className="h-40!"
          placeholder="Nhập họ tên"
          value={updateUserInfo.name}
          onChange={(e) =>
            setUpdateUserInfo((prev) => ({
              ...prev,
              name: e.target.value,
            }))
          }
        />
      </div>

      <div style={{ marginBottom: '16px' }}>
        <label
          className="text-primary"
          style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}
        >
          Số điện thoại
        </label>
        <Input
          className="h-40!"
          placeholder="Nhập số điện thoại"
          value={updateUserInfo.phone}
          onChange={(e) =>
            setUpdateUserInfo((prev) => ({ ...prev, phone: e.target.value }))
          }
        />
      </div>

      <Button
        className="ml-auto! h-40!"
        type="primary"
        onClick={() => {
          updateAddress(updateUserInfo);
        }}
        style={{ marginBottom: '10px' }}
      >
        Cập nhật thông tin
      </Button>

      <Card
        title="Địa chỉ"
        size="small"
        className="mt-2 lg:mt-6 max-lg:rounded-none!"
        extra={
          <Button
            type="primary"
            className="my-10! h-40!"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingAddress({
                specificAddress: '',
                addressDetail: '',
                default: false,
                isDeleted: false,
                deletedAt: null,
              });
              setEditingAddressIndex(null); // báo đây là "thêm mới" chứ không phải sửa
              setSelectedProvince(null);
              setSelectedCommune(null);
              setIsAddressModalVisible(true);
            }}
          >
            Thêm địa chỉ
          </Button>
        }
      >
        <List
          dataSource={updateUserInfo.addresses}
          renderItem={(item, index) => {
            return (
              <List.Item
                className="flex! flex-col lg:flex-row items-start lg:items-center! gap-4 max-lg:!items-start"
                actions={[
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    onClick={async () => {
                      message.loading('Đang xử lý');
                      setEditingAddress(JSON.parse(JSON.stringify(item)));
                      setEditingAddressIndex(index);
                      await getAddress(item);
                      message.destroy();
                      setIsAddressModalVisible(true);
                    }}
                  >
                    Sửa
                  </Button>,

                  ...(userInfo?.addresses?.length > 1
                    ? [
                        <Button
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => {
                            setIsDeleteAddressModalOpen(true);
                            setDeleteAddressIndex(index);
                          }}
                        >
                          Xóa
                        </Button>,
                      ]
                    : []),

                  <Button
                    type="text"
                    disabled={item.default}
                    onClick={() => handleSetDefaultAddress(index)}
                  >
                    Đặt làm mặc định
                  </Button>,
                ]}
              >
                <List.Item.Meta
                  title={
                    item.default ? (
                      <Space>
                        {item.addressDetail + ', ' + item.specificAddress}
                        <Tag color="blue">Mặc định</Tag>
                      </Space>
                    ) : (
                      item.addressDetail + ', ' + item.specificAddress
                    )
                  }
                />
              </List.Item>
            );
          }}
        />
      </Card>

      <Modal
        title="Xóa địa chỉ"
        open={isDeleteAddressModalOpen}
        onCancel={() => {
          setIsDeleteAddressModalOpen(false);
        }}
        footer={null}
      >
        <Typography.Text>Bạn có chắc chắn muốn xóa địa chỉ?</Typography.Text>
        <Flex gap={8} justify="end">
          <Button
            className="h-40! min-w-100!"
            onClick={() => {
              setIsDeleteAddressModalOpen(false);
            }}
          >
            Hủy
          </Button>

          <Button
            type="primary"
            className="h-40! min-w-100!"
            onClick={async () => {
              await handleDeleteAddress(deleteAddressIndex);
              setIsDeleteAddressModalOpen(false);
            }}
          >
            Xóa
          </Button>
        </Flex>
      </Modal>

      <Modal
        title={
          editingAddressIndex !== null ? 'Cập nhật địa chỉ' : 'Thêm địa chỉ mới'
        }
        open={isAddressModalVisible}
        onCancel={() => {
          setIsAddressModalVisible(false);
          setEditingAddress(null);
        }}
        footer={null}
      >
        <div className="mb-16">
          <Flex gap={8} vertical>
            <Flex vertical>
              <label className="mb-4">Tỉnh/Thành phố</label>
              <Select
                value={selectedProvince?.code}
                placeholder="Chọn Tỉnh/Thành phố"
                options={provinces.map((province) => {
                  return { label: province.name, value: province.code };
                })}
                onChange={(value) => {
                  const province = provinces.find((p) => p.code === value);
                  setSelectedProvince(province);
                  // Reset Commune khi chọn Tỉnh mới
                  setSelectedCommune(null);
                  fetchCommunes(value);
                }}
              />
            </Flex>

            <Flex vertical>
              <label className="mb-4">Quận/Huyện</label>
              <Select
                value={selectedCommune?.code}
                placeholder="Chọn Quận/Huyện"
                options={communes.map((commune) => {
                  return { label: commune.name, value: commune.code };
                })}
                onChange={(value) => {
                  const commune = communes.find((c) => c.code === value);
                  setSelectedCommune(commune);
                }}
              />
            </Flex>
          </Flex>
          <Flex vertical className="mt-8!">
            <label className="mb-4">Địa chỉ chi tiết</label>
            <Input.TextArea
              placeholder="Nhập địa chỉ chi tiết"
              value={editingAddress?.specificAddress || ''}
              onChange={(event) => {
                setEditingAddress((prev) => {
                  return {
                    ...prev,
                    specificAddress: event.target.value,
                  };
                });
              }}
              className="min-h-70!"
            ></Input.TextArea>
          </Flex>
        </div>

        <Flex gap={8} justify="end">
          <Button
            className="h-40! min-w-100!"
            onClick={() => {
              setIsAddressModalVisible(false);
              setEditingAddress(null);
            }}
          >
            Hủy
          </Button>

          <Button
            type="primary"
            className="h-40! min-w-100!"
            onClick={async () => {
              if (
                !selectedProvince ||
                !selectedCommune ||
                !editingAddress?.specificAddress
              ) {
                return message.warning(
                  'Vui lòng điền đầy đủ thông tin địa chỉ',
                );
              }

              const newAddress = {
                specificAddress: editingAddress.specificAddress,
                addressDetail: `${selectedCommune.name}, ${selectedProvince.name}`,
                default: false, // tạm để false, lát set lại
                isDeleted: false,
                deletedAt: null,
              };

              let updatedAddresses = [...updateUserInfo.addresses];

              if (editingAddressIndex !== null) {
                // Cập nhật địa chỉ
                updatedAddresses[editingAddressIndex] = {
                  ...updatedAddresses[editingAddressIndex],
                  ...newAddress,
                };
              } else {
                // Thêm mới địa chỉ
                updatedAddresses.push(newAddress);
              }

              // Luôn gán địa chỉ đầu tiên là mặc định nếu không có địa chỉ mặc định nào
              const hasDefault = updatedAddresses.some((addr) => addr.default);
              if (!hasDefault) {
                updatedAddresses[0].default = true;
              }

              // Đảm bảo chỉ có 1 địa chỉ mặc định duy nhất
              const defaultIndex = updatedAddresses.findIndex(
                (addr) => addr.default,
              );
              updatedAddresses = updatedAddresses.map((addr, idx) => ({
                ...addr,
                default: idx === defaultIndex,
              }));

              const updateUser = {
                ...updateUserInfo,
                addresses: updatedAddresses,
              };

              await updateAddress(updateUser);
            }}
          >
            {editingAddressIndex !== null ? 'Cập nhật' : 'Thêm'}
          </Button>
        </Flex>
      </Modal>
    </Card>
  );

  const renderOrderList = () => (
    <div>
      <Card className="p-2 lg:p-12! max-lg:rounded-none!">
        <Typography.Title level={5}>Danh sách đơn hàng</Typography.Title>
        <Tabs
          activeKey={activeOrderTab}
          onChange={setActiveOrderTab}
          items={[
            {
              key: 'all',
              label: 'Tất cả',
              children: (
                <Table
                  dataSource={getFilteredOrders()}
                  columns={orderColumns}
                  rowKey="id"
                  bordered
                  scroll={{ x: 800 }}
                  pagination={{ pageSize: 10 }}
                />
              ),
            },
            {
              key: 'pending',
              label: 'Chờ xử lý',
              children: (
                <Table
                  dataSource={getFilteredOrders()}
                  columns={orderColumns}
                  rowKey="id"
                  bordered
                  scroll={{ x: 800 }}
                  pagination={{ pageSize: 10 }}
                />
              ),
            },
            {
              key: 'processing',
              label: 'Đang xử lý',
              children: (
                <Table
                  dataSource={getFilteredOrders()}
                  columns={orderColumns}
                  rowKey="id"
                  bordered
                  scroll={{ x: 800 }}
                  pagination={{ pageSize: 10 }}
                />
              ),
            },
            {
              key: 'confirmed',
              label: 'Đã xác nhận',
              children: (
                <Table
                  dataSource={getFilteredOrders()}
                  columns={orderColumns}
                  rowKey="id"
                  bordered
                  pagination={{ pageSize: 10 }}
                />
              ),
            },
            {
              key: 'shipping',
              label: 'Đang giao',
              children: (
                <Table
                  dataSource={getFilteredOrders()}
                  columns={orderColumns}
                  rowKey="id"
                  bordered
                  scroll={{ x: 800 }}
                  pagination={{ pageSize: 10 }}
                />
              ),
            },
            {
              key: 'delivered',
              label: 'Đã giao hàng',
              children: (
                <Table
                  dataSource={getFilteredOrders()}
                  columns={orderColumns}
                  rowKey="id"
                  bordered
                  scroll={{ x: 800 }}
                  pagination={{ pageSize: 10 }}
                />
              ),
            },
            {
              key: 'cancelled',
              label: 'Đã hủy',
              children: (
                <Table
                  dataSource={getFilteredOrders()}
                  columns={orderColumns}
                  rowKey="id"
                  bordered
                  scroll={{ x: 800 }}
                  pagination={{ pageSize: 10 }}
                />
              ),
            },
            {
              key: 'returned',
              label: 'Đã trả hàng',
              children: (
                <Table
                  dataSource={getFilteredOrders()}
                  columns={orderColumns}
                  rowKey="id"
                  bordered
                  scroll={{ x: 800 }}
                  pagination={{ pageSize: 10 }}
                />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );

  if (loading) {
    return (
      <div className="w-full h-[calc(100vh-60px)] px-50 flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  const orderData = orders?.find((o) => o._id === selectedOrder?.id);
  const paymentStatus = {
    PENDING: 'Chờ xử lý',
    COMPLETED: 'Đã hoàn thành',
    CANCELLED: 'Đã hủy',
  };

  return (
    <div className="w-full max-lg:p-0 lg:mt-24 min-h-screen">
      <div className="flex flex-col lg:flex-row gap-2 lg:gap-24 my-0 mx-auto bg-[#f3f4f6]">
        {/* Khối bên trái */}
        <div className="bg-[#f3f4f6] w-full lg:w-[300px] flex-shrink-0">
          <Card
            className="p-4 lg:p-12! max-lg:rounded-none!"
            style={{ marginBottom: '8px' }}
          >
            <div className="flex items-center mb-16">
              <div className="w-48 h-48 bg-[#ff6b35] rounded-full flex items-center justify-center mr-12">
                <UserOutlined className="text-2xl! text-white!" />
              </div>
              <div>
                <div style={{ fontWeight: 'bold', fontSize: '16px' }}>
                  {userInfo.name}
                </div>
                <div style={{ color: '#666', fontSize: '14px' }}>
                  {userInfo.phone}
                </div>
              </div>
            </div>
            <div style={{ fontSize: '12px', color: '#666' }}>
              Quý khách có thể xem thông tin cá nhân và đơn hàng tại đây.
            </div>
          </Card>

          <Card className="max-lg:rounded-none!">
            <Menu
              mode="inline"
              selectedKeys={[selectedMenu]}
              onClick={handleMenuClick}
              style={{ border: 'none' }}
              items={menuItems}
            />
            <Button
              type="default"
              onClick={logout}
              icon={<LogoutOutlined />}
              className="w-full! h-40! mt-10! font-medium!"
            >
              Đăng xuất
            </Button>

            {/* Modal Chi tiết đơn hàng đã được cải thiện */}
            <Modal
              className="order-detail-modal"
              title={
                <div className="flex items-center gap-2">
                  <ShoppingOutlined className="text-primary" />
                  <span>Chi tiết đơn hàng #{selectedOrder?.id}</span>
                </div>
              }
              open={isOrderDetailModalOpen}
              onCancel={() => {
                setIsOrderDetailModalOpen(false);
                setSelectedOrder(null);
              }}
              footer={null}
              width={900}
              style={{ top: 20 }}
            >
              {selectedOrder && orderData && (
                <div className="order-detail-content">
                  {/* Trạng thái đơn hàng */}
                  <Card className=" mb-10!" size="small">
                    <div className="flex items-center justify-between mb-4">
                      <Typography.Title level={5} className="m-0">
                        Trạng thái đơn hàng
                      </Typography.Title>
                      <Tag
                        color={getStatusColor(selectedOrder.status)}
                        className="text-sm px-3 py-1"
                      >
                        {getStatusText(selectedOrder.status)}
                      </Tag>
                    </div>
                    <Steps
                      current={getStatusSteps(selectedOrder.status).current}
                      items={getStatusSteps(selectedOrder.status).steps}
                      size="small"
                    />
                    <OrderTrackingMap orderId={selectedOrder.id} />
                  </Card>

                  <Row gutter={10} className="mb-4">
                    <Col span={12}>
                      <Card title="Thông tin đơn hàng" size="small">
                        <div className="space-y-3">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Mã đơn hàng:</span>
                            <span className="font-medium">
                              #{selectedOrder.id}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Ngày đặt:</span>
                            <span className="font-medium">
                              {dayjs(orderData.createdAt).format(
                                'HH:mm:ss DD/MM/YYYY',
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">
                              Phương thức thanh toán:
                            </span>
                            <span className="font-medium capitalize">
                              {orderData.paymentMethod}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">
                              Trạng thái thanh toán:
                            </span>
                            <Tag
                              color={
                                orderData.paymentStatus === 'COMPLETED'
                                  ? 'green'
                                  : 'orange'
                              }
                            >
                              {paymentStatus[orderData.paymentStatus]}
                            </Tag>
                          </div>
                        </div>
                      </Card>
                    </Col>
                    <Col span={12}>
                      <Card title="Thông tin khách hàng" size="small">
                        <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            <UserOutlined className="text-gray-400" />
                            <span>{orderData.createdBy?.name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <PhoneOutlined className="text-gray-400" />
                            <span>{orderData?.recipient?.phone}</span>
                          </div>
                          <div className="flex items-start gap-2">
                            <EnvironmentOutlined className="text-gray-400 mt-1" />
                            <span className="flex-1">
                              {orderData.recipient.address}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <ShopOutlined className="text-gray-400" />
                            <span>{orderData.items?.[0]?.branch?.name}</span>
                          </div>
                        </div>
                      </Card>
                    </Col>
                  </Row>
                  {isReturned === true && (
                    <Card title="Lý do trả hàng" size="small" className="mb-6!">
                      <Form
                        layout="vertical"
                        form={form}
                        onFinish={handleReturnSubmit}
                        initialValues={{
                          returnReason: orderData?.returnReason || '',
                        }} // 👈 Thêm giá trị khởi tạo
                      >
                        <Form.Item
                          label="Nhập lý do trả hàng"
                          name="returnReason"
                          rules={[
                            {
                              required: true,
                              message: 'Vui lòng nhập lý do trả hàng!',
                            },
                          ]}
                        >
                          <Input.TextArea
                            placeholder="Ví dụ: Sản phẩm lỗi, giao sai màu..."
                            rows={3}
                          />
                        </Form.Item>

                        <div className="flex justify-end">
                          <Button type="primary" htmlType="submit">
                            Gửi yêu cầu trả hàng
                          </Button>
                        </div>
                      </Form>
                    </Card>
                  )}
                  <Card
                    title="Danh sách sản phẩm"
                    size="small"
                    className="mb-6!"
                  >
                    <Table
                      bordered
                      dataSource={selectedOrder?.items}
                      pagination={false}
                      rowKey="_id"
                      columns={listProductsColumn}
                      size="small"
                    />

                    <Divider />

                    <div className="flex justify-end">
                      <div className="text-right">
                        <div className="text-lg font-semibold text-primary">
                          Tổng cộng: {formatCurrency(selectedOrder.total)}đ
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* Các nút hành động */}
                  <div className="flex justify-end gap-3">
                    {orderData?.status === 'PENDING' &&
                      orderData?.status !== 'CANCELLED' && (
                        <Button
                          type="primary"
                          className="h-40!"
                          danger
                          onClick={handleCancel}
                        >
                          Hủy đơn hàng
                        </Button>
                      )}

                    {orderData?.status === 'DELIVERED' && (
                      <Button
                        type="primary"
                        className="h-40!"
                        onClick={() => setIsReturned(true)}
                        disabled={
                          orderData?.isReturned ||
                          orderData?.returnStatus === 'requested'
                        }
                      >
                        {orderData?.isReturned ||
                        orderData?.returnStatus === 'requested'
                          ? 'Đã gửi yêu cầu trả hàng'
                          : 'Yêu cầu trả hàng'}
                      </Button>
                    )}

                    {orderData?.paymentMethod === 'vnpay' &&
                      orderData?.status !== 'DELIVERED' &&
                      orderData?.paymentStatus !== 'COMPLETED' && (
                        <Button
                          type="primary"
                          className="h-40!"
                          onClick={() => {
                            const paymentInformation = {
                              order: orderData?._id,
                              amount: orderData?.totalPrice,
                              description: `Thanh toán đơn hàng ${orderData?._id}`,
                            };
                            handlePayment(paymentInformation);
                          }}
                        >
                          {orderData?.paymentStatus === 'CANCELLED'
                            ? 'Thanh toán lại'
                            : 'Thanh toán ngay'}
                        </Button>
                      )}
                  </div>
                </div>
              )}
            </Modal>
          </Card>
        </div>

        <div className="flex-1 w-full overflow-hidden">
          {selectedMenu === 'personal' && renderPersonalInfo()}
          {selectedMenu === 'orders' && renderOrderList()}
        </div>
      </div>
    </div>
  );
};

export default AccountInfoPage;
