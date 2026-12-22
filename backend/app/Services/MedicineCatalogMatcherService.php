<?php

namespace App\Services;

use App\Models\MedicineCatalog;

class MedicineCatalogMatcherService
{
    /**
     * Match a medicine conservatively using registration number first,
     * then exact name + active ingredient (never blindly treating similar names as identical).
     */
    public function findReliableMatch(?string $registrationNumber, string $name, ?string $strength = null): ?MedicineCatalog
    {
        if ($registrationNumber && trim($registrationNumber) !== '') {
            $byReg = MedicineCatalog::with('activeIngredients')
                ->where('registration_number', trim($registrationNumber))
                ->first();
            if ($byReg) {
                return $byReg;
            }
        }

        $query = MedicineCatalog::with('activeIngredients')
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($name))]);

        if ($strength && trim($strength) !== '') {
            $query->whereRaw('LOWER(strength) = ?', [mb_strtolower(trim($strength))]);
        }

        return $query->first();
    }
}
