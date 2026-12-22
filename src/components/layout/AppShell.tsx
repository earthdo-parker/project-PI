import {
  Bell,
  CalendarClock,
  Camera,
  Hourglass,
  LayoutDashboard,
  Menu,
  Pill,
  Settings,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import type { NavRoute } from '../../types/medicheck';

interface AppShellProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  userName: string;
  userEmail?: string;
  isAuthenticated?: boolean;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  expiringCount: number;
  expiredCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
  { id: 'medicines', label: 'Obat Saya', icon: Pill },
  { id: 'scanner', label: 'Pindai Obat', icon: Camera },
  { id: 'interactions', label: 'Cek Interaksi', icon: TriangleAlert },
  { id: 'schedule', label: 'Jadwal Minum', icon: CalendarClock },
  { id: 'expiry', label: 'Kedaluwarsa', icon: Hourglass },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export function AppShell({
  activeRoute,
  onNavigate,
  userName,
  userEmail,
  isAuthenticated = false,
  onOpenAuth,
  onLogout,
  expiringCount,
  expiredCount,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeRoute) ?? NAV_ITEMS[0];
  const alertCount = expiringCount + expiredCount;

  const handleSelect = (route: NavRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center gap-2.5 border-b border-[#E2EAE5] px-5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F684A] text-white">
          <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-tight text-[#0F684A]">
            MediCheck
          </p>
          <p className="text-[11px] font-medium text-[#68776F] leading-none">
            Manajemen Obat
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Navigasi utama" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeRoute;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F684A]/35 ${
                active
                  ? 'bg-[#EEF6F2] text-[#0F684A]'
                  : 'text-[#516159] hover:bg-[#F6FAF7] hover:text-[#25352F]'
              }`}
            >
              <Icon
                className={`h-4.5 w-4.5 shrink-0 ${
                  active ? 'text-[#0F684A]' : 'text-[#68776F]'
                }`}
              />
              <span className="truncate">{item.label}</span>
              {item.id === 'expiry' && alertCount > 0 && (
                <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-[#F4D38B] bg-[#FEF7E6] px-1.5 text-[11px] font-semibold text-[#805700]">
                  {alertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User profile */}
      <div className="border-t border-[#E2EAE5] p-4 space-y-2">
        <div className="flex items-center gap-3 rounded-lg bg-[#F6FAF7] px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#A7D7C5] text-xs font-semibold text-[#094B37]">
            {userName
              .split(' ')
              .map((s) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[#25352F]">
              {userName}
            </p>
            <p className="truncate text-[11px] text-[#68776F]">
              {isAuthenticated ? userEmail || 'Akun Terhubung API' : 'Mode Demo Lokal'}
            </p>
          </div>
        </div>
        {isAuthenticated ? (
          onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full rounded-lg border border-[#E2EAE5] py-1.5 text-xs font-semibold text-[#516159] hover:bg-[#FCEEEE] hover:border-[#F0BABA] hover:text-[#A42626]"
            >
              Keluar Akun
            </button>
          )
        ) : (
          onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full rounded-lg border border-[#A7D7C5] bg-[#EEF6F2] py-1.5 text-xs font-semibold text-[#0F684A] hover:bg-[#E1F1E9]"
            >
              Masuk / Daftar Akun
            </button>
          )
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6FAF7] text-[#25352F] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60 lg:border-r lg:border-[#E2EAE5] lg:bg-white">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#25352F]/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-[#E2EAE5] bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu navigasi"
              className="absolute right-3 top-4 rounded-md p-1.5 text-[#68776F] hover:bg-[#F6FAF7] hover:text-[#25352F]"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-60">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E2EAE5] bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg border border-[#E2EAE5] p-2 text-[#25352F] hover:bg-[#F6FAF7] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-[#68776F] sm:inline">MediCheck</span>
              <span className="hidden text-[#B9C7BF] sm:inline">/</span>
              <span className="truncate font-medium text-[#25352F]">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#0F684A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#094B37] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/40"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pindai Obat</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Lihat ringkasan notifikasi"
                aria-expanded={notifOpen}
                className="relative rounded-lg border border-[#E2EAE5] p-2 text-[#516159] hover:bg-[#F6FAF7] hover:text-[#25352F] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/40"
              >
                <Bell className="h-4.5 w-4.5" />
                {alertCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#E57373]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#E2EAE5] bg-white p-4 shadow-lg">
                  <p className="text-sm font-semibold text-[#25352F]">
                    Ringkasan Peringatan
                  </p>
                  <div className="mt-2.5 space-y-2 text-xs text-[#68776F]">
                    <p>
                      <strong className="text-[#A42626]">{expiredCount} obat</strong>{' '}
                      sudah kedaluwarsa (jangan dikonsumsi).
                    </p>
                    <p>
                      <strong className="text-[#805700]">{expiringCount} obat</strong>{' '}
                      mendekati tanggal kedaluwarsa.
                    </p>
                    <p className="border-t border-[#E2EAE5] pt-2 text-[11px]">
                      Notifikasi push saat browser ditutup memerlukan layanan latar belakang server.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate('expiry');
                    }}
                    className="mt-3 w-full rounded-lg border border-[#E2EAE5] py-1.5 text-xs font-semibold text-[#0F684A] hover:bg-[#F6FAF7]"
                  >
                    Buka Pemantauan Kedaluwarsa
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>

        {/* Persistent Clinical Disclaimer Footer */}
        <footer className="border-t border-[#E2EAE5] bg-white px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1160px] flex-col justify-between gap-2 text-xs text-[#68776F] sm:flex-row sm:items-center">
            <p>
              MediCheck bukan pengganti dokter atau apoteker. Hasil pembacaan OCR dan pemeriksaan interaksi yang belum terhubung ke basis data klinis ditampilkan sebagai simulasi.
            </p>
            <p className="shrink-0 font-medium text-[#516159]">MediCheck v1.1</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
