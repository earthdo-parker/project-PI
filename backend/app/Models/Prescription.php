<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Prescription extends Model
{
    protected $fillable = [
        'user_id',
        'file_path',
        'original_filename',
        'mime_type',
        'file_size_bytes',
        'mode',
        'status',
    ];

    protected $hidden = ['file_path'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function ocrResults(): HasMany
    {
        return $this->hasMany(OcrResult::class);
    }
}
