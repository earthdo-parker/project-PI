import { Eye, Pencil, Pill, Plus, Search, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import type { DosageForm, ExpiryStatus, Medicine } from '../types/medicheck';
import { formatDateId, getExpiryMeta } from '../utils/expiry';

interface MedicinesPageProps {
  medicines: Medicine[];
  thresholdDays: number;
  onAddMedicine: (med: Omit<Medicine, 'id' | 'createdAt'>) => void;
  onUpdateMedicine: (id: string, med: Omit<Medicine, 'id' | 'createdAt'>) => void;
  onDeleteMedicine: (id: string) => void;
}

const DOSAGE_FORMS: DosageForm[] = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Softgel',
  'Drops',
  'Inhaler',
  'Other',
];

const EMPTY_FORM: Omit<Medicine, 'id' | 'createdAt'> = {
  name: '',
  brand: '',
  activeIngredients: '',
  strength: '',
  dosageForm: 'Tablet',
  category: '',
  frequency: '',
  expiryDate: '',
  registrationNumber: '',
  notes: '',
  source: 'manual',
};

export function MedicinesPage({
  medicines,
  thresholdDays,
  onAddMedicine,
  onUpdateMedicine,
  onDeleteMedicine,
}: MedicinesPageProps) {
  const [search, setSearch] = useState('');
  const [formFilter, setFormFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ExpiryStatus>('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Omit<Medicine, 'id' | 'createdAt'>>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const [detailMed, setDetailMed] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) => {
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.brand.toLowerCase().includes(q) ||
        m.activeIngredients.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q);
      const matchesForm = formFilter === 'all' || m.dosageForm === formFilter;
      const meta = getExpiryMeta(m.expiryDate, thresholdDays);
      const matchesStatus = statusFilter === 'all' || meta.status === statusFilter;
      return matchesSearch && matchesForm && matchesStatus;
    });
  }, [medicines, search, formFilter, statusFilter, thresholdDays]);

  const openAdd = () => {
    setEditingId(null);
    setFormState(EMPTY_FORM);
    setFormError('');
    setFormModalOpen(true);
  };

  const openEdit = (med: Medicine) => {
    setEditingId(med.id);
    setFormState({
      name: med.name,
      brand: med.brand,
      activeIngredients: med.activeIngredients,
      strength: med.strength,
      dosageForm: med.dosageForm,
      category: med.category,
      frequency: med.frequency,
      expiryDate: med.expiryDate,
      registrationNumber: med.registrationNumber ?? '',
      notes: med.notes ?? '',
      source: med.source,
    });
    setFormError('');
    setFormModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) {
      setFormError('Nama obat wajib diisi.');
      return;
    }
    if (!formState.expiryDate) {
      setFormError('Tanggal kedaluwarsa wajib diisi.');
      return;
    }
    if (editingId) {
      onUpdateMedicine(editingId, { ...formState, name: formState.name.trim() });
    } else {
      onAddMedicine({ ...formState, name: formState.name.trim(), source: 'manual' });
    }
    setFormModalOpen(false);
  };

  const renderStatusBadge = (expiryDate: string) => {
    const meta = getExpiryMeta(expiryDate, thresholdDays);
    if (meta.status === 'expired') return <Badge variant="danger">Kedaluwarsa</Badge>;
    if (meta.status === 'expiring_soon') return <Badge variant="warning">Segera Kedaluwarsa</Badge>;
    return <Badge variant="safe">Aman</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#25352F]">
            Obat Saya
          </h1>
          <p className="mt-1 text-sm text-[#68776F]">
            Kelola daftar obat Anda, pencarian, filter bentuk sediaan, dan detail dosis.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F684A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#094B37] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/40"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Obat</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2EAE5] bg-white p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68776F]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama obat, merek, atau kandungan aktif..."
            aria-label="Cari obat"
            className="w-full rounded-lg border border-[#E2EAE5] bg-[#F6FAF7] py-2 pl-9 pr-3 text-sm text-[#25352F] placeholder:text-[#68776F] focus:border-[#0F684A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
          />
        </div>
        <div className="flex flex-wrap gap-2.5">
          <select
            aria-label="Filter bentuk sediaan"
            value={formFilter}
            onChange={(e) => setFormFilter(e.target.value)}
            className="rounded-lg border border-[#E2EAE5] bg-white px-3 py-2 text-sm text-[#25352F] focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
          >
            <option value="all">Semua Bentuk</option>
            {DOSAGE_FORMS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter status kedaluwarsa"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ExpiryStatus)}
            className="rounded-lg border border-[#E2EAE5] bg-white px-3 py-2 text-sm text-[#25352F] focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
          >
            <option value="all">Semua Status</option>
            <option value="safe">Aman</option>
            <option value="expiring_soon">Segera Kedaluwarsa</option>
            <option value="expired">Kedaluwarsa</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Pill className="h-5 w-5" />}
          title="Obat tidak ditemukan"
          description="Ubah kata kunci pencarian atau tambahkan obat baru secara manual."
          action={
            <button
              type="button"
              onClick={openAdd}
              className="rounded-lg bg-[#0F684A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094B37]"
            >
              Tambah Obat Manual
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-[#E2EAE5] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2EAE5] bg-[#F6FAF7] text-xs font-medium text-[#68776F]">
                  <tr>
                    <th className="px-5 py-3">Obat &amp; Merek</th>
                    <th className="px-4 py-3">Kandungan Aktif</th>
                    <th className="px-4 py-3">Bentuk &amp; Dosis</th>
                    <th className="px-4 py-3">Frekuensi</th>
                    <th className="px-4 py-3">Kedaluwarsa</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EAE5]">
                  {filtered.map((med) => (
                    <tr key={med.id} className="hover:bg-[#F9FCFA]">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#25352F]">{med.name}</p>
                        <p className="text-xs text-[#68776F]">
                          {med.brand || 'Tanpa merek'} · {med.category || 'Umum'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-[#516159]">
                        {med.activeIngredients || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-[#25352F]">
                        {med.dosageForm}
                        {med.strength ? ` · ${med.strength}` : ''}
                      </td>
                      <td className="px-4 py-3.5 text-[#516159]">
                        {med.frequency || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          {renderStatusBadge(med.expiryDate)}
                          <p className="text-xs text-[#68776F]">
                            {formatDateId(med.expiryDate)}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailMed(med)}
                            aria-label={`Lihat detail ${med.name}`}
                            className="rounded-md p-1.5 text-[#516159] hover:bg-[#EEF6F2] hover:text-[#0F684A]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(med)}
                            aria-label={`Edit ${med.name}`}
                            className="rounded-md p-1.5 text-[#516159] hover:bg-[#EEF6F2] hover:text-[#0F684A]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(med)}
                            aria-label={`Hapus ${med.name}`}
                            className="rounded-md p-1.5 text-[#516159] hover:bg-[#FCEEEE] hover:text-[#A42626]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filtered.map((med) => (
              <article
                key={med.id}
                className="rounded-xl border border-[#E2EAE5] bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[#25352F]">
                      {med.name}
                    </h3>
                    <p className="text-xs text-[#68776F]">
                      {med.brand || 'Tanpa merek'} · {med.dosageForm}
                      {med.strength ? ` · ${med.strength}` : ''}
                    </p>
                  </div>
                  {renderStatusBadge(med.expiryDate)}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#516159]">
                  <div>
                    <span className="block text-[#68776F]">Kandungan</span>
                    <span className="font-medium text-[#25352F]">
                      {med.activeIngredients || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#68776F]">Kedaluwarsa</span>
                    <span className="font-medium text-[#25352F]">
                      {formatDateId(med.expiryDate)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 border-t border-[#E2EAE5] pt-3">
                  <button
                    type="button"
                    onClick={() => setDetailMed(med)}
                    className="flex-1 rounded-lg border border-[#E2EAE5] py-1.5 text-xs font-medium text-[#25352F]"
                  >
                    Detail
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(med)}
                    className="flex-1 rounded-lg border border-[#E2EAE5] py-1.5 text-xs font-medium text-[#0F684A]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(med)}
                    className="rounded-lg border border-[#F0BABA] px-3 py-1.5 text-xs font-medium text-[#A42626]"
                  >
                    Hapus
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingId ? 'Edit Informasi Obat' : 'Tambah Obat Manual'}
        description="Pastikan informasi sesuai label kemasan atau anjuran dokter/apoteker."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="rounded-lg border border-[#F0BABA] bg-[#FCEEEE] px-3 py-2 text-xs font-medium text-[#A42626]">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Nama Obat *</span>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="Misal: Paracetamol"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Brand / Merek</span>
              <input
                type="text"
                value={formState.brand}
                onChange={(e) => setFormState({ ...formState, brand: e.target.value })}
                placeholder="Misal: Sanmol"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F] sm:col-span-2">
              <span>Kandungan Aktif</span>
              <input
                type="text"
                value={formState.activeIngredients}
                onChange={(e) =>
                  setFormState({ ...formState, activeIngredients: e.target.value })
                }
                placeholder="Misal: Acetaminophen 500 mg"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Kekuatan / Dosis</span>
              <input
                type="text"
                value={formState.strength}
                onChange={(e) => setFormState({ ...formState, strength: e.target.value })}
                placeholder="Misal: 500 mg"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Bentuk Sediaan</span>
              <select
                value={formState.dosageForm}
                onChange={(e) =>
                  setFormState({ ...formState, dosageForm: e.target.value as DosageForm })
                }
                className="w-full rounded-lg border border-[#E2EAE5] bg-white px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              >
                {DOSAGE_FORMS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Frekuensi Konsumsi</span>
              <input
                type="text"
                value={formState.frequency}
                onChange={(e) => setFormState({ ...formState, frequency: e.target.value })}
                placeholder="Misal: 3x sehari sesudah makan"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Tanggal Kedaluwarsa *</span>
              <input
                type="date"
                required
                value={formState.expiryDate}
                onChange={(e) => setFormState({ ...formState, expiryDate: e.target.value })}
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Kategori</span>
              <input
                type="text"
                value={formState.category}
                onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                placeholder="Misal: Analgesic / Supplement"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>No. Registrasi (opsional)</span>
              <input
                type="text"
                value={formState.registrationNumber}
                onChange={(e) =>
                  setFormState({ ...formState, registrationNumber: e.target.value })
                }
                placeholder="Misal: DBL7622205910A1"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[#25352F] sm:col-span-2">
              <span>Catatan Penggunaan</span>
              <textarea
                rows={2}
                value={formState.notes}
                onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                placeholder="Catatan tambahan sesuai kemasan atau apoteker..."
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E2EAE5] pt-4">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="rounded-lg border border-[#E2EAE5] px-4 py-2 text-sm font-semibold text-[#25352F] hover:bg-[#F6FAF7]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F684A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#094B37]"
            >
              {editingId ? 'Simpan Perubahan' : 'Tambahkan Obat'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={!!detailMed}
        onClose={() => setDetailMed(null)}
        title={detailMed ? `${detailMed.name} ${detailMed.strength}` : 'Detail Obat'}
        description={detailMed?.brand || 'Informasi tersimpan'}
      >
        {detailMed && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              {renderStatusBadge(detailMed.expiryDate)}
              <Badge variant="neutral">
                Sumber: {detailMed.source === 'scanner' ? 'Pemindai (Simulasi)' : 'Input Manual'}
              </Badge>
            </div>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-[#E2EAE5] pt-4">
              <div>
                <dt className="text-xs text-[#68776F]">Kandungan Aktif</dt>
                <dd className="font-medium text-[#25352F]">
                  {detailMed.activeIngredients || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#68776F]">Bentuk Sediaan</dt>
                <dd className="font-medium text-[#25352F]">{detailMed.dosageForm}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#68776F]">Frekuensi</dt>
                <dd className="font-medium text-[#25352F]">
                  {detailMed.frequency || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#68776F]">Tanggal Kedaluwarsa</dt>
                <dd className="font-medium text-[#25352F]">
                  {formatDateId(detailMed.expiryDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#68776F]">Kategori</dt>
                <dd className="font-medium text-[#25352F]">
                  {detailMed.category || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#68776F]">No. Registrasi</dt>
                <dd className="font-medium text-[#25352F]">
                  {detailMed.registrationNumber || '—'}
                </dd>
              </div>
            </dl>
            {detailMed.notes && (
              <div className="rounded-lg bg-[#F6FAF7] p-3 text-xs text-[#25352F]">
                <p className="font-semibold text-[#516159]">Catatan</p>
                <p className="mt-1">{detailMed.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Obat"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[#516159]">
              Hapus <strong className="text-[#25352F]">{deleteTarget.name}</strong> dari daftar My Medicines? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-[#E2EAE5] px-4 py-2 text-sm font-semibold text-[#25352F] hover:bg-[#F6FAF7]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMedicine(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="rounded-lg bg-[#C63B3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#A42626]"
              >
                Hapus Obat
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
