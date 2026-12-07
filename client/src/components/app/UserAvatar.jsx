import React, { useEffect, useMemo, useState } from 'react';
import { createAvatar } from '@dicebear/core';
import * as initials from '@dicebear/initials';

function UserAvatar({ name = '', src, size = 36, className = '' }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const dicebearUri = useMemo(() => {
    const seed = String(name || '').trim() || 'User';
    return createAvatar(initials, {
      seed,
      radius: 50,
      chars: 2,
      fontSize: 42,
      fontWeight: 600,
    }).toDataUri();
  }, [name]);

  const avatarSrc = Boolean(src) && !imgError ? src : dicebearUri;

  return (
    <img
      src={avatarSrc}
      alt={name || 'Avatar'}
      onError={() => {
        if (src && !imgError) setImgError(true);
      }}
      style={{ width: size, height: size }}
      className={`rounded-full object-cover shrink-0 select-none ${className}`}
    />
  );
}

export default UserAvatar;
