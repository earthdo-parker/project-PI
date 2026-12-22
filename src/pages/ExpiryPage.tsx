import { useMemo, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Badge } from '../components/ui/Badge';
import type { ExpiryStatus, Medicine } from '../types/medicheck';
import { formatDateId, getExpiryMeta } from '../utils/expiry';

interface ExpiryPageProps {
  medicines: Medicine[];
  thresholdDays: number;
}

export function ExpiryPage({ medicines, thresholdDays }: ExpiryPageProps) {
  const [filter, setFilter] = useState<'all' | ExpiryStatus>('all');

  const evaluated = useMemo(
    () =>
      medicines
        .map((m) => ({ medicine: m, meta: getExpiryMeta(m.expiryDate, thresholdDays) }))
        .sort((a, b) => a.meta.daysRemaining - b.meta.daysRemaining),
    [medicines, thresholdDays],
  );

  const counts = {
    all: evaluated.length,
    safe: evaluated.filter((x) => x.meta.status === 'safe').length,
    expiring_soon: evaluated.filter((x) => x.meta.status === 'expiring_soon').length,
    expired: evaluated.filter((x) => x.meta.status === 'expired').length,
  };

  const visible =
    filter === 'all' ? evaluated : evaluated.filter((x) => x.meta.status === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#25352F]">
          Pemantauan Kedaluwarsa
        </h1>
        <p className="mt-1 text-sm text-[#68776F]">
          Pantau masa simpan obat Anda dengan ambang peringatan {thresholdDays} hari sebelum tanggal kedaluwarsa.
        </p>
      </div>

      {counts.expired > 0 && (
        <AlertBanner variant="danger" title={`${counts.expired} obat sudah kedaluwarsa`}>
          Jangan mengonsumsi obat yang telah melewati tanggal kedaluwarsa. Pisahkan dari kotak obat aktif dan tanyakan cara pembuangan aman kepada apoteker.
        </AlertBanner>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', `Semua (${counts.all})`],
            ['expired', `Kedaluwarsa (${counts.expired})`],
            ['expiring_soon', `Segera Kedaluwarsa (${counts.expiring_soon})`],
            ['safe', `Aman (${counts.safe})`],
          ] as Array<['all' | ExpiryStatus, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === id
                ? 'border-[#0F684A] bg-[#0F684A] text-white'
                : 'border-[#E2EAE5] bg-white text-[#516159] hover:bg-[#F6FAF7]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E2EAE5] bg-white">
        <div className="divide-y divide-[#E2EAE5]">
          {visible.map(({ medicine, meta }) => (
            <div
              key={medicine.id}
              className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <p className="text-base font-semibold text-[#25352F]">
                  {medicine.name} {medicine.strength}
                </p>
                <p className="text-xs text-[#68776F]">
                  {medicine.brand || 'Tanpa merek'} · {medicine.dosageForm} · Tanggal kedaluwarsa:{' '}
                  <strong className="text-[#25352F]">
                    {formatDateId(medicine.expiryDate)}
                  </strong>
                </p>
                <p className="text-xs text-[#516159]">
                  {meta.status === 'expired'
                    ? 'Jangan digunakan. Segera pisahkan dan buang sesuai panduan kefarmasian.'
                    : meta.status === 'expiring_soon'
                      ? 'Periksa kondisi fisik kemasan, warna, dan bau sebelum digunakan.'
                      : 'Simpan di tempat sejuk, kering, dan jauh dari jangkauan anak-anak.'}
                </p>
              </div>
              <Badge
                variant={
                  meta.status === 'expired'
                    ? 'danger'
                    : meta.status === 'expiring_soon'
                      ? 'warning'
                      : 'safe'
                }
              >
                {meta.label}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
