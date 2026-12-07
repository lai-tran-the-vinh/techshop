import { useAppContext } from '@/contexts';
import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const GoogleSuccess = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { notification, fetchAccount } = useAppContext();

  useEffect(() => {
    const finishGoogleLogin = async () => {
      const queryParams = new URLSearchParams(location.search);
      const accessToken = queryParams.get('access_token');

      if (accessToken) {
        localStorage.setItem('access_token', accessToken);
        const account = await fetchAccount();

        notification.success({
          message: 'Đăng nhập thành công',
          description: 'Bạn đã đăng nhập bằng tài khoản Google.',
        });

        if (account?.role?.name?.toLowerCase() === 'admin') {
          navigate('/admin/dashboard', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      } else {
        notification.error({
          message: 'Đăng nhập thất bại',
          description: 'Không tìm thấy mã truy cập.',
        });
        navigate('/login', { replace: true });
      }
    };

    finishGoogleLogin();
  }, [location.search]);

  return (
    <div className="min-h-screen w-full bg-[#f3f4f6] flex items-center justify-center">
      <div className="bg-white rounded-xl border border-gray-200 px-[28px] py-[22px] text-[14px] font-medium text-gray-600">
        Đang hoàn tất đăng nhập...
      </div>
    </div>
  );
};

export default GoogleSuccess;
