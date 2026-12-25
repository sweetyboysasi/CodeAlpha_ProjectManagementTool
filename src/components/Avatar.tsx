import { useState } from 'react';
import { getInitials } from '../lib/format';

interface AvatarProps {
  name: string;
  avatarUrl?: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-14 w-14 text-base',
};

export function Avatar({
  name,
  avatarUrl,
  color = '#1D4ED8',
  size = 'sm',
  className = '',
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-full object-cover ring-1 ring-slate-200 ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={name}
      style={{ backgroundColor: color }}
      className={`${SIZE_CLASSES[size]} inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold text-white ring-1 ring-black/5 ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
