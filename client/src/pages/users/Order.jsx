import React, { useState, useEffect } from 'react';
import {
  Tag,
  Card,
  Flex,
  Spin,
  Image,
  Input,
  Radio,
  Select,
  Typography,
  Divider,
  Button,
  Switch,
} from 'antd';

import '@styles/order.css';
import { formatCurrency } from '@helpers';
import { useAppContext } from '@contexts';
import { useNavigate, useLocation } from 'react-router-dom';
import UserService from '@services/users';
import CartServices from '@services/carts';
import Products from '@/services/products';
import BranchService from '@services/branches';
import Address from '@/services/address';
import MapPickerModal from '@/components/app/MapPickerModal';
import { BannerSlot } from '@/components/app';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

function Order() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { message, user } = useAppContext();
  const buyNowItems = location.state?.buyNowItems;
  const isBuyNow = !!buyNowItems;

  const { data: provinces = [], isPending: isProvincesPending } = useQuery({
    queryKey: queryKeys.provinces,
    queryFn: async () => (await Address.getAllProvinces()) || [],
    staleTime: STALE_TIME.PROVINCES,
  });

  const { data: branches = [], isPending: isBranchesPending } = useQuery({
    queryKey: queryKeys.branches,
    queryFn: async () => {
      const response = await BranchService.getAll();
      return response.status === 200 ? response.data.data : [];
    },
    staleTime: STALE_TIME.BRANCHES,
  });

  const { data: userInfo = null, isPending: isUserPending } = useQuery({
    queryKey: queryKeys.userProfile(user?._id),
    queryFn: async () => {
      const response = await UserService.get(user._id);
      return response.status === 200 ? response.data.data : null;
    },
    enabled: Boolean(user?._id),
    staleTime: STALE_TIME.USER_DATA,
  });

  const { data: cartData = null, isPending: isCartPending } = useQuery({
    queryKey: queryKeys.cart(user?._id),
    queryFn: async () => {
      const response = await CartServices.get();
      return response.status === 200 ? response.data.data : null;
    },
    enabled: !isBuyNow,
    staleTime: STALE_TIME.CART,
  });

  const cartItems = isBuyNow ? buyNowItems : cartData?.items || [];
  const loading =
    isProvincesPending ||
    isBranchesPending ||
    (Boolean(user?._id) && isUserPending) ||
    (!isBuyNow && isCartPending);

  const initialDefaultAddr = userInfo?.addresses?.find(
    (addr) => addr.default === true,
  );

  const [fullName, setFullName] = useState(user?.name || '');
  const [canChooseAddress, setCanChooseAddress] = useState(false);
  const [phone, setPhone] = useState(
    () => userInfo?.phone || user?.phone || '',
  );
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [selectedCommune, setSelectedCommune] = useState(null);
  const [order, setOrder] = useState(null);
  const [userTypeAddress, setUserTypeAddress] = useState({
    specificAddress: '',
    addressDetail: '',
  });

  const { data: communes = [] } = useQuery({
    queryKey: queryKeys.communes(selectedProvince?.code),
    queryFn: async () =>
      (await Address.getCommunes(selectedProvince.code)) || [],
    enabled: Boolean(selectedProvince?.code),
    staleTime: STALE_TIME.PROVINCES,
  });

  // [THÊM] State để lưu ID chi nhánh đã chọn
  const [selectedBranch, setSelectedBranch] = useState(null);

  const [selectedAddress, setSelectedAddress] = useState(() =>
    initialDefaultAddr
      ? `${initialDefaultAddr.addressDetail}, ${initialDefaultAddr.specificAddress}`
      : null,
  ); // State này giờ chỉ dùng để lưu địa chỉ (giao hàng) hoặc (chuỗi text chi nhánh)
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [shippingMethod, setShippingMethod] = useState('Giao hàng tận nơi');
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [isMapModalOpen, setMapModalOpen] = useState(false);

  const total = cartItems.reduce((acc, item) => {
    return acc + item.price * item.quantity;
  }, 0);

  useEffect(() => {
    document.title = 'Đặt hàng';
  }, []);

  useEffect(() => {
    if (!userInfo) return;
    setPhone((prev) => prev || userInfo.phone || '');
    const defaultAddress = userInfo.addresses?.find(
      (addr) => addr.default === true,
    );
    if (defaultAddress) {
      const fullAddress = `${defaultAddress.addressDetail}, ${defaultAddress.specificAddress}`;
      setSelectedAddress((prev) => prev || fullAddress);
    }
  }, [userInfo]);

  useEffect(() => {
    setSelectedCommune(null);
  }, [selectedProvince]);

  const handleLocationSelect = ({ coordinates, address }) => {
    setSelectedCoords(coordinates);
    setUserTypeAddress({
      specificAddress: address,
      addressDetail: '',
    });
    setCanChooseAddress(true);
    setShippingMethod('Giao hàng tận nơi');
    setMapModalOpen(false); // Đóng modal
  };

  // --- Logic Xây Dựng Object `Order` ---
  useEffect(() => {
    if (cartItems.length === 0) return;

    let finalAddress = '';
    if (shippingMethod === 'Giao hàng tận nơi') {
      if (canChooseAddress) {
        if (
          userTypeAddress.specificAddress?.trim() &&
          selectedProvince &&
          selectedCommune
        ) {
          finalAddress = `${userTypeAddress.specificAddress.trim()}, ${userTypeAddress.addressDetail}`;
        } else {
          finalAddress = '';
        }
      } else {
        finalAddress = selectedAddress || '';
      }
    } else {
      // Nhận tại cửa hàng
      finalAddress = selectedAddress || ''; // (selectedAddress lúc này là địa chỉ chi nhánh)
    }

    // [SỬA] Bỏ 'branch' ra khỏi items, vì nó sẽ nằm ở cấp cao nhất của order
    const items = cartItems.map((item) => ({
      product: item.product._id,
      variant: item.variant._id,
      quantity: item.quantity,
      price: item.price,
      branch: item.branch,
      warranty: item.warranty?._id,
      warrantyPrice: item.warrantyPrice,
    }));

    setOrder({
      user: user?._id,
      totalPrice: total,
      status: 'pending',
      recipient: {
        name: fullName,
        phone: phone || userInfo?.phone,
        address: finalAddress, // Đây là địa chỉ giao hàng, hoặc chuỗi text của chi nhánh
      },
      buyer: {
        name: userInfo?.name || fullName,
        phone: userInfo?.phone || phone,
      },
      items: items,
      paymentMethod: paymentMethod,
      source: isBuyNow ? 'buy_now' : 'from_cart',
      paymentStatus: 'PENDING',
      recipientLocation: selectedCoords,
    });
  }, [
    cartItems,
    fullName,
    phone,
    userInfo,
    shippingMethod,
    canChooseAddress,
    userTypeAddress,
    selectedAddress,
    selectedCoords,
    paymentMethod,
    total,
    user,
    selectedBranch, // [THÊM] Thêm dependency
  ]);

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
      message.error('Tạo thanh toán thất bại');
    }
  };

  const handleOrder = async () => {
    if (!canOrder) {
      message.warning('Vui lòng điền đầy đủ thông tin giao hàng.');
      return;
    }

    let paymentInformation;
    try {
      message.loading('Đang xử lý');
      const productService = new Products();

      console.log('Gửi Order lên server:', order); // KIỂM TRA DỮ LIỆU GỬI ĐI

      const response = await productService.order(order);

      if (response.status === 201) {
        queryClient.invalidateQueries({ queryKey: ['cart'] });
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        queryClient.invalidateQueries({ queryKey: ['stock'] });

        paymentInformation = {
          order: response.data.data._id,
          amount: response.data.data.totalPrice,
          description: `Thanh toán đơn hàng ${response.data.data._id}`,
        };

        message.destroy();
        if (paymentMethod === 'cash') {
          message.success('Đặt hàng thành công');
          navigate('/');
          return;
        } else {
          await handlePayment(paymentInformation);
          return;
        }
      }
      throw new Error('Đặt hàng thất bại');
    } catch (error) {
      message.destroy();
      message.error(error.response?.data?.message || 'Đặt hàng thất bại');
      console.error('Đặt hàng thất bại', error);
    }
  };

  const canOrder =
    order?.recipient?.name &&
    order?.recipient?.phone &&
    order?.recipient?.address;

  if (loading) {
    return (
      <div className="w-full h-[calc(100vh-60px)] px-50 flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="w-full py-20">
      <BannerSlot
        position="CHECKOUT_PAGE"
        variant="compact"
        className="mb-[14px] px-[12px] lg:px-0 print:hidden"
      />
      <Flex gap={12} className="w-full! flex-col! lg:flex-row!">
      <Flex vertical gap={12} className="print:hidden! w-full! lg:w-[60%]!">
        {/* Card 1: Sản phẩm */}
        <Card className="w-full! rounded-none! lg:rounded-md! border-none!">
          <Typography.Title level={5} className="m-0! mb-8!">
            {`Sản phẩm trong đơn (${cartItems.length})`}
          </Typography.Title>
          {cartItems.map((item, index) => {
            const color = item.variant.color?.find(
              (c) => c.colorName === item.color,
            );
            const imageUrl =
              color?.images?.[0] ||
              item.product?.images?.[0] ||
              'placeholder.png';

            return (
              <Card key={index} className="rounded-xl! border-none!">
                <div className="flex gap-12 items-start">
                  <div className="shrink-0">
                    <Image
                      width={70}
                      height={70}
                      preview={false}
                      src={imageUrl}
                      className=" ! flex! items-center! justify-center!"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col! md:flex-row! gap-4 md:gap-12 md:items-center!">
                    <div className="flex-1 min-w-0">
                      <Typography.Text className="font-bold text-[14px] leading-snug break-words line-clamp-2">
                        {item.variant.name}
                      </Typography.Text>
                      <Flex align="start" className="mt-4" gap={4} vertical>
                        <Typography.Text
                          type="secondary"
                          className="text-[12px]"
                        >
                          Số lượng: {item?.quantity}
                        </Typography.Text>
                        <Typography.Text
                          type="secondary"
                          className="text-[12px]"
                        >
                          {`Màu sắc: ${item.color}`}
                        </Typography.Text>
                        {item.variant.memory && (
                          <Typography.Text
                            type="secondary"
                            className="text-[12px]"
                          >
                            {`Biến thể: ${item.variant.memory.ram}, ${item.variant.memory.storage}`}
                          </Typography.Text>
                        )}
                        {item.warranty && (
                          <Typography.Text
                            type="secondary"
                            className="text-orange-500! text-[12px]"
                          >
                            {`Bảo hành: ${item.warranty.name} (+${formatCurrency(
                              item.warrantyPrice || 0,
                            )}đ)`}
                          </Typography.Text>
                        )}
                      </Flex>
                    </div>
                    <div className="text-left md:text-right shrink-0 mt-4 md:mt-0">
                      <div className="text-red-600 font-semibold text-[15px]">
                        {`${formatCurrency(item.price * item?.quantity)}đ`}
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </Card>

        {/* Card 2: Thông tin người nhận */}
        <Card className="w-full! rounded-none! lg:rounded-md! border-none!">
          <Typography.Title level={5} className="m-0! mb-8!">
            Thông tin người nhận hàng
          </Typography.Title>
          <Flex
            gap={4}
            vertical
            align="start"
            justify="center"
            className="w-full!"
          >
            <Typography.Text strong>Họ và tên</Typography.Text>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full! flex-1 py-8!"
            />
          </Flex>
          <Flex
            gap={4}
            vertical
            align="start"
            justify="center"
            className="w-full!"
          >
            <Typography.Text strong className="mt-8!">
              Số điện thoại
            </Typography.Text>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full! flex-1 py-8!"
            />
          </Flex>
          <Flex vertical>
            <Flex
              align="center"
              justify="space-between"
              gap={8}
              className="w-full! mt-20!"
            >
              <Typography.Text strong>Địa chỉ</Typography.Text>
              <Button
                type="link"
                onClick={() => {
                  setShippingMethod('Giao hàng tận nơi');
                  setMapModalOpen(true);
                }}
              >
                Chọn trên bản đồ
              </Button>
              <Switch
                checked={canChooseAddress}
                onChange={(checked) => {
                  setCanChooseAddress(checked);
                  if (checked) {
                    setShippingMethod('Giao hàng tận nơi');
                  }
                }}
                size="default"
              />
            </Flex>
            <Flex gap={4} vertical justify="center" className="w-full! mt-4!">
              <Flex gap={8} className="flex-col! md:flex-row!">
                <Flex vertical className="w-full! md:flex-1!">
                  <Typography.Text strong className="mb-4">
                    Tỉnh/Thành phố
                  </Typography.Text>
                  <Select
                    disabled={!canChooseAddress}
                    className="w-full!"
                    value={selectedProvince?.code}
                    placeholder="Chọn Tỉnh/Thành phố"
                    options={provinces.map((province) => ({
                      label: province.name,
                      value: province.code,
                    }))}
                    onChange={(value) => {
                      const province = provinces.find((p) => p.code === value);
                      setSelectedProvince(province);
                      setUserTypeAddress({
                        ...userTypeAddress,
                        addressDetail: province.name,
                      });
                    }}
                  />
                </Flex>
                <Flex vertical className="w-full! md:flex-1!">
                  <Typography.Text strong className="mb-4">
                    Xã/Phường
                  </Typography.Text>
                  <Select
                    disabled={!canChooseAddress || !selectedProvince}
                    className="w-full!"
                    value={selectedCommune?.code}
                    placeholder="Chọn Xã/Phường"
                    options={communes.map((commune) => ({
                      label: commune.name,
                      value: commune.code,
                    }))}
                    onChange={(value) => {
                      const commune = communes.find((c) => c.code === value);
                      setSelectedCommune(commune);
                      setUserTypeAddress({
                        ...userTypeAddress,
                        addressDetail: `${commune.name}, ${selectedProvince.name}`,
                      });
                    }}
                  />
                </Flex>
              </Flex>
              <Flex vertical className="mt-8! w-full!">
                <Typography.Text strong className="mb-4">
                  Địa chỉ chi tiết (Số nhà, tên đường)
                </Typography.Text>
                <Input.TextArea
                  disabled={!canChooseAddress}
                  placeholder="Nhập địa chỉ chi tiết"
                  value={userTypeAddress.specificAddress}
                  onChange={(event) => {
                    setUserTypeAddress({
                      ...userTypeAddress,
                      specificAddress: event.target.value,
                    });
                  }}
                  className="min-h-70!"
                ></Input.TextArea>
              </Flex>
            </Flex>
          </Flex>
        </Card>

        {/* Card 3: Hình thức nhận hàng & Thanh toán */}
        <Card className="w-full! rounded-none! lg:rounded-md! border-none!">
          <Typography.Title level={5} className="m-0! mb-8!">
            Thông tin nhận hàng
          </Typography.Title>
          <Flex
            gap={4}
            vertical
            align="start"
            justify="center"
            className="w-full!"
          >
            <Typography.Text strong>Hình thức nhận hàng</Typography.Text>
            {/* [SỬA] Logic onChange của Radio Group */}
            <Radio.Group
              name="radiogroup"
              onChange={(event) => {
                const method = event.target.value;
                setShippingMethod(method);
                if (method === 'Nhận tại cửa hàng') {
                  setCanChooseAddress(false);
                  setSelectedCoords(null); // Xóa tọa độ nếu có
                  // Tự động chọn chi nhánh đầu tiên
                  if (branches.length > 0) {
                    const firstBranch = branches[0];
                    setSelectedBranch(firstBranch._id); // [SỬA] Lưu ID
                    setSelectedAddress(
                      `${firstBranch.name} - ${firstBranch.address}`, // [SỬA] Lưu chuỗi text
                    );
                  }
                } else {
                  // Giao hàng tận nơi
                  setSelectedBranch(null); // [SỬA] Xóa ID chi nhánh
                  // Tự động chọn địa chỉ mặc định
                  const defaultAddress = userInfo?.addresses?.find(
                    (a) => a.default,
                  );
                  if (defaultAddress) {
                    setSelectedAddress(
                      `${defaultAddress.addressDetail}, ${defaultAddress.specificAddress}`,
                    );
                  } else {
                    setSelectedAddress(null);
                  }
                }
              }}
              value={shippingMethod}
              options={[
                { value: 'Giao hàng tận nơi', label: 'Giao hàng tận nơi' },
                { value: 'Nhận tại cửa hàng', label: 'Nhận tại cửa hàng' },
              ]}
            />
          </Flex>

          {/* Select Địa chỉ có sẵn (Không đổi) */}
          {shippingMethod === 'Giao hàng tận nơi' && (
            <Flex
              gap={4}
              vertical
              align="start"
              justify="center"
              className="w-full! mt-8!"
            >
              <Typography.Text strong>Địa chỉ</Typography.Text>
              <Select
                disabled={canChooseAddress}
                showSearch
                className="w-full! flex-1!"
                placeholder="Chọn địa chỉ đã lưu"
                value={selectedAddress}
                onChange={(value) => setSelectedAddress(value)}
                optionFilterProp="label"
                options={userInfo?.addresses?.map((address) => {
                  const fullAddress = `${address?.addressDetail}, ${address?.specificAddress}`;
                  return {
                    value: fullAddress,
                    label: fullAddress,
                  };
                })}
              />
            </Flex>
          )}

          {/* [SỬA] Select Nhận tại cửa hàng (lưu ID) */}
          {shippingMethod === 'Nhận tại cửa hàng' && (
            <Flex
              gap={4}
              vertical
              align="start"
              justify="center"
              className="w-full! mt-8!"
            >
              <Typography.Text strong>Chọn cửa hàng</Typography.Text>
              <Select
                showSearch
                className="w-full! flex-1!"
                placeholder="Chọn cửa hàng"
                optionFilterProp="label"
                value={selectedBranch} // [SỬA] Value là ID
                onChange={(value) => {
                  // value bây giờ là ID
                  const branch = branches.find((b) => b._id === value);
                  if (branch) {
                    setSelectedBranch(branch._id); // Lưu ID
                    setSelectedAddress(`${branch.name} - ${branch.address}`); // Lưu chuỗi text
                  }
                }}
                // [SỬA] Gán value là branch._id
                options={branches.map((branch) => {
                  return {
                    value: branch._id,
                    label: `${branch.name} - ${branch.address}`,
                  };
                })}
              />
            </Flex>
          )}

          {/* Phương thức thanh toán (Không đổi) */}
          <Flex
            gap={4}
            vertical
            align="start"
            justify="center"
            className="w-full!"
          >
            <Typography.Text strong className="mt-8!">
              Phương thức thanh toán
            </Typography.Text>
            <Radio.Group
              name="radiogroup"
              onChange={(event) => setPaymentMethod(event.target.value)}
              value={paymentMethod}
              options={[
                { value: 'cash', label: 'Thanh toán khi nhận hàng' },
                { value: 'vnpay', label: 'Thanh toán qua VNPay' },
              ]}
            />
          </Flex>
        </Card>
      </Flex>

      {/* Cột phải: Thông tin đơn hàng (Không đổi) */}
      <Flex vertical className="w-full! lg:flex-1! items-start">
        <Card className="print:p-0! w-full! border-none! rounded-none! lg:rounded-md!">
          <Typography.Title level={5} className="m-0! mb-16!">
            Thông tin đơn hàng
          </Typography.Title>
          <div className="flex flex-col gap-10">
            <Flex justify="space-between">
              <Typography.Text className="text-sm!">Họ và tên</Typography.Text>
              <Typography.Text className="text-sm!">
                {fullName || user.name}
              </Typography.Text>
            </Flex>
            <Divider className="my-0!" />
            <Flex justify="space-between">
              <Typography.Text className="text-sm!">
                Số điện thoại
              </Typography.Text>
              <Typography.Text className="text-sm!">
                {phone || userInfo?.phone || 'Chưa có'}
              </Typography.Text>
            </Flex>
            <Divider className="my-0!" />
            <Flex justify="space-between">
              <Typography.Text className="text-sm!">
                Hình thức nhận hàng
              </Typography.Text>
              <Typography.Text className="text-sm!">
                <Tag color="magenta">{shippingMethod}</Tag>
              </Typography.Text>
            </Flex>
            <Divider className="my-0!" />
            <Flex justify="space-between">
              <Typography.Text className="text-sm! w-[20%]!">
                Địa chỉ
              </Typography.Text>
              <Typography.Text className="text-sm! text-right! flex-1!">
                {order?.recipient?.address ||
                  (shippingMethod === 'Nhận tại cửa hàng'
                    ? 'Chưa chọn cửa hàng'
                    : 'Chưa nhập đầy đủ địa chỉ')}
              </Typography.Text>
            </Flex>
            <Divider className="my-0!" />
            <Flex justify="space-between">
              <Typography.Text className="text-sm!">
                Phương thức thanh toán
              </Typography.Text>
              <Typography.Text className="text-sm!">
                <Tag color="volcano">{paymentMethod}</Tag>
              </Typography.Text>
            </Flex>
            <Divider className="my-0!" />
            <Flex justify="space-between">
              <Typography.Text className="text-sm!">
                Giá tạm tính
              </Typography.Text>
              <Typography.Text className="text-sm! text-primary! font-medium!">{`${formatCurrency(
                total,
              )}đ`}</Typography.Text>
            </Flex>
            <Divider className="my-0!" />
            <Flex justify="space-between">
              <Typography.Text className="text-sm!">
                Phí vận chuyển
              </Typography.Text>
              <Typography.Text className="text-sm!">
                <Tag color="green">Miễn phí</Tag>
              </Typography.Text>
            </Flex>
            <Divider className="my-0!" />
            <Flex className="w-full!" justify="end" align="center" gap={8}>
              <Button
                disabled={!canOrder}
                onClick={handleOrder}
                type="primary"
                className="print:hidden! h-40! rounded-full! font-medium!"
              >
                Đặt hàng
              </Button>
            </Flex>
          </div>
        </Card>
      </Flex>

      {isMapModalOpen && (
        <MapPickerModal
          open={isMapModalOpen}
          onClose={() => setMapModalOpen(false)}
          onLocationSelect={handleLocationSelect}
        />
      )}
      </Flex>
    </div>
  );
}

export default Order;
