<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class OcrService
{
    public function __construct(
        private MedicineCatalogMatcherService $matcher
    ) {}

    /**
     * Extract text and medicine fields.
     * Uses Google Cloud Vision API when GOOGLE_APPLICATION_CREDENTIALS or
     * GOOGLE_CLOUD_API_KEY is configured server-side. Otherwise returns
     * clearly labeled mock extraction data.
     */
    public function extract(string $absoluteImagePath, string $mode = 'packaging', ?string $sampleHint = null): array
    {
        $credentialsPath = config('services.google_vision.credentials');
        $projectId = config('services.google_vision.project_id');

        if ($credentialsPath && $projectId && is_file($credentialsPath)) {
            $visionResult = $this->tryGoogleCloudVision($absoluteImagePath);
            if ($visionResult !== null) {
                return $visionResult;
            }
        }

        return $this->mockExtraction($mode, $sampleHint);
    }

    private function tryGoogleCloudVision(string $absoluteImagePath): ?array
    {
        // Server-side integration slot: obtain OAuth token from service account JSON
        // and call https://vision.googleapis.com/v1/images:annotate.
        // Kept non-fatal so unavailable external services degrade gracefully.
        $endpoint = config('services.google_vision.endpoint');
        if (! $endpoint || ! is_file($absoluteImagePath)) {
            return null;
        }

        try {
            $response = Http::timeout(10)->post($endpoint, [
                'requests' => [[
                    'image' => ['content' => base64_encode((string) file_get_contents($absoluteImagePath))],
                    'features' => [['type' => 'DOCUMENT_TEXT_DETECTION']],
                ]],
            ]);
            if (! $response->successful()) {
                return null;
            }
            $text = (string) data_get($response->json(), 'responses.0.fullTextAnnotation.text', '');
            if ($text === '') {
                return null;
            }

            return [
                'engine' => 'google_cloud_vision',
                'is_simulated' => false,
                'processing_status' => 'completed',
                'raw_text' => $text,
                'extracted_fields' => [
                    'medicine_name' => '',
                    'brand' => '',
                    'active_ingredients' => '',
                    'strength' => '',
                    'dosage_form' => 'Other',
                    'expiry_date' => '',
                    'registration_number' => '',
                    'frequency' => '',
                ],
                'unreadable_fields' => ['Perlu verifikasi manual dari hasil OCR'],
                'confidence' => null,
                'matched_catalog_id' => null,
            ];
        } catch (\Throwable) {
            return null;
        }
    }

    private function mockExtraction(string $mode, ?string $sampleHint): array
    {
        if ($mode === 'prescription') {
            $fields = [
                'medicine_name' => 'Omeprazole',
                'brand' => '',
                'active_ingredients' => 'Omeprazole 20 mg',
                'strength' => '20 mg',
                'dosage_form' => 'Capsule',
                'expiry_date' => '',
                'registration_number' => '',
                'frequency' => '1x sehari 30 menit sebelum sarapan',
            ];
            $match = $this->matcher->findReliableMatch(null, 'Omeprazole', '20 mg');

            return [
                'engine' => 'mock',
                'is_simulated' => true,
                'processing_status' => 'partial',
                'raw_text' => "R/ Omeprazole 20 mg caps No. XIV\nS 1 dd 1 cap a.c. pagi",
                'extracted_fields' => $fields,
                'unreadable_fields' => ['Brand', 'Tanggal kedaluwarsa', 'Nomor registrasi'],
                'confidence' => 0.79,
                'matched_catalog_id' => $match?->id,
            ];
        }

        if ($sampleHint === 'unreadable') {
            return [
                'engine' => 'mock',
                'is_simulated' => true,
                'processing_status' => 'partial',
                'raw_text' => '... 500 [buram] ... EXP [terpotong] ...',
                'extracted_fields' => [
                    'medicine_name' => '',
                    'brand' => '',
                    'active_ingredients' => '',
                    'strength' => '',
                    'dosage_form' => 'Other',
                    'expiry_date' => '',
                    'registration_number' => '',
                    'frequency' => '',
                ],
                'unreadable_fields' => ['Nama obat', 'Brand', 'Kandungan aktif', 'Tanggal kedaluwarsa'],
                'confidence' => 0.38,
                'matched_catalog_id' => null,
            ];
        }

        $fields = [
            'medicine_name' => 'Paracetamol',
            'brand' => 'Sanmol',
            'active_ingredients' => 'Acetaminophen 500 mg',
            'strength' => '500 mg',
            'dosage_form' => 'Tablet',
            'expiry_date' => '2027-11-12',
            'registration_number' => 'DBL7622205910A1',
            'frequency' => '3x sehari sesudah makan bila demam/nyeri',
        ];
        $match = $this->matcher->findReliableMatch('DBL7622205910A1', 'Paracetamol', '500 mg');

        return [
            'engine' => 'mock',
            'is_simulated' => true,
            'processing_status' => 'completed',
            'raw_text' => "SANMOL\nPARACETAMOL 500 mg\nNo. Reg: DBL7622205910A1\nEXP: 11/2027",
            'extracted_fields' => $fields,
            'unreadable_fields' => [],
            'confidence' => 0.92,
            'matched_catalog_id' => $match?->id,
        ];
    }
}
