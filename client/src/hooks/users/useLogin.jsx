import { useEffect } from 'react';
import Users from '@services/users';
import { useAppContext } from '@/contexts';
import { useNavigate } from 'react-router-dom';

function useLogin(message) {
  const navigate = useNavigate();
  const { notification, fetchAccount } = useAppContext();

  useEffect(() => {
    document.title = 'TechShop | Đăng nhập';
  }, []);

  async function handleLogin(value) {
    const usersService = new Users();
    message.loading({ content: 'Đăng nhập...', key: 'login' });

    try {
      const res = await usersService.login(value);
      const accessToken = res.data?.data?.access_token;

      if (accessToken) {
        localStorage.setItem('access_token', accessToken);
        const account = await fetchAccount();

        message.success({ content: 'Đăng nhập thành công', key: 'login' });

        if (account?.role?.name?.toLowerCase() === 'admin') {
          navigate('/admin/dashboard', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      } else {
        message.error({
          content: 'Đăng nhập không thành công do sai tài khoản hoặc mật khẩu!',
          key: 'login',
        });
      }
    } catch (error) {
      message.destroy('login');
      const statusCode = error?.response?.data?.statusCode;

      if (statusCode === 401 || statusCode === 400) {
        notification.warning({
          message: 'Đăng nhập thất bại',
          description: 'Sai tên đăng nhập hoặc mật khẩu!',
        });
      } else {
        message.error('Đăng nhập thất bại, vui lòng thử lại!');
      }
    }
  }

  return { handleLogin };
}

export default useLogin;
