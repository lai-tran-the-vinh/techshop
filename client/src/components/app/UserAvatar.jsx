import React, { useEffect, useState } from 'react';
import { HiUser } from 'react-icons/hi2';

function UserAvatar({ name = '', src, size = 36, className = '' }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name || 'Avatar'}
        onError={() => setImgError(true)}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover shrink-0 select-none ${className}`}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name || 'Avatar'}
      style={{
        width: size,
        height: size,
        backgroundColor: '#e2e8f0',
        color: '#475569',
        border: '1px solid #cbd5e1',
      }}
      className={`rounded-full inline-flex items-center justify-center shrink-0 select-none box-border ${className}`}
    >
      <HiUser size={Math.max(14, Math.round(size * 0.54))} />
    </span>
  );
}

export default UserAvatar;
