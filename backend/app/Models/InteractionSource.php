<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class InteractionSource extends Model
{
    protected $fillable = [
        'name',
        'url',
        'source_type',
        'last_reviewed_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'last_reviewed_at' => 'date:Y-m-d',
        ];
    }

    public function interactions(): HasMany
    {
        return $this->hasMany(MedicineInteraction::class);
    }
}
