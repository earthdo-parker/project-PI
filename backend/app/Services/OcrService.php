<?php

namespace App\Services;

use App\Models\MedicineCatalog;
use Illuminate\Support\Facades\Http;

class OcrService
{
    public function __construct(
        private MedicineCatalogMatcherService $matcher
    ) {}

    /**
     * Run real OCR via Google Cloud Vision API when configured server-side.
     * NEVER returns hardcoded Paracetamol/Sanmol or fake confidence scores.
     */
    public function extract(string $absoluteImagePath, string $mode = 'packaging'): array
    {
        $endpoint = config('services.google_vision.endpoint');
        $apiKey = config('services.google_vision.api_key');

        if (($endpoint || $apiKey) && is_file($absoluteImagePath)) {
            return $this->runGoogleCloudVision($absoluteImagePath, $mode);
        }

        return [
            'engine' => 'google_cloud_vision',
            'is_simulated' => false,
            'processing_status' => 'unavailable',
            'raw_text' => '',
            'extracted_fields' => $this->emptyFields(),
            'unreadable_fields' => [
                'Layanan Google Cloud Vision belum dikonfigurasi di backend (.env).',
            ],
            'confidence' => null,
            'matched_catalog_id' => null,
            'catalog_status' => 'not_checked',
            'error_message' => 'Layanan OCR server (Google Cloud Vision) belum dikonfigurasi. Gunakan OCR lokal browser (Tesseract) atau isi informasi obat secara manual.',
        ];
    }

    /**
     * Parse real extracted OCR text without inventing missing medicine details.
     */
    public function parseExtractedText(string $rawText, ?float $ocrConfidence = null, string $engine = 'tesseract.js'): array
    {
        $normalized = trim($rawText);
        if ($normalized === '' || mb_strlen($normalized) < 4) {
            return [
                'engine' => $engine,
                'is_simulated' => false,
                'processing_status' => 'unreadable',
                'raw_text' => $normalized,
                'extracted_fields' => $this->emptyFields(),
                'unreadable_fields' => ['Nama obat', 'Kandungan aktif', 'Dosis', 'Tanggal kedaluwarsa', 'Nomor registrasi'],
                'confidence' => $ocrConfidence,
                'matched_catalog_id' => null,
                'catalog_status' => 'not_found',
            ];
        }

        // Registration number (Indonesian BPOM pattern: DBL/DKL/DTL/GKL/SD/SI/TI + digits/letters)
        $regNo = '';
        if (preg_match('/\b(D[BKT]L|G[BKT]L|SD|SI|TI|TR|QD|QI)\s*[0-9]{9,13}[A-Z0-9]{0,3}\b/i', $normalized, $m)) {
            $regNo = strtoupper(preg_replace('/\s+/', '', $m[0]));
        }

        // Strength (e.g., 500 mg, 20 mg, 1000 IU, 5 ml)
        $strength = '';
        if (preg_match('/\b([0-9]+(?:[.,][0-9]+)?)\s*(mg|mcg|g|ml|iu|%)\b/i', $normalized, $m)) {
            $strength = $m[1].' '.strtolower($m[2]);
        }

        // Dosage form from visible text only
        $dosageForm = 'Other';
        if (preg_match('/\b(tablet|kaplet|tab)\b/i', $normalized)) {
            $dosageForm = 'Tablet';
        } elseif (preg_match('/\b(kapsul|capsule|caps)\b/i', $normalized)) {
            $dosageForm = 'Capsule';
        } elseif (preg_match('/\b(sirup|syrup|suspensi)\b/i', $normalized)) {
            $dosageForm = 'Syrup';
        } elseif (preg_match('/\b(softgel)\b/i', $normalized)) {
            $dosageForm = 'Softgel';
        } elseif (preg_match('/\b(tetes|drops)\b/i', $normalized)) {
            $dosageForm = 'Drops';
        } elseif (preg_match('/\b(inhaler)\b/i', $normalized)) {
            $dosageForm = 'Inhaler';
        }

        // Expiry date (e.g. EXP 11/2027, ED 2027-11-12, EXP: 12-2028)
        $expiryDate = '';
        if (preg_match('/\b(?:EXP|ED|EXPIRY|KEDALUWARSA)[:.\s]*([0-9]{4}[-\/][0-9]{2}[-\/][0-9]{2}|[0-9]{2}[-\/][0-9]{4}|[0-9]{2}[-\/][0-9]{2}[-\/][0-9]{4})\b/i', $normalized, $m)) {
            $rawDate = $m[1];
            if (preg_match('/^([0-9]{4})[-\/]([0-9]{2})[-\/]([0-9]{2})$/', $rawDate, $d)) {
                $expiryDate = "{$d[1]}-{$d[2]}-{$d[3]}";
            } elseif (preg_match('/^([0-9]{2})[-\/]([0-9]{4})$/', $rawDate, $d)) {
                $expiryDate = "{$d[2]}-{$d[1]}-01";
            } elseif (preg_match('/^([0-9]{2})[-\/]([0-9]{2})[-\/]([0-9]{4})$/', $rawDate, $d)) {
                $expiryDate = "{$d[3]}-{$d[2]}-{$d[1]}";
            }
        }

        // Catalog match (strictly from real database rows, never hardcoded)
        $matched = null;
        if ($regNo !== '') {
            $matched = $this->matcher->findReliableMatch($regNo, '', null);
        }
        if (! $matched) {
            $catalogItems = MedicineCatalog::with('activeIngredients')->get();
            $lowerText = mb_strtolower($normalized);
            foreach ($catalogItems as $item) {
                $nameHit = $item->name && str_contains($lowerText, mb_strtolower($item->name));
                $brandHit = $item->brand && str_contains($lowerText, mb_strtolower($item->brand));
                if ($nameHit || $brandHit) {
                    $matched = $item;
                    break;
                }
            }
        }

        $fields = [
            'medicine_name' => $matched?->name ?? '',
            'brand' => $matched?->brand ?? '',
            'active_ingredients' => $matched
                ? $matched->activeIngredients->map(fn ($i) => trim($i->name.' '.($i->pivot->amount ?? '')))->implode(', ')
                : '',
            'strength' => $strength ?: ($matched?->strength ?? ''),
            'dosage_form' => $dosageForm !== 'Other' ? $dosageForm : ($matched?->dosage_form ?? 'Other'),
            'expiry_date' => $expiryDate,
            'registration_number' => $regNo ?: ($matched?->registration_number ?? ''),
            'frequency' => '',
        ];

        $unreadable = [];
        if ($fields['medicine_name'] === '') {
            $unreadable[] = 'Nama obat';
        }
        if ($fields['active_ingredients'] === '') {
            $unreadable[] = 'Kandungan aktif';
        }
        if ($fields['strength'] === '') {
            $unreadable[] = 'Dosis / kekuatan obat';
        }
        if ($fields['expiry_date'] === '') {
            $unreadable[] = 'Tanggal kedaluwarsa';
        }
        if ($fields['registration_number'] === '') {
            $unreadable[] = 'Nomor registrasi';
        }

        return [
            'engine' => $engine,
            'is_simulated' => false,
            'processing_status' => $matched ? 'completed' : 'partial',
            'raw_text' => $normalized,
            'extracted_fields' => $fields,
            'unreadable_fields' => $unreadable,
            'confidence' => $ocrConfidence,
            'matched_catalog_id' => $matched?->id,
            'matched_catalog' => $matched,
            'catalog_status' => $matched
                ? ($matched->is_verified ? 'verified_match' : 'catalog_suggestion')
                : 'not_found',
        ];
    }

