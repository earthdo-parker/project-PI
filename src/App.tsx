import { useEffect, useState } from 'react';
import { AuthModal } from './components/auth/AuthModal';
import { AppShell } from './components/layout/AppShell';
import {
  DEFAULT_SETTINGS,
  INITIAL_ACTIVITIES,
  INITIAL_MEDICINES,
  INITIAL_REMINDERS,
} from './data/mockData';
import { DashboardPage } from './pages/DashboardPage';
import { ExpiryPage } from './pages/ExpiryPage';
import { InteractionPage } from './pages/InteractionPage';
import { MedicinesPage } from './pages/MedicinesPage';
import { ScannerPage } from './pages/ScannerPage';
import { SchedulePage } from './pages/SchedulePage';
import { SettingsPage } from './pages/SettingsPage';
import { apiRequest, getAuthToken, setAuthToken } from './services/apiClient';
import type {
  ActivityItem,
  AppSettings,
  MedicationReminder,
  Medicine,
  NavRoute,
  ReminderStatus,
} from './types/medicheck';
import { getExpiryMeta } from './utils/expiry';
import { loadFromStorage, saveToStorage } from './utils/storage';

const STORAGE_KEYS = {
  medicines: 'medicheck.medicines.v1',
  reminders: 'medicheck.reminders.v1',
  activities: 'medicheck.activities.v1',
  settings: 'medicheck.settings.v1',
};

