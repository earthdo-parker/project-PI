import { AlertTriangle, Info, ShieldAlert, XCircle } from 'lucide-react';
import React from 'react';

interface AlertBannerProps {
  variant?: 'info' | 'disclaimer' | 'warning' | 'danger';
  title: string;
  children: React.ReactNode;
  className?: string;
}

const VARIANT_MAP = {
  info: {
    box: 'bg-[#F6FAF7] border-[#E2EAE5] text-[#25352F]',
    title: 'text-[#094B37]',
    icon: <Info className="h-4 w-4 text-[#0F684A] shrink-0 mt-0.5" aria-hidden="true" />,
  },
  disclaimer: {
    box: 'bg-[#F1F8F4] border-[#A7D7C5] text-[#25352F]',
    title: 'text-[#094B37]',
    icon: <ShieldAlert className="h-4 w-4 text-[#0F684A] shrink-0 mt-0.5" aria-hidden="true" />,
  },
  warning: {
    box: 'bg-[#FEF7E6] border-[#F4B740] text-[#25352F]',
    title: 'text-[#805700]',
    icon: <AlertTriangle className="h-4 w-4 text-[#B57B00] shrink-0 mt-0.5" aria-hidden="true" />,
  },
  danger: {
    box: 'bg-[#FCEEEE] border-[#E57373] text-[#25352F]',
    title: 'text-[#A42626]',
    icon: <XCircle className="h-4 w-4 text-[#C63B3B] shrink-0 mt-0.5" aria-hidden="true" />,
  },
};

export function AlertBanner({
  variant = 'info',
  title,
  children,
  className = '',
}: AlertBannerProps) {
  const s = VARIANT_MAP[variant];
  return (
    <div
      role={variant === 'danger' || variant === 'warning' ? 'alert' : 'note'}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${s.box} ${className}`}
    >
      {s.icon}
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className={`font-semibold leading-5 ${s.title}`}>{title}</p>
        <div className="text-[13px] leading-relaxed text-[#25352F]">{children}</div>
      </div>
    </div>
  );
}
