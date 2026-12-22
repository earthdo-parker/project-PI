<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\InteractionController;
use App\Http\Controllers\Api\MedicineCatalogController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PrescriptionOcrController;
use App\Http\Controllers\Api\ScheduleController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\UserMedicineController;
use Illuminate\Support\Facades\Route;

// Public routes
Route::get('/health', fn () => response()->json([
    'success' => true,
    'service' => 'MediCheck API',
    'status' => 'ok',
    'timezone' => config('app.timezone', 'Asia/Jakarta'),
]));

Route::get('/catalog', [MedicineCatalogController::class, 'index']);
Route::post('/interactions/check', [InteractionController::class, 'check']);
Route::post('/prescriptions/match-text', [PrescriptionOcrController::class, 'matchExtractedText']);

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
});

// Protected routes (strict per-user data isolation)
Route::middleware('auth.api')->group(function () {
    Route::prefix('auth')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::delete('/account', [AuthController::class, 'deleteAccount']);
    });

    Route::apiResource('medicines', UserMedicineController::class);

    Route::post('/prescriptions/scan', [PrescriptionOcrController::class, 'uploadAndScan']);
    Route::get('/prescriptions/{id}/file', [PrescriptionOcrController::class, 'downloadPrescription']);

    Route::get('/schedules', [ScheduleController::class, 'index']);
    Route::post('/schedules', [ScheduleController::class, 'store']);
    Route::put('/schedules/{id}', [ScheduleController::class, 'update']);
    Route::delete('/schedules/{id}', [ScheduleController::class, 'destroy']);
    Route::post('/schedules/{id}/logs', [ScheduleController::class, 'logStatus']);

    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/dispatch', [NotificationController::class, 'dispatchNow']);
    Route::patch('/notifications/{id}/read', [NotificationController::class, 'markRead']);

    Route::get('/settings', [SettingsController::class, 'show']);
    Route::put('/settings', [SettingsController::class, 'update']);
});
