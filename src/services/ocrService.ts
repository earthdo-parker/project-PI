import { createWorker, PSM } from 'tesseract.js';
import type { DosageForm, OcrDiagnostics, OcrExtractionResult } from '../types/medicheck';
import { preprocessImageForOcr, rotateImage90 } from '../utils/imagePreprocessing';
import { apiRequest, isBackendConfigured } from './apiClient';

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
  width?: number;
  height?: number;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateImageFile(file: File): ImageValidationResult {
  if (!file || file.size === 0) {
    return { valid: false, error: 'File gambar kosong atau tidak terbaca.' };
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Format file tidak didukung. Gunakan JPEG, PNG, atau WebP.',
    };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Ukuran file terlalu besar (maksimal 10 MB).',
    };
  }
  return { valid: true };
}

export async function validateImageDimensions(dataUrl: string): Promise<ImageValidationResult> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth < 160 || img.naturalHeight < 120) {
        resolve({
          valid: false,
          width: img.naturalWidth,
          height: img.naturalHeight,
          error:
            'Resolusi gambar terlalu rendah (minimal 160×120 piksel). Ambil ulang dengan jarak lebih jelas.',
        });
        return;
      }
      resolve({ valid: true, width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      resolve({ valid: false, error: 'Gambar tidak dapat dimuat untuk validasi.' });
    };
    img.src = dataUrl;
  });
}

const PACKAGING_STOPWORDS = new Set([
  'komposisi', 'indikasi', 'dosis', 'aturan', 'pakai', 'peringatan', 'perhatian',
  'efek', 'samping', 'kontraindikasi', 'simpan', 'tempat', 'sejuk', 'kering',
  'jauhkan', 'jangkauan', 'anak', 'produksi', 'diproduksi', 'oleh', 'tablet',
  'kaplet', 'kapsul', 'sirup', 'suspensi', 'kunyah', 'strip', 'blister', 'botol',
  'mengandung', 'tiap', 'setiap', 'bila', 'perlu', 'sehari', 'sesudah', 'sebelum',
  'makan', 'batch', 'exp', 'expiry', 'mfg', 'het', 'reg', 'pom', 'bpom', 'pt',
  'farma', 'obat', 'bebas', 'terbatas', 'keras', 'untuk', 'yang', 'dan', 'atau',
  'dalam', 'dari', 'pada', 'dengan', 'adalah', 'indonesia', 'jakarta', 'bandung',
  'surabaya', 'tidak', 'boleh', 'harus', 'resep', 'dokter', 'apoteker', 'isi',
  'netto', 'berat', 'bersih', 'no', 'nomor', 'baca', 'brosur', 'terlebih', 'dahulu',
]);

/**
 * Extract plausible medicine / brand names directly from REAL OCR text lines.
 * ZERO hardcoded medicine names or sample lists!
 */