    private function runGoogleCloudVision(string $absoluteImagePath, string $mode): array
    {
        $endpoint = config('services.google_vision.endpoint') ?: 'https://vision.googleapis.com/v1/images:annotate';
        $apiKey = config('services.google_vision.api_key');
        $url = $apiKey ? "{$endpoint}?key={$apiKey}" : $endpoint;

        try {
            $response = Http::timeout(15)->post($url, [
                'requests' => [[
                    'image' => ['content' => base64_encode((string) file_get_contents($absoluteImagePath))],
                    'features' => [['type' => $mode === 'prescription' ? 'DOCUMENT_TEXT_DETECTION' : 'TEXT_DETECTION']],
                ]],
            ]);

            if (! $response->successful()) {
                return [
                    'engine' => 'google_cloud_vision',
                    'is_simulated' => false,
                    'processing_status' => 'failed',
                    'raw_text' => '',
                    'extracted_fields' => $this->emptyFields(),
                    'unreadable_fields' => ['Gagal memanggil Google Cloud Vision API'],
                    'confidence' => null,
                    'matched_catalog_id' => null,
                    'catalog_status' => 'not_checked',
                    'error_message' => 'Gagal terhubung ke Google Cloud Vision API (HTTP '.$response->status().').',
                ];
            }

            $rawText = (string) data_get($response->json(), 'responses.0.fullTextAnnotation.text', '');

            return $this->parseExtractedText($rawText, null, 'google_cloud_vision');
        } catch (\Throwable $e) {
            return [
                'engine' => 'google_cloud_vision',
                'is_simulated' => false,
                'processing_status' => 'failed',
                'raw_text' => '',
                'extracted_fields' => $this->emptyFields(),
                'unreadable_fields' => ['Koneksi ke layanan OCR terputus'],
                'confidence' => null,
                'matched_catalog_id' => null,
                'catalog_status' => 'not_checked',
                'error_message' => 'Tidak dapat menjangkau Google Cloud Vision API saat ini.',
            ];
        }
    }

    private function emptyFields(): array
    {
        return [
            'medicine_name' => '',
            'brand' => '',
            'active_ingredients' => '',
            'strength' => '',
            'dosage_form' => 'Other',
            'expiry_date' => '',
            'registration_number' => '',
            'frequency' => '',
        ];
    }
}
