import type { OcrExtractionResult } from '../types/medicheck';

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

const SIMULATED_PACKAGING_SAMPLES: Array<Omit<OcrExtractionResult, 'mode' | 'isSimulated'>> = [
  {
    medicineName: 'Paracetamol',
    brand: 'Sanmol',
    activeIngredients: 'Acetaminophen 500 mg',
    strength: '500 mg',
    dosageForm: 'Tablet',
    expiryDate: '2027-11-12',
    registrationNumber: 'DBL7622205910A1',
    frequency: '3x sehari sesudah makan bila demam/nyeri',
    notes: 'Periksa kembali dosis pada kemasan fisik sebelum mengonsumsi.',
    rawOcrText:
      'SANMOL\nPARACETAMOL 500 mg\nTiap tablet mengandung Paracetamol 500 mg\nReg. No: DBL7622205910A1\nEXP: 11/2027',
    confidence: 0.92,
    unreadableFields: [],
  },
  {
    medicineName: 'Amoxicillin',
    brand: 'Amoxsan',
    activeIngredients: 'Amoxicillin Trihydrate 500 mg',
    strength: '500 mg',
    dosageForm: 'Capsule',
    expiryDate: '2027-06-30',
    registrationNumber: 'DKL8522206001A1',
    frequency: '3x sehari tiap 8 jam',
    notes: 'Antibiotik wajib sesuai resep dokter.',
    rawOcrText:
      'AMOXSAN 500\nAmoxicillin Trihydrate setara 500 mg\nKapsul\nNo. Reg: DKL8522206001A1\nEXP: 06/2027',
    confidence: 0.88,
    unreadableFields: [],
  },
  {
    medicineName: 'Tidak teridentifikasi',
    brand: '',
    activeIngredients: '',
    strength: '',
    dosageForm: 'Other',
    expiryDate: '',
    registrationNumber: '',
    frequency: '',
    notes: 'Sebagian tulisan tidak terbaca. Silakan lengkapi data secara manual.',
    rawOcrText: '... 500 [buram] ... EXP [terpotong] ...',
    confidence: 0.38,
    unreadableFields: ['Nama obat', 'Brand', 'Kandungan aktif', 'Tanggal kedaluwarsa'],
  },
];

const SIMULATED_PRESCRIPTION_SAMPLE: Omit<OcrExtractionResult, 'mode' | 'isSimulated'> = {
  medicineName: 'Omeprazole',
  brand: '',
  activeIngredients: 'Omeprazole 20 mg',
  strength: '20 mg',
  dosageForm: 'Capsule',
  expiryDate: '',
  registrationNumber: '',
  frequency: '1x sehari 30 menit sebelum sarapan',
  notes: 'Aturan penggunaan dari teks resep (simulasi). Konfirmasi dengan apoteker.',
  rawOcrText: 'R/ Omeprazole 20 mg caps No. XIV\nS 1 dd 1 cap a.c. pagi',
  confidence: 0.79,
  unreadableFields: ['Brand', 'Tanggal kedaluwarsa', 'Nomor registrasi'],
};

/**
 * Clean abstraction ready to be replaced by a backend OCR/AI API endpoint.
 * IMPORTANT: Never place third-party AI or OCR API keys in frontend code.
 */
export async function runMedicineOcr(
  _imageDataUrl: string,
  mode: 'packaging' | 'prescription',
  sampleHint?: 'paracetamol' | 'amoxicillin' | 'unreadable',
): Promise<OcrExtractionResult> {
  // Simulate processing delay for realistic UX
  await new Promise((resolve) => setTimeout(resolve, 1100));

  if (mode === 'prescription') {
    return {
      mode: 'prescription',
      ...SIMULATED_PRESCRIPTION_SAMPLE,
      isSimulated: true,
    };
  }

  let sample = SIMULATED_PACKAGING_SAMPLES[0];
  if (sampleHint === 'amoxicillin') {
    sample = SIMULATED_PACKAGING_SAMPLES[1];
  } else if (sampleHint === 'unreadable') {
    sample = SIMULATED_PACKAGING_SAMPLES[2];
  } else {
    // Deterministic pick from packaging sample list
    sample = SIMULATED_PACKAGING_SAMPLES[0];
  }

  return {
    mode: 'packaging',
    ...sample,
    isSimulated: true,
  };
}
