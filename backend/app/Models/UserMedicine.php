<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class UserMedicine extends Model
{
    protected $fillable = [
        'user_id',
        'medicine_catalog_id',
        'name',
        'brand',
        'active_ingredients_text',
        'strength',
        'dosage_form',
        'category',
        'frequency',
        'expiry_date',
        'registration_number',
        'notes',
        'source',
        'is_catalog_verified',
    ];

    protected function casts(): array
    {
        return [
            'expiry_date' => 'date:Y-m-d',
            'is_catalog_verified' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function catalog(): BelongsTo
    {
        return $this->belongsTo(MedicineCatalog::class, 'medicine_catalog_id');
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(MedicationSchedule::class);
    }
}
