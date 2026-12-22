import { createWorker } from 'tesseract.js';
import type { DosageForm, OcrExtractionResult } from '../types/medicheck';
import { apiRequest } from './apiClient';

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
      if (img.naturalWidth < 200 || img.naturalHeight < 150) {
        resolve({
          valid: false,
          width: img.naturalWidth,
          height: img.naturalHeight,
          error:
            'Resolusi gambar terlalu rendah (minimal 200×150 piksel). Ambil ulang dengan jarak lebih jelas.',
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

function parseVisibleTextLocally(rawText: string) {
  const normalized = rawText.trim();

  // Indonesian BPOM registration number pattern (DBL/DKL/DTL/GKL/SD/SI/TI/TR)
  const regMatch = normalized.match(/\b(D[BKT]L|G[BKT]L|SD|SI|TI|TR|QD|QI)\s*[0-9]{9,13}[A-Z0-9]{0,3}\b/i);
  const registrationNumber = regMatch ? regMatch[0].replace(/\s+/g, '').toUpperCase() : '';

  // Strength pattern (e.g., 500 mg, 20 mg, 1000 IU, 5 ml)
  const strengthMatch = normalized.match(/\b([0-9]+(?:[.,][0-9]+)?)\s*(mg|mcg|g|ml|iu|%)\b/i);
  const strength = strengthMatch ? `${strengthMatch[1]} ${strengthMatch[2].toLowerCase()}` : '';

  // Dosage form strictly from visible text
  let dosageForm: DosageForm = 'Other';
  if (/\b(tablet|kaplet|tab)\b/i.test(normalized)) dosageForm = 'Tablet';
  else if (/\b(kapsul|capsule|caps)\b/i.test(normalized)) dosageForm = 'Capsule';
  else if (/\b(sirup|syrup|suspensi)\b/i.test(normalized)) dosageForm = 'Syrup';
  else if (/\b(softgel)\b/i.test(normalized)) dosageForm = 'Softgel';
  else if (/\b(tetes|drops)\b/i.test(normalized)) dosageForm = 'Drops';
  else if (/\b(inhaler)\b/i.test(normalized)) dosageForm = 'Inhaler';

  // Expiry date pattern (EXP 11/2027, ED 2027-11-12, etc.)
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

  return { registrationNumber, strength, dosageForm, expiryDate };
}

/**
 * REAL image-based OCR using Tesseract.js (reads actual pixels of the image).
 * ZERO hardcoded Paracetamol/Sanmol/Omeprazole fallback values.
 * Sends extracted text to Laravel backend (/api/prescriptions/match-text) when
 * reachable to match against the real MySQL medicine_catalog table.
 */
export async function runMedicineOcr(
  imageDataUrl: string,
  mode: 'packaging' | 'prescription',
  onProgress?: (pct: number, status: string) => void,
): Promise<OcrExtractionResult> {
  const worker = await createWorker('eng+ind', 1, {
    logger: (msg) => {
      if (onProgress && typeof msg.progress === 'number') {
        onProgress(Math.round(msg.progress * 100), msg.status || 'Memproses gambar...');
      }
    },
  });

  try {
    const { data } = await worker.recognize(imageDataUrl);
    const rawOcrText = (data.text || '').trim();
    const confidence =
      typeof data.confidence === 'number' && !Number.isNaN(data.confidence)
        ? Math.max(0, Math.min(1, data.confidence / 100))
        : null;

    const localParsed = parseVisibleTextLocally(rawOcrText);

    // Attempt real catalog matching against MySQL backend if online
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

    if (rawOcrText.length >= 4) {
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
            raw_text: rawOcrText,
            confidence,
            engine: 'tesseract.js',
          }),
        });
        backendMatch = {
          ...res.data.extracted_fields,
          catalog_status: res.data.catalog_status,
        };
      } catch {
        // Backend offline (e.g., static GitHub Pages deploy): keep ONLY real extracted fields
        backendMatch = null;
      }
    }

    const medicineName = backendMatch?.medicine_name || '';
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

    const identified = Boolean(medicineName);
    const catalogStatus = backendMatch?.catalog_status ?? 'not_found';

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
      notes: !rawOcrText
        ? 'Tidak ada teks yang terbaca dari gambar. Coba foto ulang di tempat lebih terang atau isi manual.'
        : !identified
          ? 'Obat belum berhasil diidentifikasi secara otomatis dari teks kemasan. Silakan lengkapi secara manual.'
          : '',
      rawOcrText,
      confidence,
      unreadableFields,
      isSimulated: false,
      engine: 'tesseract.js',
      catalogStatus,
    };
  } finally {
    await worker.terminate();
  }
}
