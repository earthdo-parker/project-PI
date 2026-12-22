import type { ExpiryStatus } from '../types/medicheck';

export interface ExpiryMeta {
  status: ExpiryStatus;
  daysRemaining: number;
  label: string;
}

export function getDaysUntilExpiry(expiryDate: string): number {
  if (!expiryDate) return Number.POSITIVE_INFINITY;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return Number.POSITIVE_INFINITY;
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getExpiryMeta(expiryDate: string, thresholdDays = 45): ExpiryMeta {
  const days = getDaysUntilExpiry(expiryDate);
  if (days < 0) {
    return {
      status: 'expired',
      daysRemaining: days,
      label: `Kedaluwarsa (${Math.abs(days)} hari lalu)`,
    };
  }
  if (days <= thresholdDays) {
    return {
      status: 'expiring_soon',
      daysRemaining: days,
      label: days === 0 ? 'Kedaluwarsa hari ini' : `Segera Kedaluwarsa (${days} hari)`,
    };
  }
  return {
    status: 'safe',
    daysRemaining: days,
    label: `Aman (${days} hari lagi)`,
  };
}

export function formatDateId(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
