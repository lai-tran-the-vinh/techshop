import React, { useState, useEffect, useRef } from 'react';
import { Form, Input, Select, Row, Col, Steps, InputNumber } from 'antd';
import {
  HiOutlineArrowLeft,
  HiOutlineChevronDown,
  HiOutlineEye,
  HiOutlineEyeSlash,
} from 'react-icons/hi2';
import { FcGoogle } from 'react-icons/fc';
import Users from '@services/users';
import Address from '@services/address';
import { useAppContext } from '@contexts';
import { BrandLogo } from '@/components/app';
import { Link, useNavigate } from 'react-router-dom';
import '@styles/auth.css';

const { Option } = Select;

function Signup() {
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const [user, setUser] = useState({});
  const [otp, setOtp] = useState('');
  const addressWrapperRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [provinces, setProvinces] = useState([]);
  const [communes, setCommunes] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [addressValue, setAddressValue] = useState('');
  const [selectedProvince, setSelectedProvince] = useState({});
  const [selectedCommune, setSelectedCommune] = useState({});
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState('Tỉnh/Thành phố');

  const places = ['Tỉnh/Thành phố', 'Quận/Huyện'];
  const { message } = useAppContext();

  useEffect(() => {
    document.title = 'TechShop | Đăng ký';
    fetchProvinces();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        addressWrapperRef.current &&
        !addressWrapperRef.current.contains(event.target)
      ) {
        setShowAddressDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchProvinces = async () => {
    try {
      const provincesData = await Address.getAllProvinces();
      setProvinces(provincesData);
    } catch (error) {
      message.error('Không thể tải danh sách tỉnh/thành phố');
    }
  };

  const fetchCommunes = async (provinceCode) => {
    try {
      const communesData = await Address.getCommunes(provinceCode);
      setCommunes(communesData);
    } catch (error) {
      message.error('Không thể tải danh sách quận/huyện');
    }
  };

  const handleSignup = async (formUser) => {
    setLoading(true);
    message.loading('Đang gửi mã OTP đến email của bạn');
    try {
      const userData = {
        age: formUser.age,
        name: formUser.name,
        phone: formUser.phone,
        email: formUser.email,
        gender: formUser.gender,
        password: formUser.password,
        address: addressValue
          ? [
              {
                addressDetail: addressValue,
                default: true,
              },
            ]
          : [],
      };
      const userServices = new Users();
      const response = await userServices.signup(userData);
      if (response.status === 201) {
        message.destroy();
        setCurrentStep(1);
      }
    } catch (error) {
      message.error('Đăng ký thất bại. Vui lòng thử lại!');
      console.error('Lỗi:', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = () => {
    message.info('Tính năng đăng ký với Google đang được phát triển');
  };

  const handleProvinceSelect = async (province) => {
    setAddressValue(province.name);
    setSelectedProvince(province);
    setSelectedPlace('Quận/Huyện');
    setSelectedCommune({});
    await fetchCommunes(province.code);
  };

  const handleCommuneSelect = (commune) => {
    const newAddress = `${commune.name}, ${selectedProvince.name}`;
    setAddressValue(newAddress);
    setSelectedCommune(commune);
    setShowAddressDropdown(false);
  };

  const handleResendOtp = async () => {
    try {
      message.loading('Đang gửi lại mã OTP.');
      const userServices = new Users();
      const response = await userServices.resendOtp(user.email);
      if (response.status === 201) {
        message.destroy();
        message.success('Mã OTP đã được gửi lại thành công!');
      }
    } catch (error) {
      message.error('Gửi lại mã OTP thất bại. Vui lòng thử lại!');
      console.error('Lỗi gửi lại mã OTP:', error);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) return;
    setVerifying(true);
    try {
      message.loading('Đang xác nhận mã OTP.');
      const userServices = new Users();
      const response = await userServices.verifyOtp({
        email: user.email,
        otp: otp,
      });
      if (response.status === 201) {
        message.destroy();
        message.success('Đăng ký thành công!');
        navigate('/login');
      }
    } catch (error) {
      message.error('Xác nhận OTP thất bại. Vui lòng thử lại!');
      console.error('Lỗi xác nhận OTP:', error.message);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-white font-inter">
      {/* Left side - Marketing/Branding */}
      <div className="hidden lg:flex lg:w-[45%] bg-white border-r border-gray-200 flex-col justify-center items-start text-gray-800 p-48 xl:p-96 relative overflow-hidden">
        <div
          className="absolute top-32 left-32 cursor-pointer flex items-center gap-8 transition-transform hover:-translate-x-4 text-gray-600 hover:text-gray-900 z-20"
          onClick={() => navigate('/')}
        >
          <HiOutlineArrowLeft size={20} />{' '}
          <span className="text-lg font-medium">Trở về</span>
        </div>
        <div className="z-10 w-full max-w-3xl mx-auto flex flex-row items-center justify-between gap-32">
          <h1 className="text-[40px] xl:text-[60px] font-black text-black leading-[1.05] tracking-tighter [-webkit-text-stroke:1px_black] shrink-0">
            Trải
            <br />
            nghiệm
            <br />
            mua sắm
            <br />
            <span className="text-[#e53935] [-webkit-text-stroke:1px_#e53935]">
              tuyệt
            </span>
            <br />
            <span className="text-[#e53935] [-webkit-text-stroke:1px_#e53935]">
              vời.
            </span>
          </h1>
          <div className="flex-1 flex justify-center">
            <img
              src="/sign-up.svg"
              alt="Illustration"
              className="w-full max-w-[350px] object-contain"
            />
          </div>
        </div>
        <div className="absolute -bottom-[128px] -right-[128px] w-[384px] h-[384px] bg-[#e53935] opacity-5 rounded-full blur-3xl"></div>
        <div className="absolute top-[128px] -left-[128px] w-[288px] h-[288px] bg-[#e53935] opacity-5 rounded-full blur-3xl"></div>
      </div>

      {/* Right side - Refined Signup Form */}
      <div className="auth-pane-canvas flex-1 flex flex-col relative min-h-[100dvh] lg:max-h-screen lg:overflow-y-auto">
        {/* Slim Mobile & Tablet Header */}
        <header className="lg:hidden auth-mobile-bar">
          <button
            type="button"
            className="auth-mobile-back"
            onClick={() => navigate('/')}
            aria-label="Quay về trang chủ"
          >
            <HiOutlineArrowLeft size={19} />
          </button>
          <Link
            to="/"
            className="inline-flex items-center leading-none"
            aria-label="TechShop - Trang chủ"
          >
            <BrandLogo
              variant="light"
              className="h-[30px] sm:h-[32px] w-auto"
            />
          </Link>
          <span className="w-[34px]" aria-hidden="true" />
        </header>

        {/* Form Container */}
        <div className="flex-1 flex flex-col px-[14px] sm:px-[32px] lg:px-[48px] py-[20px] sm:py-[32px]">
          <div className="auth-card-shell mx-auto my-auto max-w-[460px] sm:max-w-[540px] lg:max-w-[520px]">
            <Steps
              size="small"
              responsive={false}
              className="auth-steps"
              current={currentStep}
              items={[{ title: 'Thông tin' }, { title: 'Xác thực OTP' }]}
            />

            {currentStep === 0 ? (
              <>
                <div className="auth-header">
                  <h2 className="auth-title">Tạo tài khoản</h2>
                  <p className="auth-subtitle">
                    Đăng ký thành viên mới tại{' '}
                    <span className="auth-subtitle-brand">TechShop</span>
                  </p>
                </div>

                <Form
                  form={form}
                  layout="vertical"
                  requiredMark={false}
                  className="auth-form"
                  onFinish={handleSignup}
                  onValuesChange={(_, values) => {
                    setUser(values);
                  }}
                  autoComplete="off"
                >
                  <Row gutter={14}>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        label={
                          <span className="text-[13.5px] font-medium text-[#374151]">
                            Họ và tên
                          </span>
                        }
                        name="name"
                        rules={[
                          {
                            required: true,
                            message: 'Vui lòng nhập họ và tên.',
                          },
                          {
                            min: 2,
                            message: 'Họ và tên phải có ít nhất 2 ký tự.',
                          },
                        ]}
                      >
                        <Input
                          placeholder="Nguyễn Văn A"
                          className="auth-input"
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        label={
                          <span className="text-[13.5px] font-medium text-[#374151]">
                            Email
                          </span>
                        }
                        name="email"
                        rules={[
                          {
                            required: true,
                            message: 'Vui lòng nhập email.',
                          },
                          {
                            type: 'email',
                            message: 'Email không đúng định dạng.',
                          },
                        ]}
                      >
                        <Input
                          placeholder="name@example.com"
                          className="auth-input"
                        />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Form.Item
                    label={
                      <span className="text-[13.5px] font-medium text-[#374151]">
                        Mật khẩu
                      </span>
                    }
                    name="password"
                    rules={[
                      {
                        required: true,
                        message: 'Vui lòng nhập mật khẩu.',
                      },
                      {
                        min: 6,
                        message: 'Mật khẩu phải có ít nhất 6 ký tự.',
                      },
                    ]}
                  >
                    <Input.Password
                      placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)"
                      iconRender={(visible) =>
                        visible ? (
                          <HiOutlineEye
                            size={17}
                            className="text-[#4b5563] cursor-pointer"
                          />
                        ) : (
                          <HiOutlineEyeSlash
                            size={17}
                            className="text-[#6b7280] cursor-pointer"
                          />
                        )
                      }
                      className="auth-input"
                    />
                  </Form.Item>

                  <Row gutter={14}>
                    <Col xs={24} sm={10}>
                      <Form.Item
                        label={
                          <span className="text-[13.5px] font-medium text-[#374151]">
                            Số điện thoại
                          </span>
                        }
                        name="phone"
                        rules={[
                          {
                            pattern: /^[0-9]{10,11}$/,
                            message: 'Số điện thoại không hợp lệ.',
                          },
                        ]}
                      >
                        <Input
                          placeholder="0901234567"
                          className="auth-input"
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={12} sm={7}>
                      <Form.Item
                        label={
                          <span className="text-[13.5px] font-medium text-[#374151]">
                            Giới tính
                          </span>
                        }
                        name="gender"
                      >
                        <Select
                          placeholder="Chọn"
                          className="auth-select"
                          suffixIcon={
                            <HiOutlineChevronDown
                              size={15}
                              className="text-[#6b7280]"
                            />
                          }
                        >
                          <Option value="male">Nam</Option>
                          <Option value="female">Nữ</Option>
                          <Option value="other">Khác</Option>
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col xs={12} sm={7}>
                      <Form.Item
                        label={
                          <span className="text-[13.5px] font-medium text-[#374151]">
                            Tuổi
                          </span>
                        }
                        name="age"
                        rules={[
                          {
                            type: 'number',
                            min: 13,
                            max: 100,
                            message: 'Từ 13 đến 100 tuổi.',
                          },
                        ]}
                      >
                        <InputNumber
                          placeholder="20"
                          className="auth-input-number"
                        />
                      </Form.Item>
                    </Col>

                    <Col span={24}>
                      <Form.Item
                        className="mb-[22px]!"
                        label={
                          <span className="text-[13.5px] font-medium text-[#374151]">
                            Địa chỉ (mặc định)
                          </span>
                        }
                      >
                        <div ref={addressWrapperRef} className="relative">
                          <Input
                            readOnly
                            value={addressValue}
                            placeholder="Chọn tỉnh/thành phố, quận/huyện"
                            onClick={() =>
                              setShowAddressDropdown((prev) => !prev)
                            }
                            suffix={
                              <HiOutlineChevronDown
                                size={15}
                                className={`text-[#6b7280] transition-transform duration-150 ${
                                  showAddressDropdown ? 'rotate-180' : ''
                                }`}
                              />
                            }
                            className="auth-input cursor-pointer!"
                          />

                          {showAddressDropdown && (
                            <div className="auth-address-dropdown">
                              <div className="flex border-b border-[#f0f0f0]">
                                {places.map((place, index) => (
                                  <button
                                    key={index}
                                    type="button"
                                    onClick={() => setSelectedPlace(place)}
                                    className={`auth-address-tab ${
                                      selectedPlace === place ? 'is-active' : ''
                                    }`}
                                  >
                                    {place}
                                  </button>
                                ))}
                              </div>

                              <div className="overflow-y-auto max-h-[200px] p-[6px] flex flex-col gap-[2px]">
                                {selectedPlace === 'Tỉnh/Thành phố' &&
                                  provinces.map((province, index) => (
                                    <button
                                      key={index}
                                      type="button"
                                      onClick={() =>
                                        handleProvinceSelect(province)
                                      }
                                      className={`auth-address-option ${
                                        selectedProvince.name === province.name
                                          ? 'is-selected'
                                          : ''
                                      }`}
                                    >
                                      {province.name}
                                    </button>
                                  ))}

                                {selectedPlace === 'Quận/Huyện' &&
                                  (communes.length > 0 ? (
                                    communes.map((commune, index) => (
                                      <button
                                        key={index}
                                        type="button"
                                        onClick={() =>
                                          handleCommuneSelect(commune)
                                        }
                                        className={`auth-address-option ${
                                          selectedCommune.name === commune.name
                                            ? 'is-selected'
                                            : ''
                                        }`}
                                      >
                                        {commune.name}
                                      </button>
                                    ))
                                  ) : (
                                    <div className="py-[16px] text-center text-[13px] text-[#9ca3af]">
                                      Vui lòng chọn Tỉnh/Thành phố trước
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </Form.Item>
                    </Col>
                  </Row>

                  <Form.Item className="mb-0!">
                    <button
                      type="submit"
                      disabled={loading}
                      className="auth-submit-btn"
                    >
                      {loading ? 'Đang gửi mã OTP...' : 'Đăng ký'}
                    </button>
                  </Form.Item>

                  <div className="flex items-center gap-[12px] my-[16px]">
                    <span className="flex-1 h-[1px] bg-[#eef0f3]" />
                    <span className="text-[12px] text-[#9ca3af] select-none">
                      hoặc
                    </span>
                    <span className="flex-1 h-[1px] bg-[#eef0f3]" />
                  </div>

                  <button
                    type="button"
                    className="auth-google-btn"
                    onClick={handleGoogleSignup}
                  >
                    <FcGoogle size={19} />
                    <span>Tiếp tục với Google</span>
                  </button>
                </Form>
              </>
            ) : (
              <div>
                <div className="auth-header">
                  <h2 className="auth-title">Xác nhận mã OTP</h2>
                  <p className="auth-subtitle">
                    Nhập mã xác thực vừa được gửi tới{' '}
                    <span className="auth-subtitle-brand">
                      {user.email || 'email của bạn'}
                    </span>
                  </p>
                </div>

                <div className="relative mb-[18px]">
                  <Input
                    value={otp}
                    className="auth-input pr-[96px]!"
                    placeholder="Nhập mã OTP 6 chữ số"
                    onChange={(event) => setOtp(event.target.value)}
                  />
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    className="auth-resend-btn"
                  >
                    Gửi lại mã
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!otp.trim() || verifying}
                  onClick={handleVerifyOtp}
                  className="auth-submit-btn"
                >
                  {verifying ? 'Đang xác nhận...' : 'Xác nhận'}
                </button>
              </div>
            )}

            <div className="auth-footer">
              Đã có tài khoản?{' '}
              <button
                type="button"
                className="auth-switch-link"
                onClick={() => navigate('/login')}
              >
                Đăng nhập ngay
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Signup;
