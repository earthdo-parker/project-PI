<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MedicineInteraction extends Model
{
    protected $fillable = [
        'ingredient_a_id',
        'ingredient_b_id',
        'interaction_source_id',
        'category',
        'severity_label',
        'summary',
        'is_demonstration',
        'reference_date',
    ];

    protected function casts(): array
    {
        return [
            'is_demonstration' => 'boolean',
            'reference_date' => 'date:Y-m-d',
        ];
    }

    public function ingredientA(): BelongsTo
    {
        return $this->belongsTo(ActiveIngredient::class, 'ingredient_a_id');
    }

    public function ingredientB(): BelongsTo
    {
        return $this->belongsTo(ActiveIngredient::class, 'ingredient_b_id');
    }

    public function source(): BelongsTo
    {
        return $this->belongsTo(InteractionSource::class, 'interaction_source_id');
    }
}
