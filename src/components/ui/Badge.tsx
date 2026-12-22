import { AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';
import React from 'react';

export type BadgeVariant = 'safe' | 'taken' | 'upcoming' | 'warning' | 'danger' | 'neutral' | 'simulated';

interface BadgeProps {
  variant: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const STYLES: Record<BadgeVariant, { cls: string; icon: React.ReactNode }> = {
  safe: {
    cls: 'bg-[#EDF7F2] text-[#1D6B48] border-[#BFE3D2]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  taken: {
    cls: 'bg-[#EDF7F2] text-[#1D6B48] border-[#BFE3D2]',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  upcoming: {
    cls: 'bg-[#F2F6F4] text-[#25352F] border-[#D8E2DC]',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  warning: {
    cls: 'bg-[#FEF7E6] text-[#805700] border-[#F4D38B]',
    icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  danger: {
    cls: 'bg-[#FCEEEE] text-[#A42626] border-[#F0BABA]',
    icon: <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  neutral: {
    cls: 'bg-[#F4F7F5] text-[#4E5E56] border-[#E2EAE5]',
    icon: null,
  },
  simulated: {
    cls: 'bg-[#EEF6F2] text-[#094B37] border-[#A7D7C5]',
    icon: <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
};

export function Badge({ variant, children, className = '' }: BadgeProps) {
  const s = STYLES[variant];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-4 whitespace-nowrap ${s.cls} ${className}`}
    >
      {s.icon}
      <span>{children}</span>
    </span>
  );
}
