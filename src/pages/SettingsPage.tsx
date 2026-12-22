import { RotateCcw } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import type { AppSettings } from '../types/medicheck';

interface SettingsPageProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onResetDemoData: () => void;
}

export function SettingsPage({
  settings,
  onUpdateSettings,
  onResetDemoData,
}: SettingsPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#25352F]">
          Pengaturan
        </h1>
        <p className="mt-1 text-sm text-[#68776F]">
          Preferensi ruang kerja lokal, ambang peringatan kedaluwarsa, dan status integrasi eksternal.
        </p>
      </div>

      <section className="max-w-2xl space-y-5 rounded-xl border border-[#E2EAE5] bg-white p-6">
        <label className="block space-y-1.5 text-sm font-medium text-[#25352F]">
          <span>Nama Profil</span>
          <input
            type="text"
            value={settings.userName}
            onChange={(e) =>
              onUpdateSettings({ ...settings, userName: e.target.value })
            }
            className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
          />
        </label>

        <label className="block space-y-1.5 text-sm font-medium text-[#25352F]">
          <span>Ambang Peringatan Kedaluwarsa (hari sebelumnya)</span>
          <input
            type="number"
            min={7}
            max={180}
            value={settings.expiryThresholdDays}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                expiryThresholdDays: Number(e.target.value) || 45,
              })
            }
            className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
          />
        </label>

        <label className="block space-y-1.5 text-sm font-medium text-[#25352F]">
          <span>Kamera Utama untuk Scanner</span>
          <select
            value={settings.cameraPreference}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                cameraPreference: e.target.value as 'environment' | 'user',
              })
            }
            className="w-full rounded-lg border border-[#E2EAE5] bg-white px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
          >
            <option value="environment">Kamera Belakang (disarankan untuk mobile)</option>
            <option value="user">Kamera Depan / Webcam</option>
          </select>
        </label>

        <label className="flex items-start gap-3 rounded-lg border border-[#E2EAE5] bg-[#F6FAF7] p-3.5 text-sm">
          <input
            type="checkbox"
            checked={settings.browserNotificationsEnabled}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                browserNotificationsEnabled: e.target.checked,
              })
            }
            className="mt-0.5 h-4 w-4 accent-[#0F684A]"
          />
          <span>
            <strong className="block text-[#25352F]">
              Aktifkan simulasi notifikasi jadwal di dalam halaman
            </strong>
            <span className="text-xs text-[#68776F]">
              Pengingat push latar belakang saat tab ditutup memerlukan integrasi server &amp; service worker.
            </span>
          </span>
        </label>
      </section>

      <div className="max-w-2xl space-y-4">
        <AlertBanner variant="info" title="Bagian yang Memerlukan Integrasi Eksternal">
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>Endpoint backend AI / OCR sungguhan (tanpa menyimpan API key di frontend).</li>
            <li>Database interaksi obat &amp; referensi klinis tepercaya.</li>
            <li>Autentikasi akun dan penyimpanan cloud terenkripsi.</li>
            <li>Web Push Notifications untuk pengingat saat browser ditutup.</li>
          </ul>
        </AlertBanner>

        <button
          type="button"
          onClick={onResetDemoData}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E2EAE5] bg-white px-4 py-2 text-sm font-semibold text-[#516159] hover:border-[#F0BABA] hover:bg-[#FCEEEE] hover:text-[#A42626]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset Data Demo ke Kondisi Awal</span>
        </button>
      </div>
    </div>
  );
}
