import React from 'react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D3DFD8] bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F1F8F4] text-[#0F684A]">
        {icon}
      </div>
      <h4 className="text-base font-semibold text-[#25352F]">{title}</h4>
      <p className="mt-1 max-w-sm text-sm text-[#68776F]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
