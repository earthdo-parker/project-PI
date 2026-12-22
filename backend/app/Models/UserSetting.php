<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserSetting extends Model
{
    protected $fillable = [
        'user_id',
        'expiry_threshold_days',
        'timezone',
        'notifications_enabled',
        'camera_preference',
        'fcm_token',
    ];

    protected $hidden = ['fcm_token'];

    protected function casts(): array
    {
        return [
            'notifications_enabled' => 'boolean',
            'expiry_threshold_days' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
