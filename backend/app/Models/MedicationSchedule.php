<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MedicationSchedule extends Model
{
    protected $fillable = [
        'user_id',
        'user_medicine_id',
        'dose',
        'frequency',
        'times_of_day',
        'start_date',
        'end_date',
        'is_active',
        'timezone',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'times_of_day' => 'array',
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'is_active' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function userMedicine(): BelongsTo
    {
        return $this->belongsTo(UserMedicine::class);
    }

    public function logs(): HasMany
    {
        return $this->hasMany(MedicationLog::class);
    }
}
