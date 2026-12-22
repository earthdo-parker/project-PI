<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ApiToken;
use App\Models\User;
use App\Models\UserSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'privacy_consent' => ['required', 'accepted'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'privacy_consent_at' => now(),
        ]);

        UserSetting::create([
            'user_id' => $user->id,
            'expiry_threshold_days' => 45,
            'timezone' => 'Asia/Jakarta',
            'notifications_enabled' => false,
            'camera_preference' => 'environment',
        ]);

        $plainToken = $this->issueToken($user);

        return response()->json([
            'success' => true,
            'message' => 'Akun berhasil dibuat.',
            'data' => [
                'token' => $plainToken,
                'user' => $user->only(['id', 'name', 'email', 'privacy_consent_at']),
            ],
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $validated['email'])->first();
        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Email atau kata sandi tidak sesuai.',
            ], 401);
        }

        $plainToken = $this->issueToken($user);

        return response()->json([
            'success' => true,
            'message' => 'Berhasil masuk.',
            'data' => [
                'token' => $plainToken,
                'user' => $user->only(['id', 'name', 'email', 'privacy_consent_at']),
            ],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'data' => [
                'user' => $user->only(['id', 'name', 'email', 'privacy_consent_at']),
                'settings' => $user->settings,
            ],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->attributes->get('api_token');
        if ($token instanceof ApiToken) {
            $token->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Berhasil keluar dari akun.',
        ]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'email']]);

        // Always return neutral response to prevent account enumeration
        return response()->json([
            'success' => true,
            'message' => 'Jika email terdaftar, instruksi atur ulang kata sandi telah diproses. Pengiriman email membutuhkan konfigurasi SMTP di lingkungan produksi.',
        ]);
    }

    public function deleteAccount(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->delete(); // Cascades to tokens, settings, medicines, prescriptions, schedules, logs, notifications

        return response()->json([
            'success' => true,
            'message' => 'Akun beserta seluruh data pribadi Anda telah dihapus.',
        ]);
    }

    private function issueToken(User $user): string
    {
        $plainToken = Str::random(64);
        ApiToken::create([
            'user_id' => $user->id,
            'name' => 'web-app',
            'token_hash' => hash('sha256', $plainToken),
            'expires_at' => now()->addDays(14),
        ]);

        return $plainToken;
    }
}
