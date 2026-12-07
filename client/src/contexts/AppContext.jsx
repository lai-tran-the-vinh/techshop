import { callFetchAccount, callLogin, callLogout } from '@/services/apis';
import { clearUserQueries } from '@/lib/queryClient';
import { clearAllPageStates } from '@/utils/pageState';
import { message, notification } from 'antd';
import { useContext, createContext, useState, useEffect, useRef } from 'react';

const AppContext = createContext();

function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const lastUserIdRef = useRef(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [toastLoading, setToastLoading] = useState(false);
  const [loadingError, setLoadingError] = useState(false);
  const [loadingSuccess, setLoadingSuccess] = useState(false);
  const [currentCategory, setCurrentCategory] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [sideBarSelectedTab, setSideBarSelectedTab] = useState();
  const [messageApi, contextHolder] = message.useMessage();
  const [notificationApi, notificationContextHolder] =
    notification.useNotification();

  const contextValue = {
    message: messageApi,
    notification: notificationApi,
    contextHolder,
    notificationContextHolder,
  };
  const fetchAccount = async () => {
    const accessToken = localStorage.getItem('access_token');

    if (!accessToken) {
      if (lastUserIdRef.current !== null) {
        clearUserQueries();
        clearAllPageStates();
        lastUserIdRef.current = null;
      }
      setUser(null);
      setPermissions(null);
      setLoading(false);
      return null;
    }

    try {
      const response = await callFetchAccount();

      if (response.data) {
        const account = response.data.data;
        const nextUserId = account?._id || null;
        if (lastUserIdRef.current !== nextUserId) {
          clearUserQueries();
          clearAllPageStates();
          lastUserIdRef.current = nextUserId;
        }
        setUser(account);
        setPermissions(account?.role?.permissions);
        return account;
      }
      return null;
    } catch (error) {
      console.error('Error verifying token:', error);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccount();
  }, []);

  const logout = async () => {
    try {
      await callLogout();
      localStorage.removeItem('access_token');
      clearUserQueries();
      clearAllPageStates();
      lastUserIdRef.current = null;
      setUser(null);
      message.success('Đăng xuất thành công!');
      window.location.href = '/';
    } catch (error) {
      message.error('Đăng xuất thất bại');
      localStorage.removeItem('access_token');
      clearUserQueries();
      clearAllPageStates();
      lastUserIdRef.current = null;
      setUser(null);
    }
  };
  // Kiểm tra xem người dùng có đăng nhập không
  const isAuthenticated = () => {
    const hasToken = !!localStorage.getItem('access_token');

    if (loading && hasToken) return true;
    return !!user && hasToken;
  };

  const isAdmin = () => {
    return user && user.role?.permissions.length > 0;
  };

  const data = {
    user,
    query,
    loading,
    message,
    permissions,
    loadingError,
    toastLoading,
    loadingSuccess,
    currentCategory,
    sideBarSelectedTab,
    ...contextValue,

    logout,
    isAdmin,
    setUser,
    setQuery,
    setLoading,
    fetchAccount,
    setPermissions,
    setLoadingError,
    isAuthenticated,
    setToastLoading,
    setLoadingSuccess,
    setCurrentCategory,
    setSideBarSelectedTab,
  };

  return (
    <AppContext.Provider value={data}>
      {contextHolder}
      {notificationContextHolder}
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}

export default AppProvider;
