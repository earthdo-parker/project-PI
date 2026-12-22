<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DrugInteractionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InteractionController extends Controller
{
    public function __construct(
        private DrugInteractionService $interactionService
    ) {}

    public function check(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'medicines' => ['required', 'array', 'min:2', 'max:12'],
            'medicines.*' => ['required', 'string', 'max:180'],
        ]);

        $results = $this->interactionService->checkPairs($validated['medicines']);

        return response()->json([
            'success' => true,
            'data' => $results,
            'meta' => [
                'is_demonstration' => true,
                'disclaimer' => 'Pemeriksaan interaksi ini menggunakan basis data demonstrasi terbatas dan bukan pengganti konsultasi dokter atau apoteker.',
            ],
        ]);
    }
}
