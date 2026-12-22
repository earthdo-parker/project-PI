<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OcrResult extends Model
{
    protected $fillable = [
        'user_id',
        'prescription_id',
        'matched_catalog_id',
        'engine',
        'is_simulated',
        'processing_status',
        'raw_text',
        'extracted_fields',
        'unreadable_fields',
        'confidence',
        'user_confirmed',
        'confirmed_at',
    ];

    protected function casts(): array
    {
        return [
            'is_simulated' => 'boolean',
            'user_confirmed' => 'boolean',
            'extracted_fields' => 'array',
            'unreadable_fields' => 'array',
            'confidence' => 'float',
            'confirmed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function prescription(): BelongsTo
    {
        return $this->belongsTo(Prescription::class);
    }

    public function matchedCatalog(): BelongsTo
    {
        return $this->belongsTo(MedicineCatalog::class, 'matched_catalog_id');
    }
}
