<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\OcrResult;
use App\Models\Prescription;
use App\Services\OcrService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class PrescriptionOcrController extends Controller
{
    public function __construct(
        private OcrService $ocrService
    ) {}

    public function uploadAndScan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            'mode' => ['nullable', 'in:packaging,prescription'],
            'sample_hint' => ['nullable', 'in:paracetamol,amoxicillin,unreadable'],
        ]);

        $file = $validated['image'];
        $mode = $validated['mode'] ?? 'packaging';

        // Store strictly on private local disk (never exposed via public URL)
        $storedPath = $file->store("private/prescriptions/{$request->user()->id}", 'local');

        $prescription = Prescription::create([
            'user_id' => $request->user()->id,
            'file_path' => $storedPath,
            'original_filename' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType() ?: 'application/octet-stream',
            'file_size_bytes' => $file->getSize(),
            'mode' => $mode,
            'status' => 'pending',
        ]);

        $absolutePath = Storage::disk('local')->path($storedPath);
        $extracted = $this->ocrService->extract($absolutePath, $mode, $validated['sample_hint'] ?? null);

        $ocrResult = OcrResult::create([
            'user_id' => $request->user()->id,
            'prescription_id' => $prescription->id,
            'matched_catalog_id' => $extracted['matched_catalog_id'],
            'engine' => $extracted['engine'],
            'is_simulated' => $extracted['is_simulated'],
            'processing_status' => $extracted['processing_status'],
            'raw_text' => $extracted['raw_text'],
            'extracted_fields' => $extracted['extracted_fields'],
            'unreadable_fields' => $extracted['unreadable_fields'],
            'confidence' => $extracted['confidence'],
            'user_confirmed' => false,
        ]);

        $prescription->update(['status' => 'processed']);

        return response()->json([
            'success' => true,
            'message' => 'Gambar berhasil diproses. Periksa hasil sebelum menyimpan ke Obat Saya.',
            'data' => [
                'prescription_id' => $prescription->id,
                'ocr_result' => $ocrResult->load('matchedCatalog'),
            ],
        ], 201);
    }

    public function downloadPrescription(Request $request, int $id)
    {
        $prescription = Prescription::where('user_id', $request->user()->id)->find($id);
        if (! $prescription || ! Storage::disk('local')->exists($prescription->file_path)) {
            return response()->json([
                'success' => false,
                'message' => 'Berkas resep tidak ditemukan atau tidak memiliki izin akses.',
            ], 404);
        }

        return response()->file(Storage::disk('local')->path($prescription->file_path), [
            'Content-Type' => $prescription->mime_type,
        ]);
    }
}
