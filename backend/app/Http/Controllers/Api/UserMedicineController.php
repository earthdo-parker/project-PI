<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserMedicine;
use App\Services\MedicineCatalogMatcherService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserMedicineController extends Controller
{
    public function __construct(
        private MedicineCatalogMatcherService $matcher
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = UserMedicine::with('catalog')
            ->where('user_id', $request->user()->id)
            ->orderByDesc('created_at');

        if ($q = trim((string) $request->query('q', ''))) {
            $query->where(function ($sub) use ($q) {
                $sub->where('name', 'like', "%{$q}%")
                    ->orWhere('brand', 'like', "%{$q}%")
                    ->orWhere('active_ingredients_text', 'like', "%{$q}%");
            });
        }

        if ($form = $request->query('dosage_form')) {
            $query->where('dosage_form', $form);
        }

        return response()->json([
            'success' => true,
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $this->validatePayload($request);
        $match = $this->matcher->findReliableMatch(
            $validated['registration_number'] ?? null,
            $validated['name'],
            $validated['strength'] ?? null
        );

        $medicine = UserMedicine::create([
            ...$validated,
            'user_id' => $request->user()->id,
            'medicine_catalog_id' => $match?->id,
            'is_catalog_verified' => (bool) ($match?->is_verified ?? false),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Obat berhasil ditambahkan ke daftar Anda.',
            'data' => $medicine->load('catalog'),
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $medicine = UserMedicine::with('catalog')
            ->where('user_id', $request->user()->id)
            ->find($id);

        if (! $medicine) {
            return response()->json([
                'success' => false,
                'message' => 'Data obat tidak ditemukan atau tidak memiliki akses.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $medicine,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $medicine = UserMedicine::where('user_id', $request->user()->id)->find($id);
        if (! $medicine) {
            return response()->json([
                'success' => false,
                'message' => 'Data obat tidak ditemukan atau tidak memiliki akses.',
            ], 404);
        }

        $validated = $this->validatePayload($request);
        $match = $this->matcher->findReliableMatch(
            $validated['registration_number'] ?? null,
            $validated['name'],
            $validated['strength'] ?? null
        );

        $medicine->update([
            ...$validated,
            'medicine_catalog_id' => $match?->id,
            'is_catalog_verified' => (bool) ($match?->is_verified ?? false),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Informasi obat berhasil diperbarui.',
            'data' => $medicine->fresh('catalog'),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $medicine = UserMedicine::where('user_id', $request->user()->id)->find($id);
        if (! $medicine) {
            return response()->json([
                'success' => false,
                'message' => 'Data obat tidak ditemukan atau tidak memiliki akses.',
            ], 404);
        }

        $medicine->delete();

        return response()->json([
            'success' => true,
            'message' => 'Obat berhasil dihapus dari daftar Anda.',
        ]);
    }

    private function validatePayload(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'brand' => ['nullable', 'string', 'max:180'],
            'active_ingredients_text' => ['nullable', 'string', 'max:500'],
            'strength' => ['nullable', 'string', 'max:80'],
            'dosage_form' => ['required', 'string', 'max:60'],
            'category' => ['nullable', 'string', 'max:100'],
            'frequency' => ['nullable', 'string', 'max:180'],
            'expiry_date' => ['required', 'date'],
            'registration_number' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'source' => ['nullable', 'in:manual,scanner'],
        ]);
    }
}
