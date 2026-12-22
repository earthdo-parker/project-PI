<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $settings = UserSetting::firstOrCreate(
            ['user_id' => $request->user()->id],
            [
                'expiry_threshold_days' => 45,
                'timezone' => 'Asia/Jakarta',
                'notifications_enabled' => false,
                'camera_preference' => 'environment',
            ]
        );

        return response()->json([
            'success' => true,
            'data' => $settings,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'expiry_threshold_days' => ['sometimes', 'integer', 'min:7', 'max:180'],
            'timezone' => ['sometimes', 'string', 'max:64'],
            'notifications_enabled' => ['sometimes', 'boolean'],
            'camera_preference' => ['sometimes', 'in:environment,user'],
            'fcm_token' => ['nullable', 'string', 'max:512'],
        ]);

        $settings = UserSetting::updateOrCreate(
            ['user_id' => $request->user()->id],
            $validated
        );

        return response()->json([
            'success' => true,
            'message' => 'Pengaturan berhasil disimpan.',
            'data' => $settings,
        ]);
    }
}
