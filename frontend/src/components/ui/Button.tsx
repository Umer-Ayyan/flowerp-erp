'use client';

import { ReactNode } from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  children: ReactNode;
}

const variants = {
  primary: 'bg-blue-600 hover:bg-blue-700 text-white border-transparent shadow-sm shadow-blue-200',
  secondary: 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200 shadow-sm',
  danger: 'bg-red-600 hover:bg-red-700 text-white border-transparent shadow-sm shadow-red-200',
  ghost: 'bg-transparent hover:bg-gray-100 text-gray-600 border-transparent',
};

const sizes = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-5 py-2.5 text-sm gap-2',
};

export function Button({
  loading,
  variant = 'primary',
  size = 'md',
  icon,
  children,
  disabled,
  className = '',
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      disabled={isDisabled}
      className={`
        relative inline-flex items-center justify-center font-medium rounded-lg border
        transition-all duration-200 select-none overflow-hidden
        focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
        disabled:opacity-60 disabled:cursor-not-allowed
        active:scale-[0.97]
        ${variants[variant]}
        ${sizes[size]}
        ${className}
      `}
      {...props}
    >
      {/* Wave ripple on loading */}
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="absolute inset-0 bg-white/10 animate-pulse" />
          <WaveLoader variant={variant} />
        </span>
      )}

      {/* Content */}
      <span className={`inline-flex items-center gap-2 transition-opacity duration-200 ${loading ? 'opacity-0' : 'opacity-100'}`}>
        {icon && <span className="shrink-0">{icon}</span>}
        {children}
      </span>
    </button>
  );
}

function WaveLoader({ variant }: { variant: string }) {
  const color = variant === 'secondary' || variant === 'ghost' ? '#6b7280' : '#ffffff';
  return (
    <svg width="38" height="16" viewBox="0 0 38 16" fill="none" className="animate-wave-pulse">
      <circle cx="5" cy="8" r="3" fill={color} className="animate-bounce-dot" style={{ animationDelay: '0ms' }} />
      <circle cx="19" cy="8" r="3" fill={color} className="animate-bounce-dot" style={{ animationDelay: '150ms' }} />
      <circle cx="33" cy="8" r="3" fill={color} className="animate-bounce-dot" style={{ animationDelay: '300ms' }} />
    </svg>
  );
}