export function extractCandidateNames(rawText: string): string[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/[^A-Za-z0-9\s\-+/.]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3 && l.length <= 42);

  const scored: Array<{ text: string; score: number }> = [];
  const seen = new Set<string>();

  for (const line of lines) {
    // Skip lines that are just dates, codes, or numbers
    if (/^[\d\s\-/:.,%]+$/.test(line)) continue;
    if (/^(exp|ed|mfg|batch|het|reg|no\.?\s*reg)/i.test(line)) continue;

    const words = line.split(/\s+/).filter(Boolean);
    const meaningfulWords = words.filter(
      (w) =>
        w.length >= 3 &&
        !/^\d+$/.test(w) &&
        !PACKAGING_STOPWORDS.has(w.toLowerCase()),
    );
    if (meaningfulWords.length === 0) continue;

    let score = 0;
    // Prefer short, prominent brand-style lines (1–3 words)
    if (words.length <= 3) score += 3;
    // Prefer uppercase or Title Case packaging headers
    if (/^[A-Z][A-Z0-9\-+\s]{2,}$/.test(line)) score += 4;
    if (meaningfulWords.some((w) => w.length >= 5)) score += 2;
    // Penalize dosage-only words
    if (/\b(mg|mcg|ml|iu|gram)\b/i.test(line)) score += 1;

    const candidate = meaningfulWords.slice(0, 3).join(' ').trim();
    const key = candidate.toLowerCase();
    if (candidate.length >= 3 && !seen.has(key)) {
      seen.add(key);
      scored.push({ text: candidate, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((s) => s.text);
}

function parseVisibleTextLocally(rawText: string) {
  const normalized = rawText.replace(/[ \t]+/g, ' ').trim();

  // BPOM registration number pattern (DBL/DKL/DTL/GKL/SD/SI/TI/TR)
  const regMatch = normalized.match(
    /\b(D[BKT]L|G[BKT]L|SD|SI|TI|TR|QD|QI)\s*[0-9]{9,13}[A-Z0-9]{0,3}\b/i,
  );
  const registrationNumber = regMatch ? regMatch[0].replace(/\s+/g, '').toUpperCase() : '';

  // Strength pattern (e.g., 500 mg, 200 mg, 1000 IU, 5 ml)
  const strengthMatch = normalized.match(
    /\b([0-9]+(?:[.,][0-9]+)?)\s*(mg|mcg|g|ml|iu|%)\b/i,
  );
  const strength = strengthMatch ? `${strengthMatch[1]} ${strengthMatch[2].toLowerCase()}` : '';

  // Dosage form strictly from visible text
  let dosageForm: DosageForm = 'Other';
  if (/\b(tablet|kaplet|tab)\b/i.test(normalized)) dosageForm = 'Tablet';
  else if (/\b(kapsul|capsule|caps)\b/i.test(normalized)) dosageForm = 'Capsule';
  else if (/\b(sirup|syrup|suspensi)\b/i.test(normalized)) dosageForm = 'Syrup';
  else if (/\b(softgel)\b/i.test(normalized)) dosageForm = 'Softgel';
  else if (/\b(tetes|drops)\b/i.test(normalized)) dosageForm = 'Drops';
  else if (/\b(inhaler)\b/i.test(normalized)) dosageForm = 'Inhaler';

  // Expiry date pattern
  let expiryDate = '';
  const expMatch = normalized.match(
    /\b(?:EXP|ED|EXPIRY|KEDALUWARSA)[:.\s]*([0-9]{4}[-/][0-9]{2}[-/][0-9]{2}|[0-9]{2}[-/][0-9]{4}|[0-9]{2}[-/][0-9]{2}[-/][0-9]{4})\b/i,
  );
  if (expMatch) {
    const raw = expMatch[1];
    if (/^[0-9]{4}[-/][0-9]{2}[-/][0-9]{2}$/.test(raw)) {
      expiryDate = raw.replace(/\//g, '-');
    } else if (/^([0-9]{2})[-/]([0-9]{4})$/.test(raw)) {
      const m = raw.match(/^([0-9]{2})[-/]([0-9]{4})$/);
      if (m) expiryDate = `${m[2]}-${m[1]}-01`;
    } else if (/^([0-9]{2})[-/]([0-9]{2})[-/]([0-9]{4})$/.test(raw)) {
      const m = raw.match(/^([0-9]{2})[-/]([0-9]{2})[-/]([0-9]{4})$/);
      if (m) expiryDate = `${m[3]}-${m[2]}-${m[1]}`;
    }
  }

  return {
    registrationNumber,
    strength,
    dosageForm,
    expiryDate,
    candidates: extractCandidateNames(rawText),
  };
}

function scoreOcrPass(text: string, confidence: number): number {
  const words = text.match(/[A-Za-z]{4,}/g) || [];
  const alnumCount = (text.match(/[A-Za-z0-9]/g) || []).length;
  // Reward actual 4+ letter words heavily over short garbage fragments like "ui", "Tm", "wy"
  return (words.length * 10 + alnumCount * 0.4) * (0.35 + confidence / 100);
}

/**
 * Multi-pass real OCR pipeline with image preprocessing & diagnostics.
 * STRICTLY separates OCR text extraction from backend catalog matching.
 * ZERO hardcoded Paracetamol/Sanmol/Omeprazole fallback values.
 */
export async function runMedicineOcr(
  imageDataUrl: string,
  mode: 'packaging' | 'prescription',
  onProgress?: (pct: number, status: string) => void,
): Promise<OcrExtractionResult> {
  const diagnostics: OcrDiagnostics = {
    imageDimensions: '—',
    resizedDimensions: '—',
    fileType: '—',
    workerStatus: 'Belum dimulai',
    languageStatus: 'Belum dimuat',
    preprocessingStatus: 'Belum dijalankan',
    selectedPass: '—',
    ocrExecutionStatus: 'Belum dijalankan',
    catalogStatusLabel: 'Belum diperiksa',
  };

  // Step 1: Preprocessing
  onProgress?.(8, 'Menyiapkan & meningkatkan kontras gambar...');
  const pre = await preprocessImageForOcr(imageDataUrl);
  diagnostics.imageDimensions = `${pre.width}×${pre.height} px`;
  diagnostics.resizedDimensions = `${pre.resizedWidth}×${pre.resizedHeight} px`;
  diagnostics.fileType = pre.fileType;
  diagnostics.preprocessingStatus = 'Selesai (grayscale, contrast stretch, sharpening, binary fallback)';

  // Step 2: Initialize Tesseract.js worker (try eng+ind, fallback cleanly to eng)
  onProgress?.(18, 'Memulai engine OCR (Tesseract.js)...');
  let activeLang = 'eng+ind';
  let worker: Awaited<ReturnType<typeof createWorker>>;

  try {
    worker = await createWorker(activeLang, 1, {
      logger: (msg) => {
        if (onProgress && typeof msg.progress === 'number') {
          const pct = Math.min(92, Math.round(20 + msg.progress * 70));
          onProgress(pct, msg.status || 'Membaca teks pada gambar...');
        }
      },
    });
    diagnostics.workerStatus = 'Berhasil diinisialisasi';
    diagnostics.languageStatus = 'eng+ind berhasil dimuat';
  } catch {
    activeLang = 'eng';
    worker = await createWorker(activeLang, 1, {
      logger: (msg) => {
        if (onProgress && typeof msg.progress === 'number') {
          const pct = Math.min(92, Math.round(20 + msg.progress * 70));
          onProgress(pct, msg.status || 'Membaca teks pada gambar...');
        }
      },
    });
    diagnostics.workerStatus = 'Berhasil diinisialisasi';
    diagnostics.languageStatus = 'Fallback ke eng (traineddata ind gagal dimuat)';
  }

  try {
    await worker.setParameters({
      tessedit_pageseg_mode:
        mode === 'prescription' ? PSM.SINGLE_BLOCK : PSM.SPARSE_TEXT,
    });

    // Pass 1: Enhanced grayscale (gentle preprocessing)
    onProgress?.(45, 'Analisis teks (pass 1: kontras ditingkatkan)...');
    const pass1 = await worker.recognize(pre.enhancedDataUrl);
    let bestText = (pass1.data.text || '').trim();
    let bestConf = typeof pass1.data.confidence === 'number' ? pass1.data.confidence : 0;
    let bestScore = scoreOcrPass(bestText, bestConf);
    let selectedPass = 'enhanced-grayscale';

    // Pass 2: Original resized image (preserves colored brands like PROMAG red/white)
    if (bestConf < 60 || bestText.length < 10) {
      onProgress?.(68, 'Analisis teks (pass 2: gambar asli)...');
      const pass2 = await worker.recognize(pre.originalDataUrl);
      const t2 = (pass2.data.text || '').trim();
      const c2 = typeof pass2.data.confidence === 'number' ? pass2.data.confidence : 0;
      const s2 = scoreOcrPass(t2, c2);
      if (s2 > bestScore) {
        bestText = t2;
        bestConf = c2;
        bestScore = s2;
        selectedPass = 'original';
      }
    }

    // Pass 3: Color-separated inverted image (turns white text on green/red/blue glossy strips like PROMAG into dark-on-white!)
    if (bestConf < 65 || (bestText.match(/[A-Za-z]{4,}/g) || []).length < 2) {
      onProgress?.(68, 'Analisis teks (pass 3: pemisahan warna teks putih)...');
      const pass3 = await worker.recognize(pre.colorSeparatedDataUrl);
      const t3 = (pass3.data.text || '').trim();
      const c3 = typeof pass3.data.confidence === 'number' ? pass3.data.confidence : 0;
      const s3 = scoreOcrPass(t3, c3);
      if (s3 > bestScore) {
        bestText = t3;
        bestConf = c3;
        bestScore = s3;
        selectedPass = 'white-text-color-separated';
      }
    }

    // Pass 4: Auto-rotate 90° clockwise for vertically printed logos like PROMAG / TOLAK ANGIN
    if (bestConf < 62 || (bestText.match(/[A-Za-z]{5,}/g) || []).length < 1) {
      onProgress?.(82, 'Analisis teks (pass 4: deteksi orientasi vertikal 90°)...');
      const rot90 = await rotateImage90(pre.colorSeparatedDataUrl);
      const pass4 = await worker.recognize(rot90);
      const t4 = (pass4.data.text || '').trim();
      const c4 = typeof pass4.data.confidence === 'number' ? pass4.data.confidence : 0;
      const s4 = scoreOcrPass(t4, c4);
      if (s4 > bestScore) {
        bestText = t4;
        bestConf = c4;
        bestScore = s4;
        selectedPass = 'rotated-90-color-separated';
      }
    }

    // Pass 5: High-contrast binary fallback
    if (bestConf < 55 || bestText.length < 8) {
      onProgress?.(90, 'Analisis teks (pass 5: kontras tinggi)...');
      const pass5 = await worker.recognize(pre.binaryDataUrl);
      const t5 = (pass5.data.text || '').trim();
      const c5 = typeof pass5.data.confidence === 'number' ? pass5.data.confidence : 0;
      const s5 = scoreOcrPass(t5, c5);
      if (s5 > bestScore) {
        bestText = t5;
        bestConf = c5;
        bestScore = s5;
        selectedPass = 'binary-high-contrast';
      }
    }

    diagnostics.selectedPass = selectedPass;
    diagnostics.ocrExecutionStatus = bestText.length > 0 ? 'Selesai (teks ditemukan)' : 'Selesai (tidak ada teks terbaca)';

    const confidence =
      bestText.length > 0 && !Number.isNaN(bestConf)
        ? Math.max(0, Math.min(1, bestConf / 100))
        : null;

    // Step 3: Parse visible OCR text & extract candidate names (NEVER hardcoded!)
    const localParsed = parseVisibleTextLocally(bestText);

    // Step 4: Separate backend catalog matching (only if backend URL is configured!)
    let catalogStatus: OcrExtractionResult['catalogStatus'] = 'backend_offline';
    let backendMatch: {
      medicine_name: string;
      brand: string;
      active_ingredients: string;
      strength: string;
      dosage_form: DosageForm;
      expiry_date: string;
      registration_number: string;
      catalog_status: 'verified_match' | 'catalog_suggestion' | 'not_found';
    } | null = null;

    if (!isBackendConfigured()) {
      catalogStatus = 'backend_offline';
      diagnostics.catalogStatusLabel = 'Backend API produksi belum dikonfigurasi (VITE_API_BASE_URL kosong)';
    } else if (bestText.length >= 4) {
      onProgress?.(94, 'Mencocokkan teks dengan katalog database...');
      try {
        const res = await apiRequest<{
          extracted_fields: {
            medicine_name: string;
            brand: string;
            active_ingredients: string;
            strength: string;
            dosage_form: DosageForm;
            expiry_date: string;
            registration_number: string;
          };
          catalog_status: 'verified_match' | 'catalog_suggestion' | 'not_found';
        }>('/prescriptions/match-text', {
          method: 'POST',
          body: JSON.stringify({
            raw_text: bestText,
            confidence,
            engine: `tesseract.js (${activeLang})`,
          }),
        });
        backendMatch = {
          ...res.data.extracted_fields,
          catalog_status: res.data.catalog_status,
        };
        catalogStatus = res.data.catalog_status;
        diagnostics.catalogStatusLabel =
          catalogStatus === 'verified_match'
            ? 'Cocok & terverifikasi di katalog'
            : catalogStatus === 'catalog_suggestion'
              ? 'Saran kecocokan dari katalog lokal'
              : 'Obat tidak ditemukan dalam katalog';
      } catch (err) {
        catalogStatus = 'backend_offline';
        diagnostics.backendError = err instanceof Error ? err.message : 'Gagal terhubung ke backend.';
        diagnostics.catalogStatusLabel = 'Gagal menghubungi server katalog (hasil OCR tetap disimpan)';
      }
    }

    // Avoid auto-filling short OCR garbage fragments (e.g. "Aga", "ui") when confidence is low
    const reliableCandidates =
      confidence !== null && confidence < 0.48
        ? localParsed.candidates.filter((c) => c.length >= 5)
        : localParsed.candidates;
    const fallbackCandidate = reliableCandidates[0] || '';
    const medicineName = backendMatch?.medicine_name || fallbackCandidate;
    const brand = backendMatch?.brand || '';
    const activeIngredients = backendMatch?.active_ingredients || '';
    const strength = backendMatch?.strength || localParsed.strength;
    const dosageForm =
      localParsed.dosageForm !== 'Other'
        ? localParsed.dosageForm
        : backendMatch?.dosage_form || 'Other';
    const expiryDate = backendMatch?.expiry_date || localParsed.expiryDate;
    const registrationNumber =
      backendMatch?.registration_number || localParsed.registrationNumber;

    const unreadableFields: string[] = [];
    if (!medicineName) unreadableFields.push('Nama obat');
    if (!brand) unreadableFields.push('Brand / Merek');
    if (!activeIngredients) unreadableFields.push('Kandungan aktif');
    if (!strength) unreadableFields.push('Kekuatan / dosis');
    if (!expiryDate) unreadableFields.push('Tanggal kedaluwarsa');
    if (!registrationNumber) unreadableFields.push('Nomor registrasi');

    onProgress?.(100, 'Selesai');

    return {
      mode,
      medicineName,
      brand,
      activeIngredients,
      strength,
      dosageForm,
      expiryDate,
      registrationNumber,
      frequency: '',
      notes: !bestText
        ? 'Tidak ada teks yang terbaca dari gambar. Coba foto ulang di tempat lebih terang atau isi manual.'
        : !medicineName
          ? 'Obat belum berhasil diidentifikasi secara otomatis dari teks kemasan. Silakan lengkapi secara manual.'
          : '',
      rawOcrText: bestText,
      confidence,
      unreadableFields,
      isSimulated: false,
      engine: `tesseract.js (${activeLang})`,
      catalogStatus,
      candidateNames: localParsed.candidates,
      diagnostics,
    };
  } finally {
    await worker.terminate();
  }
}