function nowLabel(): string {
  const now = new Date();
  return `Hari ini, ${now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function App() {
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authUser, setAuthUser] = useState<{ id: number; name: string; email: string } | null>(null);

  const [medicines, setMedicines] = useState<Medicine[]>(() =>
    loadFromStorage(STORAGE_KEYS.medicines, INITIAL_MEDICINES),
  );
  const [reminders, setReminders] = useState<MedicationReminder[]>(() =>
    loadFromStorage(STORAGE_KEYS.reminders, INITIAL_REMINDERS),
  );
  const [activities, setActivities] = useState<ActivityItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.activities, INITIAL_ACTIVITIES),
  );
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadFromStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  );

  useEffect(() => saveToStorage(STORAGE_KEYS.medicines, medicines), [medicines]);
  useEffect(() => saveToStorage(STORAGE_KEYS.reminders, reminders), [reminders]);
  useEffect(() => saveToStorage(STORAGE_KEYS.activities, activities), [activities]);
  useEffect(() => saveToStorage(STORAGE_KEYS.settings, settings), [settings]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    apiRequest<{ user: { id: number; name: string; email: string } }>('/auth/me')
      .then((res) => {
        setAuthUser(res.data.user);
        setSettings((prev) => ({ ...prev, userName: res.data.user.name }));
      })
      .catch(() => {
        setAuthToken(null);
        setAuthUser(null);
      });
  }, []);

  const pushActivity = (
    type: ActivityItem['type'],
    title: string,
    description: string,
  ) => {
    setActivities((prev) => [
      { id: `act-${Date.now()}`, type, title, description, timestamp: nowLabel() },
      ...prev,
    ]);
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local token even if server is unreachable
    }
    setAuthToken(null);
    setAuthUser(null);
  };

  const handleAddMedicine = (med: Omit<Medicine, 'id' | 'createdAt'>) => {
    const newMed: Medicine = {
      ...med,
      id: `med-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setMedicines((prev) => [newMed, ...prev]);
    pushActivity(
      'medicine_added',
      `${newMed.name} ${newMed.strength} ditambahkan`,
      newMed.source === 'scanner'
        ? 'Dikonfirmasi dari hasil pemindaian kamera (simulasi).'
        : 'Ditambahkan secara manual ke Obat Saya.',
    );
  };

  const handleUpdateMedicine = (
    id: string,
    updated: Omit<Medicine, 'id' | 'createdAt'>,
  ) => {
    setMedicines((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...updated } : m)),
    );
  };

  const handleDeleteMedicine = (id: string) => {
    setMedicines((prev) => prev.filter((m) => m.id !== id));
    setReminders((prev) => prev.filter((r) => r.medicineId !== id));
  };

  const handleAddReminder = (rem: Omit<MedicationReminder, 'id'>) => {
    setReminders((prev) => [...prev, { ...rem, id: `rem-${Date.now()}` }]);
  };

  const handleUpdateReminder = (
    id: string,
    rem: Omit<MedicationReminder, 'id'>,
  ) => {
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...rem, id } : r)));
  };

  const handleDeleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const handleUpdateReminderStatus = (id: string, status: ReminderStatus) => {
    setReminders((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        if (status === 'taken') {
          pushActivity(
            'reminder_taken',
            `${r.medicineName} ditandai sudah diminum`,
            `Jadwal pukul ${r.time} WIB selesai dicatat.`,
          );
        }
        return { ...r, status };
      }),
    );
  };

  const handleResetDemoData = () => {
    setMedicines(INITIAL_MEDICINES);
    setReminders(INITIAL_REMINDERS);
    setActivities(INITIAL_ACTIVITIES);
    setSettings(DEFAULT_SETTINGS);
  };

  const expiringCount = medicines.filter(
    (m) => getExpiryMeta(m.expiryDate, settings.expiryThresholdDays).status === 'expiring_soon',
  ).length;
  const expiredCount = medicines.filter(
    (m) => getExpiryMeta(m.expiryDate, settings.expiryThresholdDays).status === 'expired',
  ).length;

  return (
    <>
      <AppShell
        activeRoute={route}
        onNavigate={setRoute}
        userName={authUser?.name || settings.userName}
        userEmail={authUser?.email}
        isAuthenticated={!!authUser}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
        expiringCount={expiringCount}
        expiredCount={expiredCount}
      >
        {route === 'dashboard' && (
          <DashboardPage
            userName={authUser?.name || settings.userName}
            medicines={medicines}
            reminders={reminders}
            activities={activities}
            thresholdDays={settings.expiryThresholdDays}
            onNavigate={setRoute}
            onUpdateReminderStatus={handleUpdateReminderStatus}
          />
        )}
        {route === 'medicines' && (
          <MedicinesPage
            medicines={medicines}
            thresholdDays={settings.expiryThresholdDays}
            onAddMedicine={handleAddMedicine}
            onUpdateMedicine={handleUpdateMedicine}
            onDeleteMedicine={handleDeleteMedicine}
          />
        )}
        {route === 'scanner' && (
          <ScannerPage
            preferredFacingMode={settings.cameraPreference}
            onSaveMedicine={handleAddMedicine}
            onLogScanActivity={(title, desc) => pushActivity('scan', title, desc)}
          />
        )}
        {route === 'interactions' && (
          <InteractionPage
            medicines={medicines}
            onLogCheckActivity={(drugs) =>
              pushActivity(
                'interaction_check',
                `Pemeriksaan interaksi: ${drugs.slice(0, 2).join(' + ')}`,
                `Total ${drugs.length} obat diperiksa pada mode simulasi.`,
              )
            }
          />
        )}
        {route === 'schedule' && (
          <SchedulePage
            medicines={medicines}
            reminders={reminders}
            onAddReminder={handleAddReminder}
            onUpdateReminder={handleUpdateReminder}
            onDeleteReminder={handleDeleteReminder}
            onUpdateStatus={handleUpdateReminderStatus}
          />
        )}
        {route === 'expiry' && (
          <ExpiryPage
            medicines={medicines}
            thresholdDays={settings.expiryThresholdDays}
          />
        )}
        {route === 'settings' && (
          <SettingsPage
            settings={settings}
            onUpdateSettings={setSettings}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </AppShell>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setAuthUser(user);
          setSettings((prev) => ({ ...prev, userName: user.name }));
        }}
      />
    </>
  );
}

export default App;
