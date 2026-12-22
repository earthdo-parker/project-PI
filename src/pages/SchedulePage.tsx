import {
  CalendarClock,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import type {
  MedicationReminder,
  Medicine,
  ReminderStatus,
} from '../types/medicheck';

interface SchedulePageProps {
  medicines: Medicine[];
  reminders: MedicationReminder[];
  onAddReminder: (rem: Omit<MedicationReminder, 'id'>) => void;
  onUpdateReminder: (id: string, rem: Omit<MedicationReminder, 'id'>) => void;
  onDeleteReminder: (id: string) => void;
  onUpdateStatus: (id: string, status: ReminderStatus) => void;
}

const WEEK_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function SchedulePage({
  medicines,
  reminders,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
  onUpdateStatus,
}: SchedulePageProps) {
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<MedicationReminder, 'id'>>({
    medicineId: medicines[0]?.id ?? '',
    medicineName: medicines[0] ? `${medicines[0].name} ${medicines[0].strength}` : '',
    dose: '1 tablet',
    time: '08:00',
    frequency: 'Daily',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    status: 'upcoming',
    notes: '',
  });

  const sorted = [...reminders].sort((a, b) => a.time.localeCompare(b.time));

  const openAdd = () => {
    const first = medicines[0];
    setEditingId(null);
    setForm({
      medicineId: first?.id ?? '',
      medicineName: first ? `${first.name} ${first.strength}`.trim() : '',
      dose: first ? `1 ${first.dosageForm.toLowerCase()}` : '1 tablet',
      time: '08:00',
      frequency: 'Daily',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      status: 'upcoming',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (rem: MedicationReminder) => {
    setEditingId(rem.id);
    setForm({
      medicineId: rem.medicineId,
      medicineName: rem.medicineName,
      dose: rem.dose,
      time: rem.time,
      frequency: rem.frequency,
      startDate: rem.startDate,
      endDate: rem.endDate ?? '',
      status: rem.status,
      notes: rem.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.medicineName.trim()) return;
    if (editingId) {
      onUpdateReminder(editingId, form);
    } else {
      onAddReminder(form);
    }
    setModalOpen(false);
  };

  const renderStatus = (status: ReminderStatus) => {
    if (status === 'taken') return <Badge variant="taken">Sudah Diminum</Badge>;
    if (status === 'missed') return <Badge variant="danger">Terlewat</Badge>;
    return <Badge variant="upcoming">Akan Datang</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#25352F]">
            Jadwal Minum Obat
          </h1>
          <p className="mt-1 text-sm text-[#68776F]">
            Atur jam konsumsi obat harian maupun mingguan dan catat status konsumsi Anda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-[#E2EAE5] bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'daily'
                  ? 'bg-[#EEF6F2] text-[#0F684A]'
                  : 'text-[#68776F] hover:text-[#25352F]'
              }`}
            >
              Harian
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'weekly'
                  ? 'bg-[#EEF6F2] text-[#0F684A]'
                  : 'text-[#68776F] hover:text-[#25352F]'
              }`}
            >
              Mingguan
            </button>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F684A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094B37]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Jadwal</span>
          </button>
        </div>
      </div>

      <AlertBanner variant="info" title="Catatan Pengingat Browser">
        Notifikasi pada mode demo ini berjalan secara lokal di dalam aplikasi. Push notification saat browser ditutup memerlukan integrasi layanan backend/service worker.
      </AlertBanner>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="Belum ada jadwal obat"
          description="Tambahkan jadwal konsumsi pertama untuk memantau kepatuhan minum obat."
          action={
            <button
              type="button"
              onClick={openAdd}
              className="rounded-lg bg-[#0F684A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094B37]"
            >
              Tambah Jadwal
            </button>
          }
        />
      ) : viewMode === 'daily' ? (
        <div className="divide-y divide-[#E2EAE5] overflow-hidden rounded-xl border border-[#E2EAE5] bg-white">
          {sorted.map((rem) => (
            <div
              key={rem.id}
              className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4 min-w-0">
                <div className="rounded-lg border border-[#E2EAE5] bg-[#F6FAF7] px-3 py-2 text-center">
                  <p className="text-sm font-semibold tabular-nums text-[#0F684A]">
                    {rem.time}
                  </p>
                  <p className="text-[10px] text-[#68776F]">WIB</p>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-base font-semibold text-[#25352F]">
                    {rem.medicineName}
                  </p>
                  <p className="text-xs text-[#68776F]">
                    {rem.dose} · {rem.frequency} · Mulai {rem.startDate}
                    {rem.endDate ? ` s.d. ${rem.endDate}` : ''}
                  </p>
                  {rem.notes && (
                    <p className="text-xs text-[#516159]">{rem.notes}</p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {renderStatus(rem.status)}
                {rem.status !== 'taken' ? (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(rem.id, 'taken')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F684A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#094B37]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Sudah Diminum</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(rem.id, 'upcoming')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2EAE5] px-2.5 py-1.5 text-xs font-medium text-[#516159] hover:bg-[#F6FAF7]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                )}
                {rem.status === 'upcoming' && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(rem.id, 'missed')}
                    className="rounded-lg border border-[#F0BABA] px-2.5 py-1.5 text-xs font-medium text-[#A42626] hover:bg-[#FCEEEE]"
                  >
                    Terlewat
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(rem)}
                  aria-label={`Edit jadwal ${rem.medicineName}`}
                  className="rounded-md p-1.5 text-[#516159] hover:bg-[#F6FAF7] hover:text-[#0F684A]"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteReminder(rem.id)}
                  aria-label={`Hapus jadwal ${rem.medicineName}`}
                  className="rounded-md p-1.5 text-[#516159] hover:bg-[#FCEEEE] hover:text-[#A42626]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {WEEK_DAYS.map((day, idx) => {
            const items = sorted.filter((r) =>
              r.frequency === 'Weekly' ? idx === 0 : true,
            );
            return (
              <div
                key={day}
                className="rounded-xl border border-[#E2EAE5] bg-white p-3 space-y-2.5"
              >
                <p className="border-b border-[#E2EAE5] pb-2 text-xs font-semibold uppercase tracking-wide text-[#0F684A]">
                  {day}
                </p>
                {items.map((r) => (
                  <div
                    key={`${day}-${r.id}`}
                    className="rounded-lg bg-[#F6FAF7] p-2 text-xs space-y-0.5"
                  >
                    <p className="font-semibold tabular-nums text-[#25352F]">{r.time}</p>
                    <p className="truncate font-medium text-[#25352F]">{r.medicineName}</p>
                    <p className="text-[11px] text-[#68776F]">{r.dose}</p>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Jadwal Konsumsi' : 'Tambah Jadwal Konsumsi'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-medium text-[#25352F] sm:col-span-2">
              <span>Pilih Obat</span>
              <select
                value={form.medicineId}
                onChange={(e) => {
                  const found = medicines.find((m) => m.id === e.target.value);
                  setForm({
                    ...form,
                    medicineId: e.target.value,
                    medicineName: found
                      ? `${found.name} ${found.strength}`.trim()
                      : form.medicineName,
                  });
                }}
                className="w-full rounded-lg border border-[#E2EAE5] bg-white px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              >
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.strength} ({m.dosageForm})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Dosis</span>
              <input
                type="text"
                required
                value={form.dose}
                onChange={(e) => setForm({ ...form, dose: e.target.value })}
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Jam Konsumsi *</span>
              <input
                type="time"
                required
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Frekuensi</span>
              <select
                value={form.frequency}
                onChange={(e) =>
                  setForm({
                    ...form,
                    frequency: e.target.value as MedicationReminder['frequency'],
                  })
                }
                className="w-full rounded-lg border border-[#E2EAE5] bg-white px-3 py-2 text-sm"
              >
                <option value="Daily">Setiap Hari</option>
                <option value="Every 8 hours">Setiap 8 Jam</option>
                <option value="Every 12 hours">Setiap 12 Jam</option>
                <option value="Weekly">Mingguan</option>
                <option value="As needed">Bila Perlu</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Tanggal Mulai *</span>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Tanggal Berakhir (opsional)</span>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F] sm:col-span-2">
              <span>Catatan</span>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Misal: Sesudah makan"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E2EAE5] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#E2EAE5] px-4 py-2 text-sm font-semibold text-[#25352F]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F684A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094B37]"
            >
              Simpan Jadwal
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
