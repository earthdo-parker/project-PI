import { Loader2, Plus, SearchCheck, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Badge } from '../components/ui/Badge';
import { COMMON_REFERENCE_DRUGS } from '../data/mockData';
import { checkDrugInteractions } from '../services/interactionService';
import type { InteractionResultItem, Medicine } from '../types/medicheck';

interface InteractionPageProps {
  medicines: Medicine[];
  onLogCheckActivity: (drugs: string[]) => void;
}

export function InteractionPage({
  medicines,
  onLogCheckActivity,
}: InteractionPageProps) {
  const [selected, setSelected] = useState<string[]>([
    medicines[3] ? `${medicines[3].name} ${medicines[3].strength}`.trim() : 'Ibuprofen 400 mg',
  ]);
  const [manualInput, setManualInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<InteractionResultItem[] | null>(null);
  const [error, setError] = useState('');

  const toggleDrug = (label: string) => {
    setSelected((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    );
    setResults(null);
  };

  const addManual = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualInput.trim();
    if (!cleaned) return;
    if (!selected.includes(cleaned)) {
      setSelected((prev) => [...prev, cleaned]);
      setResults(null);
    }
    setManualInput('');
  };

  const runCheck = async () => {
    if (selected.length < 2) {
      setError('Pilih atau tambahkan minimal 2 obat untuk diperiksa.');
      return;
    }
    setError('');
    setLoading(true);
    const output = await checkDrugInteractions(selected);
    setResults(output);
    setLoading(false);
    onLogCheckActivity(selected);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#25352F]">
            Cek Interaksi Obat
          </h1>
          <p className="mt-1 text-sm text-[#68776F]">
            Pilih beberapa obat dari daftar Anda atau tambahkan secara manual untuk memeriksa potensi interaksi.
          </p>
        </div>
        <Badge variant="simulated">Simulasi Demo</Badge>
      </div>

      <AlertBanner variant="disclaimer" title="Bukan Pengganti Konsultasi Medis">
        Hasil pemeriksaan ini menggunakan data <strong>simulasi demo</strong> dan bukan database klinis resmi. Kategori <em>&ldquo;No interaction found in available data&rdquo;</em> tidak menjamin kombinasi obat pasti aman. Selalu konsultasikan dengan dokter atau apoteker.
      </AlertBanner>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Selection Panel */}
        <section className="space-y-5 rounded-xl border border-[#E2EAE5] bg-white p-5 lg:col-span-5">
          <div>
            <h2 className="font-sans text-base font-semibold text-[#25352F]">
              1. Pilih dari Obat Saya
            </h2>
            <div className="mt-3 space-y-2">
              {medicines.map((m) => {
                const label = `${m.name} ${m.strength}`.trim();
                const checked = selected.includes(label);
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                      checked
                        ? 'border-[#0F684A] bg-[#EEF6F2] text-[#094B37]'
                        : 'border-[#E2EAE5] bg-white text-[#25352F] hover:bg-[#F6FAF7]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDrug(label)}
                      className="h-4 w-4 accent-[#0F684A]"
                    />
                    <span className="font-medium">{label}</span>
                    <span className="ml-auto text-xs text-[#68776F]">{m.dosageForm}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#E2EAE5] pt-4">
            <h2 className="font-sans text-base font-semibold text-[#25352F]">
              2. Tambah Obat Manual
            </h2>
            <form onSubmit={addManual} className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Misal: Warfarin 2 mg"
                aria-label="Tambah nama obat secara manual"
                className="min-w-0 flex-1 rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2EAE5] bg-white px-3 py-2 text-sm font-semibold text-[#0F684A] hover:bg-[#F6FAF7]"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah</span>
              </button>
            </form>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {COMMON_REFERENCE_DRUGS.map((ref) => (
                <button
                  key={ref}
                  type="button"
                  onClick={() => toggleDrug(ref)}
                  className="rounded-full border border-[#E2EAE5] bg-[#F6FAF7] px-2.5 py-1 text-[11px] font-medium text-[#516159] hover:border-[#A7D7C5] hover:text-[#0F684A]"
                >
                  + {ref}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Queue & Results */}
        <section className="space-y-5 rounded-xl border border-[#E2EAE5] bg-white p-5 lg:col-span-7">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-sans text-base font-semibold text-[#25352F]">
                Daftar Obat yang Diperiksa ({selected.length})
              </h2>
              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelected([]);
                    setResults(null);
                  }}
                  className="text-xs font-medium text-[#68776F] hover:text-[#A42626]"
                >
                  Kosongkan
                </button>
              )}
            </div>

            {selected.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#D3DFD8] bg-[#F6FAF7] px-4 py-5 text-sm text-[#68776F]">
                Belum ada obat dipilih. Pilih minimal 2 obat dari panel kiri.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selected.map((drug) => (
                  <span
                    key={drug}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E2EAE5] bg-[#F6FAF7] px-3 py-1 text-xs font-medium text-[#25352F]"
                  >
                    <span>{drug}</span>
                    <button
                      type="button"
                      onClick={() => toggleDrug(drug)}
                      aria-label={`Hapus ${drug}`}
                      className="text-[#68776F] hover:text-[#A42626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {error && (
              <p className="text-xs font-medium text-[#A42626]">{error}</p>
            )}

            <button
              type="button"
              onClick={runCheck}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F684A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#094B37] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <SearchCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{loading ? 'Memeriksa...' : 'Periksa Potensi Interaksi'}</span>
            </button>
          </div>

          <div className="border-t border-[#E2EAE5] pt-5">
            <h3 className="text-sm font-semibold text-[#25352F]">
              Hasil Pemeriksaan (Simulasi)
            </h3>
            {!results ? (
              <p className="mt-2 text-sm text-[#68776F]">
                Tekan tombol <strong>Check Potential Interactions</strong> untuk menampilkan perbandingan antar pasangan obat.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {results.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-xl border p-4 space-y-2 ${
                      item.category === 'potential_interaction'
                        ? 'border-[#F0BABA] bg-[#FCEEEE]/60'
                        : item.category === 'insufficient_info'
                          ? 'border-[#F4D38B] bg-[#FEF7E6]/60'
                          : 'border-[#E2EAE5] bg-[#F6FAF7]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#25352F]">
                        {item.pair[0]} + {item.pair[1]}
                      </p>
                      {item.category === 'potential_interaction' ? (
                        <Badge variant="danger">Berpotensi Berinteraksi</Badge>
                      ) : item.category === 'insufficient_info' ? (
                        <Badge variant="warning">Informasi Belum Cukup</Badge>
                      ) : (
                        <Badge variant="neutral">Tidak ditemukan pada data tersedia</Badge>
                      )}
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#25352F]">
                      {item.summary}
                    </p>
                    <p className="text-[11px] text-[#68776F]">
                      Sumber: {item.source}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
