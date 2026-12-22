<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MedicineCatalog extends Model
{
    protected $table = 'medicine_catalog';

    protected $fillable = [
        'name',
        'brand',
        'strength',
        'dosage_form',
        'category',
        'registration_number',
        'manufacturer',
        'reference_source',
        'is_verified',
        'last_verified_at',
    ];

    protected function casts(): array
    {
        return [
            'is_verified' => 'boolean',
            'last_verified_at' => 'date',
        ];
    }

    public function activeIngredients(): BelongsToMany
    {
        return $this->belongsToMany(ActiveIngredient::class, 'medicine_ingredients')
            ->withPivot('amount')
            ->withTimestamps();
    }

    public function userMedicines(): HasMany
    {
        return $this->hasMany(UserMedicine::class);
    }
}
