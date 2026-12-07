import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppContext } from '@contexts';
import { Dropdown, Skeleton } from 'antd';
import { IoPerson } from 'react-icons/io5';

function UserInformation() {
  const { user, logout, loading } = useAppContext();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user?.avatar]);

  function renderTrigger() {
    if (loading) {
      return <Skeleton.Avatar active size={44} shape="circle" />;
    }

    if (user?.avatar && !imgError) {
      return (
        <img
          src={user.avatar}
          alt={user?.name || 'Tài khoản'}
          onError={() => setImgError(true)}
          className="w-[44px] h-[44px] rounded-full object-cover block ring-2 ring-white/30 hover:ring-white/70 transition-all"
        />
      );
    }

    return (
      <span className="w-[44px] h-[44px] rounded-full bg-[#7d161c] hover:bg-[#661217] text-white flex items-center justify-center leading-none transition-colors">
        <IoPerson size={19} />
      </span>
    );
  }

  const items = [
    {
      key: '1',
      label: <Link to="/account-info">Tài khoản của tôi</Link>,
    },
    {
      key: '3',
      label: <Link to="/admin/dashboard">Quản trị viên</Link>,
    },
    {
      key: '4',
      label: <Link to="/cart">Giỏ hàng</Link>,
    },
    {
      key: '5',
      label: 'Đăng xuất',
      onClick: logout,
    },
  ];

  return (
    <Dropdown menu={{ items }} placement="bottomRight">
      <div className="flex items-center cursor-pointer leading-none">
        {renderTrigger()}
      </div>
    </Dropdown>
  );
}

export default UserInformation;
