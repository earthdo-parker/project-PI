<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MedicineCatalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MedicineCatalogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $query = MedicineCatalog::with('activeIngredients')->orderBy('name');

        if ($q !== '') {
            $query->where(function ($sub) use ($q) {
                $sub->where('name', 'like', "%{$q}%")
                    ->orWhere('brand', 'like', "%{$q}%")
                    ->orWhere('registration_number', 'like', "%{$q}%");
            });
        }

        return response()->json([
            'success' => true,
            'data' => $query->limit(50)->get(),
            'meta' => [
                'bpom_dataset_url' => config('services.bpom.dataset_url'),
                'note' => 'Katalog demo lokal terpisah dari koleksi obat pribadi pengguna.',
            ],
        ]);
    }
}
