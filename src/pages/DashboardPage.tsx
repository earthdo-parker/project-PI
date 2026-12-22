import {
  ArrowRight,
  CalendarClock,
  Camera,
  Check,
  Hourglass,
  Pill,
  TriangleAlert,
} from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Badge } from '../components/ui/Badge';
import type {
  ActivityItem,
  MedicationReminder,
  Medicine,
  NavRoute,
  ReminderStatus,
} from '../types/medicheck';
import { formatDateId, getExpiryMeta } from '../utils/expiry';

interface DashboardPageProps {
  userName: string;
  medicines: Medicine[];
  reminders: MedicationReminder[];
  activities: ActivityItem[];
  thresholdDays: number;
  onNavigate: (route: NavRoute) => void;
  onUpdateReminderStatus: (id: string, status: ReminderStatus) => void;
}

export function DashboardPage({
  userName,
  medicines,
  reminders,
  activities,
  thresholdDays,
  onNavigate,
  onUpdateReminderStatus,
}: DashboardPageProps) {
  const takenCount = reminders.filter((r) => r.status === 'taken').length;
  const expiryEvaluated = medicines
    .map((m) => ({ medicine: m, meta: getExpiryMeta(m.expiryDate, thresholdDays) }))
    .sort((a, b) => a.meta.daysRemaining - b.meta.daysRemaining);

  const alertItems = expiryEvaluated.filter((item) => item.meta.status !== 'safe');
  const expiringSoonCount = alertItems.filter((i) => i.meta.status === 'expiring_soon').length;
  const expiredCount = alertItems.filter((i) => i.meta.status === 'expired').length;

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#E2EAE5] pb-6 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wider text-[#0F684A]">
            Ringkasan Harian
          </p>
          <h1 className="font-display text-3xl font-semibold leading-tight text-[#25352F] sm:text-[36px]">
            Selamat datang, {userName.split(' ')[0]}
          </h1>
          <p className="max-w-xl text-sm text-[#68776F] sm:text-base">
            Pantau jadwal konsumsi obat, peringatan tanggal kedaluwarsa, dan pemeriksaan interaksi dari satu tempat.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F684A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#094B37] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/40"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Pindai Obat</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('interactions')}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E2EAE5] bg-white px-4 py-2.5 text-sm font-semibold text-[#25352F] transition-colors hover:bg-[#F6FAF7] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/30"
          >
            <TriangleAlert className="h-4 w-4 text-[#68776F]" aria-hidden="true" />
            <span>Cek Interaksi</span>
          </button>
        </div>
      </section>

      {/* Clinical Notice */}
      <AlertBanner variant="disclaimer" title="Catatan Medis">
        MediCheck membantu pengelolaan informasi obat secara mandiri dan bukan pengganti dokter atau apoteker. Aplikasi tidak dapat memastikan kombinasi obat sepenuhnya aman.
      </AlertBanner>

      {/* Overview Stats (Clean editorial strip with hairline dividers) */}
      <section aria-label="Ringkasan obat" className="grid grid-cols-2 divide-y divide-[#E2EAE5] overflow-hidden rounded-xl border border-[#E2EAE5] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-[#68776F]">Obat Aktif</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#25352F]">
            {medicines.length}
          </p>
          <p className="mt-1 text-xs text-[#68776F]">Terdaftar di My Medicines</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#68776F]">Jadwal Hari Ini</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#0F684A]">
            {takenCount}/{reminders.length}
          </p>
          <p className="mt-1 text-xs text-[#68776F]">Sudah ditandai diminum</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#68776F]">Mendekati Kedaluwarsa</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#805700]">
            {expiringSoonCount}
          </p>
          <p className="mt-1 text-xs text-[#68776F]">Dalam {thresholdDays} hari ke depan</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-[#68776F]">Sudah Kedaluwarsa</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#A42626]">
            {expiredCount}
          </p>
          <p className="mt-1 text-xs text-[#68776F]">Jangan dikonsumsi</p>
        </div>
      </section>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Today's Medication Table */}
        <section className="rounded-xl border border-[#E2EAE5] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E2EAE5] px-5 py-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4.5 w-4.5 text-[#0F684A]" aria-hidden="true" />
              <h2 className="font-sans text-lg font-semibold text-[#25352F]">
                Jadwal Hari Ini
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F684A] hover:text-[#094B37]"
            >
              <span>Kelola jadwal</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="divide-y divide-[#E2EAE5]">
            {reminders.length === 0 ? (
              <p className="px-5 py-8 text-sm text-[#68776F]">
                Belum ada jadwal konsumsi hari ini.
              </p>
            ) : (
              reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="mt-0.5 rounded-md border border-[#E2EAE5] bg-[#F6FAF7] px-2 py-1 text-xs font-semibold tabular-nums text-[#25352F]">
                      {rem.time}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#25352F]">
                        {rem.medicineName}
                      </p>
                      <p className="text-xs text-[#68776F]">
                        {rem.dose} · {rem.frequency}
                        {rem.notes ? ` · ${rem.notes}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {rem.status === 'taken' ? (
                      <Badge variant="taken">Sudah Diminum</Badge>
                    ) : rem.status === 'missed' ? (
                      <Badge variant="danger">Terlewat</Badge>
                    ) : (
                      <Badge variant="upcoming">Akan Datang</Badge>
                    )}
                    {rem.status !== 'taken' && (
                      <button
                        type="button"
                        onClick={() => onUpdateReminderStatus(rem.id, 'taken')}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E2EAE5] px-2.5 py-1 text-xs font-medium text-[#0F684A] hover:bg-[#EEF6F2] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/30"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tandai</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Expiry Alerts Panel */}
        <section className="rounded-xl border border-[#E2EAE5] bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E2EAE5] px-5 py-4">
            <div className="flex items-center gap-2">
              <Hourglass className="h-4.5 w-4.5 text-[#0F684A]" aria-hidden="true" />
              <h2 className="font-sans text-lg font-semibold text-[#25352F]">
                Peringatan Kedaluwarsa
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expiry')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F684A] hover:text-[#094B37]"
            >
              <span>Lihat semua</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="divide-y divide-[#E2EAE5]">
            {alertItems.length === 0 ? (
              <p className="px-5 py-8 text-sm text-[#68776F]">
                Semua obat berada dalam rentang aman.
              </p>
            ) : (
              alertItems.map(({ medicine, meta }) => (
                <div key={medicine.id} className="space-y-1.5 px-5 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#25352F]">
                        {medicine.name} {medicine.strength}
                      </p>
                      <p className="text-xs text-[#68776F]">
                        Kedaluwarsa: {formatDateId(medicine.expiryDate)}
                      </p>
                    </div>
                    <Badge variant={meta.status === 'expired' ? 'danger' : 'warning'}>
                      {meta.status === 'expired' ? 'Kedaluwarsa' : `${meta.daysRemaining} hr`}
                    </Badge>
                  </div>
                  {meta.status === 'expired' && (
                    <p className="text-xs text-[#A42626]">
                      Jangan gunakan obat yang sudah kedaluwarsa.
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Recent Activity Section */}
      <section className="rounded-xl border border-[#E2EAE5] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2EAE5] px-5 py-4">
          <div className="flex items-center gap-2">
            <Pill className="h-4.5 w-4.5 text-[#0F684A]" aria-hidden="true" />
            <h2 className="font-sans text-lg font-semibold text-[#25352F]">
              Aktivitas Terbaru
            </h2>
          </div>
        </div>
        <ul className="divide-y divide-[#E2EAE5]">
          {activities.slice(0, 5).map((act) => (
            <li
              key={act.id}
              className="flex flex-col justify-between gap-1 px-5 py-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-sm font-medium text-[#25352F]">{act.title}</p>
                <p className="text-xs text-[#68776F]">{act.description}</p>
              </div>
              <span className="shrink-0 text-xs text-[#68776F]">{act.timestamp}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
