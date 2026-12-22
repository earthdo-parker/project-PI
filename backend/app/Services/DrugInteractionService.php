<?php

namespace App\Services;

use App\Models\ActiveIngredient;
use App\Models\MedicineInteraction;

class DrugInteractionService
{
    /**
     * Compare every unique pair of medicine/ingredient names against stored
     * interaction records (and prepared DrugBank API integration slot).
     * Never assumes a pair is safe simply because no record exists.
     */
    public function checkPairs(array $drugLabels): array
    {
        $results = [];
        $allIngredients = ActiveIngredient::all();
        $drugBankConfigured = (bool) config('services.drugbank.api_key');

        $count = count($drugLabels);
        for ($i = 0; $i < $count; $i++) {
            for ($j = $i + 1; $j < $count; $j++) {
                $labelA = trim($drugLabels[$i]);
                $labelB = trim($drugLabels[$j]);

                $ingA = $this->resolveIngredient($allIngredients, $labelA);
                $ingB = $this->resolveIngredient($allIngredients, $labelB);

                if (! $ingA || ! $ingB) {
                    $results[] = [
                        'pair' => [$labelA, $labelB],
                        'category' => 'insufficient_info',
                        'severity_label' => null,
                        'summary' => 'Data kandungan aktif belum tersedia atau belum terverifikasi pada basis data referensi. Konsultasikan dengan dokter atau apoteker.',
                        'source' => $drugBankConfigured ? 'DrugBank API (siap dihubungkan)' : 'Referensi demonstrasi lokal terbatas',
                        'reference_date' => null,
                        'is_demonstration' => true,
                    ];
                    continue;
                }

                $pairIds = [$ingA->id, $ingB->id];
                sort($pairIds);

                $record = MedicineInteraction::with('source')
                    ->where('ingredient_a_id', $pairIds[0])
                    ->where('ingredient_b_id', $pairIds[1])
                    ->first();

                if ($record) {
                    $results[] = [
                        'pair' => [$labelA, $labelB],
                        'category' => $record->category,
                        'severity_label' => $record->severity_label,
                        'summary' => $record->summary,
                        'source' => $record->source?->name ?? 'Referensi demonstrasi',
                        'source_url' => $record->source?->url,
                        'reference_date' => $record->reference_date?->format('Y-m-d'),
                        'is_demonstration' => $record->is_demonstration,
                    ];
                } else {
                    $results[] = [
                        'pair' => [$labelA, $labelB],
                        'category' => 'no_interaction_found',
                        'severity_label' => null,
                        'summary' => 'Tidak ditemukan catatan interaksi pada data referensi yang tersedia saat ini. Hal ini TIDAK menjamin kombinasi obat pasti aman — tetap konsultasikan kepada dokter atau apoteker.',
                        'source' => 'Basis data demonstrasi MediCheck (cakupan terbatas)',
                        'reference_date' => null,
                        'is_demonstration' => true,
                    ];
                }
            }
        }

        return $results;
    }

    private function resolveIngredient($ingredients, string $label): ?ActiveIngredient
    {
        $needle = mb_strtolower($label);
        foreach ($ingredients as $ing) {
            if (str_contains($needle, mb_strtolower($ing->name))) {
                return $ing;
            }
        }

        return null;
    }
}
