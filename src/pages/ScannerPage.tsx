import {
  Camera,
  CheckCircle2,
  Crop,
  Loader2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Upload,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Badge } from '../components/ui/Badge';
import {
  runMedicineOcr,
  validateImageDimensions,
  validateImageFile,
} from '../services/ocrService';
import { cropCenterRegion, rotateImage90 } from '../utils/imagePreprocessing';
import type {
  DosageForm,
  Medicine,
  OcrExtractionResult,
} from '../types/medicheck';

interface ScannerPageProps {
  preferredFacingMode: 'environment' | 'user';
  onSaveMedicine: (med: Omit<Medicine, 'id' | 'createdAt'>) => void;
  onLogScanActivity: (title: string, description: string) => void;
}

type ScannerStep = 'idle' | 'camera' | 'preview' | 'processing' | 'result';

const DOSAGE_FORMS: DosageForm[] = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Softgel',
  'Drops',
  'Inhaler',
  'Other',
];

export function ScannerPage({
  preferredFacingMode,
  onSaveMedicine,
  onLogScanActivity,
}: ScannerPageProps) {
  const [step, setStep] = useState<ScannerStep>('idle');
  const [scanMode, setScanMode] = useState<'packaging' | 'prescription'>('packaging');

  const [cameraError, setCameraError] = useState<string>('');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const [originalImage, setOriginalImage] = useState<string>('');
  const [capturedImage, setCapturedImage] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');
  const [ocrProgress, setOcrProgress] = useState<{ pct: number; status: string }>({
    pct: 0,
    status: 'Menyiapkan OCR...',
  });

  const [ocrResult, setOcrResult] = useState<OcrExtractionResult | null>(null);
  const [editable, setEditable] = useState({
    name: '',
    brand: '',
    activeIngredients: '',
    strength: '',
    dosageForm: 'Tablet' as DosageForm,
    expiryDate: '',
    registrationNumber: '',
    frequency: '',
    notes: '',
  });
  const [savedSuccess, setSavedSuccess] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = useCallback(
    async (deviceIdOverride?: string) => {
      setCameraError('');
      setUploadError('');
      setSavedSuccess(false);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Browser ini tidak mendukung akses kamera langsung (MediaDevices API). Pastikan menggunakan HTTPS atau localhost, atau gunakan fitur Unggah Gambar.',
        );
        return;
      }

      stopCamera();

      try {
        const videoConstraints: MediaTrackConstraints = deviceIdOverride
          ? { deviceId: { exact: deviceIdOverride } }
          : { facingMode: { ideal: preferredFacingMode } };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        streamRef.current = stream;
        setStep('camera');

        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
        setDevices(videoInputs);
        const activeTrack = stream.getVideoTracks()[0];
        const settingsDeviceId = activeTrack?.getSettings().deviceId;
        if (settingsDeviceId) setSelectedDeviceId(settingsDeviceId);

        requestAnimationFrame(() => {
          if (videoRef.current && streamRef.current) {
            videoRef.current.srcObject = streamRef.current;
            videoRef.current.play().catch(() => {});
          }
        });
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Izin kamera ditolak. Aktifkan izin kamera pada pengaturan browser Anda, atau gunakan tombol Unggah Gambar sebagai alternatif.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError(
            'Tidak ada kamera yang terdeteksi pada perangkat ini. Silakan unggah foto kemasan obat melalui Unggah Gambar.',
          );
        } else {
          setCameraError(
            'Kamera tidak dapat dibuka saat ini. Anda tetap dapat mengunggah gambar kemasan obat atau resep.',
          );
        }
        setStep('idle');
      }
    },
    [preferredFacingMode, stopCamera],
  );

  const handleCapture = async () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

    const check = await validateImageDimensions(dataUrl);
    if (!check.valid) {
      setUploadError(check.error || 'Foto belum memenuhi kualitas minimum.');
      return;
    }

    stopCamera();
    setOriginalImage(dataUrl);
    setCapturedImage(dataUrl);
    setStep('preview');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    setCameraError('');
    setSavedSuccess(false);

    const fileCheck = validateImageFile(file);
    if (!fileCheck.valid) {
      setUploadError(fileCheck.error || 'File tidak valid.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const dimCheck = await validateImageDimensions(dataUrl);
      if (!dimCheck.valid) {
        setUploadError(dimCheck.error || 'Resolusi gambar terlalu rendah.');
        return;
      }
      stopCamera();
      setOriginalImage(dataUrl);
      setCapturedImage(dataUrl);
      setStep('preview');
    };
    reader.readAsDataURL(file);
  };

  const handleProcessImage = async () => {
    if (!capturedImage) return;
    setUploadError('');
    setOcrProgress({ pct: 0, status: 'Memulai pembacaan teks gambar (OCR)...' });
    setStep('processing');

    try {
      const result = await runMedicineOcr(capturedImage, scanMode, (pct, status) => {
        setOcrProgress({ pct, status });
      });

      setOcrResult(result);
      setEditable({
        name: result.medicineName,
        brand: result.brand,
        activeIngredients: result.activeIngredients,
        strength: result.strength,
        dosageForm: result.dosageForm,
        expiryDate: result.expiryDate,
        registrationNumber: result.registrationNumber,
        frequency: result.frequency,
        notes: result.notes,
      });
      setStep('result');
      onLogScanActivity(
        `Pemindaian ${scanMode === 'packaging' ? 'kemasan' : 'resep'} (${result.engine || 'OCR'})`,
        result.medicineName
          ? `Terdeteksi dari teks asli: ${result.medicineName} ${result.strength}.`
          : 'Obat belum berhasil diidentifikasi otomatis — menunggu input manual.',
      );
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `Gagal menjalankan OCR: ${err.message}`
          : 'Gagal membaca teks gambar. Pastikan koneksi internet tersedia untuk memuat model OCR atau isi manual.',
      );
      setStep('preview');
    }
  };

  const handleRotate = async () => {
    if (!capturedImage) return;
    const rotated = await rotateImage90(capturedImage);
    setCapturedImage(rotated);
  };

  const handleCropCenter = async () => {
    if (!capturedImage) return;
    const cropped = await cropCenterRegion(capturedImage);
    setCapturedImage(cropped);
  };

  const handleRestoreOriginal = () => {
    if (!originalImage) return;
    setCapturedImage(originalImage);
  };

  const handleReset = () => {
    stopCamera();
    setOriginalImage('');
    setCapturedImage('');
    setOcrResult(null);
    setUploadError('');
    setCameraError('');
    setSavedSuccess(false);
    setStep('idle');
  };

  const handleSaveResult = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable.name.trim()) {
      setUploadError('Nama obat wajib diisi sebelum disimpan.');
      return;
    }
    if (!editable.expiryDate) {
      setUploadError('Tanggal kedaluwarsa wajib diisi sebelum disimpan.');
      return;
    }
    setUploadError('');
    onSaveMedicine({
      name: editable.name.trim(),
      brand: editable.brand.trim(),
      activeIngredients: editable.activeIngredients.trim(),
      strength: editable.strength.trim(),
      dosageForm: editable.dosageForm,
      category: scanMode === 'prescription' ? 'Resep' : 'Hasil Pindai',
      frequency: editable.frequency.trim(),
      expiryDate: editable.expiryDate,
      registrationNumber: editable.registrationNumber.trim(),
      notes: editable.notes.trim(),
      source: 'scanner',
    });
    setSavedSuccess(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#25352F]">
            Pindai Obat
          </h1>
          <p className="mt-1 text-sm text-[#68776F]">
            Ambil foto langsung menggunakan kamera perangkat atau unggah foto kemasan/resep obat.
          </p>
        </div>
        <Badge variant="safe">OCR Gambar Nyata (Tesseract.js)</Badge>
      </div>

      <AlertBanner variant="disclaimer" title="Cara Kerja OCR MediCheck">
        Sistem membaca <strong>teks asli dari gambar</strong> menggunakan OCR (bukan simulasi atau hasil statis), lalu mencocokkan teks yang terbaca dengan katalog backend MySQL bila terhubung. Jika tulisan tidak terbaca atau obat tidak ada di katalog, sistem tidak akan mengarang data — silakan periksa dan lengkapi secara manual sebelum menyimpan.
      </AlertBanner>

      {cameraError && (
        <AlertBanner variant="warning" title="Akses Kamera Tidak Tersedia">
          {cameraError}
        </AlertBanner>
      )}
      {uploadError && (
        <AlertBanner variant="danger" title="Validasi / Proses Gambar Gagal">
          {uploadError}
        </AlertBanner>
      )}

      {/* Hidden File Input with rear camera hint for mobile */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Unggah foto kemasan atau resep obat"
      />

      {step !== 'result' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Camera / Preview Area */}
          <div className="space-y-4 rounded-xl border border-[#E2EAE5] bg-white p-5 lg:col-span-8">
            {/* Scan Mode Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-[#E2EAE5] bg-[#F6FAF7] p-1">
                <button
                  type="button"
                  aria-pressed={scanMode === 'packaging'}
                  onClick={() => setScanMode('packaging')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    scanMode === 'packaging'
                      ? 'bg-white text-[#0F684A] shadow-xs'
                      : 'text-[#68776F] hover:text-[#25352F]'
                  }`}
                >
                  Kemasan Obat
                </button>
                <button
                  type="button"
                  aria-pressed={scanMode === 'prescription'}
                  onClick={() => setScanMode('prescription')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    scanMode === 'prescription'
                      ? 'bg-white text-[#0F684A] shadow-xs'
                      : 'text-[#68776F] hover:text-[#25352F]'
                  }`}
                >
                  Resep Dokter
                </button>
              </div>
              <span className="text-xs text-[#68776F]">
                Bahasa OCR: Indonesia &amp; Inggris
              </span>
            </div>

            {/* Viewport */}
            <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-[#E2EAE5] bg-[#1D2A25]">
              {step === 'idle' && (
                <div className="px-6 text-center text-white">
                  <Camera className="mx-auto mb-3 h-10 w-10 text-[#A7D7C5]" aria-hidden="true" />
                  <p className="text-base font-medium">Siap memindai obat</p>
                  <p className="mt-1 max-w-sm text-xs text-[#C7D7D0]">
                    Klik <strong>Ambil Foto</strong> untuk membuka kamera perangkat secara langsung, atau <strong>Unggah Gambar</strong> untuk memilih foto dari perangkat Anda.
                  </p>
                </div>
              )}

              {step === 'camera' && (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-dashed border-[#A7D7C5]/80" />
                  <span className="pointer-events-none absolute bottom-3 rounded-full bg-[#1D2A25]/80 px-3 py-1 text-[11px] font-medium text-[#E8F4EE]">
                    Posisikan nama &amp; dosis obat di dalam bingkai
                  </span>
                </>
              )}

              {step === 'preview' && capturedImage && (
                <img
                  src={capturedImage}
                  alt="Pratinjau foto obat yang akan dipindai"
                  className="h-full w-full object-contain bg-[#121A17]"
                />
              )}

              {step === 'processing' && (
                <div className="flex flex-col items-center gap-3 px-6 text-center text-white">
                  <Loader2 className="h-8 w-8 animate-spin text-[#A7D7C5]" />
                  <p className="text-sm font-medium">
                    Membaca teks asli dari gambar ({ocrProgress.pct}%)
                  </p>
                  <p className="text-xs text-[#C7D7D0]">{ocrProgress.status}</p>
                </div>
              )}
            </div>

            {/* Camera Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {step === 'idle' && (
                <>
                  <button
                    type="button"
                    onClick={handleRotate}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-3.5 py-2.5 text-sm font-medium text-[#25352F] hover:bg-[#F6FAF7]"
                  >
                    <RotateCw className="h-4 w-4" aria-hidden="true" />
                    <span>Putar 90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCropCenter}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-3.5 py-2.5 text-sm font-medium text-[#25352F] hover:bg-[#F6FAF7]"
                  >
                    <Crop className="h-4 w-4" aria-hidden="true" />
                    <span>Fokus Tengah</span>
                  </button>
                  {capturedImage !== originalImage && (
                    <button
                      type="button"
                      onClick={handleRestoreOriginal}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-3.5 py-2.5 text-sm font-medium text-[#516159] hover:bg-[#F6FAF7]"
                    >
                      <span>Reset Asli</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F684A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094B37] sm:flex-none"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#E2EAE5] bg-white px-4 py-2.5 text-sm font-semibold text-[#25352F] hover:bg-[#F6FAF7] sm:flex-none"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Unggah Gambar</span>
                  </button>
                </>
              )}

              {step === 'camera' && (
                <>
                  <button
                    type="button"
                    onClick={handleCapture}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F684A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#094B37] sm:flex-none"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Jepret Foto</span>
                  </button>
                  {devices.length > 1 && (
                    <select
                      aria-label="Pilih perangkat kamera"
                      value={selectedDeviceId}
                      onChange={(e) => startCamera(e.target.value)}
                      className="rounded-lg border border-[#E2EAE5] bg-white px-3 py-2 text-xs text-[#25352F]"
                    >
                      {devices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Kamera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-4 py-2.5 text-sm font-medium text-[#516159] hover:bg-[#F6FAF7]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                </>
              )}

              {step === 'preview' && (
                <>
                  <button
                    type="button"
                    onClick={handleProcessImage}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F684A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#094B37] sm:flex-none"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Gunakan Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRotate}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-3.5 py-2.5 text-sm font-medium text-[#25352F] hover:bg-[#F6FAF7]"
                  >
                    <RotateCw className="h-4 w-4" aria-hidden="true" />
                    <span>Putar 90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCropCenter}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-3.5 py-2.5 text-sm font-medium text-[#25352F] hover:bg-[#F6FAF7]"
                  >
                    <Crop className="h-4 w-4" aria-hidden="true" />
                    <span>Fokus Tengah</span>
                  </button>
                  {capturedImage !== originalImage && (
                    <button
                      type="button"
                      onClick={handleRestoreOriginal}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-3.5 py-2.5 text-sm font-medium text-[#516159] hover:bg-[#F6FAF7]"
                    >
                      <span>Reset Asli</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-4 py-2.5 text-sm font-semibold text-[#25352F] hover:bg-[#F6FAF7]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Ulangi Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-4 py-2.5 text-sm font-medium text-[#516159] hover:bg-[#F6FAF7]"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Ganti File</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium text-[#0F684A] hover:underline"
                  >
                    Batal
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Right: Guidance Panel */}
          <aside className="space-y-4 rounded-xl border border-[#E2EAE5] bg-white p-5 lg:col-span-4">
            <h2 className="font-sans text-base font-semibold text-[#25352F]">
              Panduan Kualitas Foto
            </h2>
            <ul className="space-y-2.5 text-sm text-[#516159]">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F684A]" />
                <span>Pastikan nama obat terlihat jelas dan berada di tengah bingkai.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F684A]" />
                <span>Pastikan tulisan pada kemasan tidak terpotong.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F684A]" />
                <span>Hindari pantulan cahaya lampu atau kilat langsung.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F684A]" />
                <span>Pastikan foto tajam, tidak buram, dan dosis terbaca.</span>
              </li>
            </ul>
            <div className="border-t border-[#E2EAE5] pt-4 text-xs text-[#68776F]">
              <p className="font-semibold text-[#25352F]">Format yang didukung</p>
              <p className="mt-1">JPEG, PNG, WebP · Maksimal 10 MB · Minimal 200×150 px.</p>
            </div>
          </aside>
        </div>
      ) : (
        /* Identification Result View */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-[#E2EAE5] bg-white p-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-sans text-base font-semibold text-[#25352F]">
                Foto Asli yang Dipindai
              </h2>
              {ocrResult?.confidence != null && (
                <Badge variant={ocrResult.confidence >= 0.65 ? 'safe' : 'warning'}>
                  Keyakinan OCR: {Math.round(ocrResult.confidence * 100)}%
                </Badge>
              )}
            </div>
            <div className="overflow-hidden rounded-lg border border-[#E2EAE5] bg-[#F6FAF7]">
              <img
                src={capturedImage}
                alt="Foto obat hasil pemindaian"
                className="max-h-72 w-full object-contain"
              />
            </div>
            <div className="rounded-lg border border-[#E2EAE5] bg-[#F6FAF7] p-3">
              <p className="text-xs font-semibold text-[#25352F]">
                Teks Asli Hasil OCR ({ocrResult?.engine || 'tesseract.js'})
              </p>
              <pre className="mt-1.5 max-h-48 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#516159]">
                {ocrResult?.rawOcrText || '(Tidak ada teks yang terbaca dari gambar)'}
              </pre>
            </div>
          </div>

          <form
            onSubmit={handleSaveResult}
            className="space-y-4 rounded-xl border border-[#E2EAE5] bg-white p-5 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2EAE5] pb-3">
              <div>
                <h2 className="font-sans text-lg font-semibold text-[#25352F]">
                  Verifikasi Hasil Identifikasi
                </h2>
                <p className="text-xs text-[#68776F]">
                  Periksa dan koreksi bila perlu sebelum menekan Konfirmasi &amp; Simpan ke Obat Saya.
                </p>
              </div>
              <Badge variant="neutral">Tidak Disimpan Otomatis</Badge>
            </div>

            {ocrResult && !ocrResult.medicineName && (
              <AlertBanner variant="warning" title="Obat belum berhasil diidentifikasi">
                Teks asli pada gambar belum dapat dicocokkan dengan nama obat. Silakan periksa teks OCR di panel kiri lalu lengkapi data obat secara manual, atau unggah foto yang lebih jelas.
              </AlertBanner>
            )}

            {ocrResult && ocrResult.candidateNames && ocrResult.candidateNames.length > 0 && (
              <div className="rounded-lg border border-[#E2EAE5] bg-[#F6FAF7] p-3">
                <p className="text-xs font-semibold text-[#25352F]">
                  Kandidat Nama dari Teks Asli OCR (klik untuk memilih)
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ocrResult.candidateNames.map((cand) => (
                    <button
                      key={cand}
                      type="button"
                      onClick={() => setEditable((prev) => ({ ...prev, name: cand }))}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        editable.name === cand
                          ? 'border-[#0F684A] bg-[#0F684A] text-white'
                          : 'border-[#E2EAE5] bg-white text-[#25352F] hover:border-[#A7D7C5]'
                      }`}
                    >
                      {cand}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {ocrResult?.diagnostics && (
              <details className="rounded-lg border border-[#E2EAE5] bg-white p-3 text-xs text-[#516159]">
                <summary className="cursor-pointer font-semibold text-[#25352F]">
                  Diagnosa Teknis OCR &amp; Katalog
                </summary>
                <dl className="mt-2 space-y-1">
                  <div><dt className="inline font-medium text-[#25352F]">Dimensi asli: </dt><dd className="inline">{ocrResult.diagnostics.imageDimensions}</dd></div>
                  <div><dt className="inline font-medium text-[#25352F]">Dimensi proses: </dt><dd className="inline">{ocrResult.diagnostics.resizedDimensions}</dd></div>
                  <div><dt className="inline font-medium text-[#25352F]">Tipe file: </dt><dd className="inline">{ocrResult.diagnostics.fileType}</dd></div>
                  <div><dt className="inline font-medium text-[#25352F]">Worker: </dt><dd className="inline">{ocrResult.diagnostics.workerStatus}</dd></div>
                  <div><dt className="inline font-medium text-[#25352F]">Bahasa: </dt><dd className="inline">{ocrResult.diagnostics.languageStatus}</dd></div>
                  <div><dt className="inline font-medium text-[#25352F]">Preprocessing: </dt><dd className="inline">{ocrResult.diagnostics.preprocessingStatus}</dd></div>
                  <div><dt className="inline font-medium text-[#25352F]">Pass terbaik: </dt><dd className="inline">{ocrResult.diagnostics.selectedPass}</dd></div>
                  <div><dt className="inline font-medium text-[#25352F]">Status OCR: </dt><dd className="inline">{ocrResult.diagnostics.ocrExecutionStatus}</dd></div>
                  <div><dt className="inline font-medium text-[#25352F]">Status Katalog: </dt><dd className="inline">{ocrResult.diagnostics.catalogStatusLabel}</dd></div>
                  {ocrResult.diagnostics.backendError && (
                    <div className="text-[#A42626]"><dt className="inline font-medium">Error Backend: </dt><dd className="inline">{ocrResult.diagnostics.backendError}</dd></div>
                  )}
                </dl>
              </details>
            )}

            {ocrResult && ocrResult.catalogStatus === 'backend_offline' && (
              <AlertBanner variant="info" title="Hasil OCR Lokal (Server Katalog Belum Terhubung)">
                Teks asli gambar tetap dipertahankan. Verifikasi katalog MySQL membutuhkan backend API produksi (<code>VITE_API_BASE_URL</code>). Anda dapat memeriksa dan melengkapi data obat secara manual.
              </AlertBanner>
            )}

            {ocrResult && ocrResult.catalogStatus === 'not_found' && (
              <AlertBanner variant="info" title="Obat tidak ditemukan dalam katalog">
                Anda tetap dapat menyimpan obat ini secara manual setelah memastikan seluruh informasi sesuai kemasan fisik.
              </AlertBanner>
            )}

            {ocrResult && ocrResult.catalogStatus === 'catalog_suggestion' && (
              <AlertBanner variant="info" title="Saran Pencocokan Katalog (Belum Terverifikasi BPOM Live)">
                Ditemukan kecocokan di katalog demonstrasi lokal. Pastikan kembali nama, kandungan, dan dosis sesuai kemasan.
              </AlertBanner>
            )}

            {savedSuccess && (
              <AlertBanner variant="info" title="Berhasil disimpan ke Obat Saya">
                Informasi obat telah ditambahkan setelah konfirmasi Anda.
              </AlertBanner>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-medium text-[#25352F]">
                <span>Nama Obat *</span>
                <input
                  type="text"
                  required
                  value={editable.name}
                  onChange={(e) => setEditable({ ...editable, name: e.target.value })}
                  placeholder="Isi manual jika belum terbaca"
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#25352F]">
                <span>Brand / Merek</span>
                <input
                  type="text"
                  value={editable.brand}
                  onChange={(e) => setEditable({ ...editable, brand: e.target.value })}
                  placeholder="Tidak terdeteksi"
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#25352F] sm:col-span-2">
                <span>Kandungan Aktif</span>
                <input
                  type="text"
                  value={editable.activeIngredients}
                  onChange={(e) =>
                    setEditable({ ...editable, activeIngredients: e.target.value })
                  }
                  placeholder="Contoh sesuai label kemasan"
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#25352F]">
                <span>Kekuatan Obat</span>
                <input
                  type="text"
                  value={editable.strength}
                  onChange={(e) => setEditable({ ...editable, strength: e.target.value })}
                  placeholder="Misal: 500 mg"
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#25352F]">
                <span>Bentuk Sediaan</span>
                <select
                  value={editable.dosageForm}
                  onChange={(e) =>
                    setEditable({ ...editable, dosageForm: e.target.value as DosageForm })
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
                <span>Tanggal Kedaluwarsa *</span>
                <input
                  type="date"
                  required
                  value={editable.expiryDate}
                  onChange={(e) => setEditable({ ...editable, expiryDate: e.target.value })}
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#25352F]">
                <span>No. Registrasi</span>
                <input
                  type="text"
                  value={editable.registrationNumber}
                  onChange={(e) =>
                    setEditable({ ...editable, registrationNumber: e.target.value })
                  }
                  placeholder="Opsional"
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#25352F] sm:col-span-2">
                <span>Frekuensi / Aturan Pakai</span>
                <input
                  type="text"
                  value={editable.frequency}
                  onChange={(e) => setEditable({ ...editable, frequency: e.target.value })}
                  placeholder="Contoh: 3x sehari sesudah makan"
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#25352F] sm:col-span-2">
                <span>Catatan</span>
                <textarea
                  rows={2}
                  value={editable.notes}
                  onChange={(e) => setEditable({ ...editable, notes: e.target.value })}
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E2EAE5] pt-4">
              <button
                type="submit"
                disabled={savedSuccess}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F684A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094B37] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{savedSuccess ? 'Tersimpan' : 'Konfirmasi & Simpan ke Obat Saya'}</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2EAE5] px-4 py-2.5 text-sm font-semibold text-[#25352F] hover:bg-[#F6FAF7]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Pindai Ulang</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
