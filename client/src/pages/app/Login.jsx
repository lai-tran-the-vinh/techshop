import { useState } from 'react';
import { useLogin } from '@hooks/users';
import { Form, Input } from 'antd';
import {
  HiOutlineArrowLeft,
  HiOutlineEye,
  HiOutlineEyeSlash,
} from 'react-icons/hi2';
import { FcGoogle } from 'react-icons/fc';
import { useAppContext } from '@contexts';
import { BrandLogo } from '@/components/app';
import { Link, useNavigate } from 'react-router-dom';
import '@styles/auth.css';

function Login() {
  const [user, setUser] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const { message } = useAppContext();
  const { handleLogin } = useLogin(message);
  const navigate = useNavigate();

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      await handleLogin(values || user);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginWithGoogle = async () => {
    try {
      window.location.href = `${import.meta.env.VITE_SERVER_URL}/api/v1/auth/google`;
    } catch (error) {
      message.error('Đăng nhập bằng Google thất bại!');
    }
  };

  return (
    <div className="flex min-h-screen bg-white font-inter">
      {/* Left side - Marketing/Branding */}
      <div className="hidden lg:flex lg:w-[50%] bg-white border-r border-gray-200 flex-col justify-center items-start text-gray-800 p-48 xl:p-96 relative overflow-hidden">
        <div
          className="absolute top-32 left-32 cursor-pointer flex items-center gap-8 transition-transform hover:-translate-x-4 text-gray-600 hover:text-gray-900 z-20"
          onClick={() => navigate('/')}
        >
          <HiOutlineArrowLeft size={20} />{' '}
          <span className="text-lg font-medium">Trở về</span>
        </div>
        <div className="z-10 w-full max-w-3xl mx-auto flex flex-row items-center justify-between gap-32">
          <h1 className="text-[40px] xl:text-[60px] font-black text-black leading-[1.05] tracking-tighter [-webkit-text-stroke:1px_black] shrink-0">
            Khám
            <br />
            phá
            <br />
            công nghệ
            <br />
            bạn{' '}
            <span className="text-[#e53935] [-webkit-text-stroke:1px_#e53935]">
              yêu
            </span>
            <br />
            <span className="text-[#e53935] [-webkit-text-stroke:1px_#e53935]">
              thích.
            </span>
          </h1>
          <div className="flex-1 flex justify-center">
            <img
              src="/login.svg"
              alt="Illustration"
              className="w-full max-w-[350px] object-contain"
            />
          </div>
        </div>
        <div className="absolute -bottom-[128px] -right-[128px] w-[384px] h-[384px] bg-[#e53935] opacity-5 rounded-full blur-3xl"></div>
        <div className="absolute top-[128px] -left-[128px] w-[288px] h-[288px] bg-[#e53935] opacity-5 rounded-full blur-3xl"></div>
      </div>

      {/* Right side - Refined Login Form */}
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
        <div className="flex-1 flex flex-col px-[14px] sm:px-[32px] lg:px-[48px] py-[20px] sm:py-[36px]">
          <div className="auth-card-shell mx-auto my-auto max-w-[420px] sm:max-w-[440px] lg:max-w-[390px]">
            {/* Heading */}
            <div className="auth-header">
              <h2 className="auth-title">Đăng nhập</h2>
              <p className="auth-subtitle">
                Chào mừng bạn quay lại với{' '}
                <span className="auth-subtitle-brand">TechShop</span>
              </p>
            </div>

            <Form
              layout="vertical"
              requiredMark={false}
              className="auth-form"
              onValuesChange={(_, allValues) => {
                setUser(allValues);
              }}
              onFinish={onSubmit}
              autoComplete="off"
            >
              <Form.Item
                label={
                  <span className="text-[13px] font-medium text-[#374151]">
                    Email
                  </span>
                }
                name="email"
                rules={[
                  {
                    required: true,
                    message: 'Vui lòng nhập email của bạn.',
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

              <Form.Item
                className="mb-[20px]!"
                label={
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[13px] font-medium text-[#374151]">
                      Mật khẩu
                    </span>
                    <button
                      type="button"
                      className="auth-forgot-link"
                      onClick={() => navigate('/forgot-password')}
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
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
                  placeholder="Nhập mật khẩu"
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

              <Form.Item className="mb-0!">
                <button
                  type="submit"
                  disabled={submitting}
                  className="auth-submit-btn"
                >
                  {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
                </button>
              </Form.Item>

              {/* Divider */}
              <div className="flex items-center gap-[12px] my-[16px]">
                <span className="flex-1 h-[1px] bg-[#eef0f3]" />
                <span className="text-[12px] text-[#9ca3af] select-none">
                  hoặc
                </span>
                <span className="flex-1 h-[1px] bg-[#eef0f3]" />
              </div>

              {/* Google Sign-In */}
              <button
                type="button"
                className="auth-google-btn"
                onClick={handleLoginWithGoogle}
              >
                <FcGoogle size={19} />
                <span>Tiếp tục với Google</span>
              </button>
            </Form>

            {/* Footer link */}
            <div className="auth-footer">
              Chưa có tài khoản?{' '}
              <button
                type="button"
                className="auth-switch-link"
                onClick={() => navigate('/signup')}
              >
                Đăng ký ngay
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
