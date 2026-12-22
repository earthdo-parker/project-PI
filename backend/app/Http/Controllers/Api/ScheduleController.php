<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MedicationLog;
use App\Models\MedicationSchedule;
use App\Models\UserMedicine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ScheduleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $schedules = MedicationSchedule::with(['userMedicine', 'logs' => fn ($q) => $q->latest('scheduled_for')->limit(10)])
            ->where('user_id', $request->user()->id)
            ->orderByDesc('is_active')
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $schedules,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_medicine_id' => ['required', 'integer'],
            'dose' => ['required', 'string', 'max:100'],
            'frequency' => ['required', 'string', 'max:60'],
            'times_of_day' => ['required', 'array', 'min:1'],
            'times_of_day.*' => ['required', 'regex:/^\d{2}:\d{2}$/'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'is_active' => ['nullable', 'boolean'],
            'timezone' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        // Strict ownership check
        $medicine = UserMedicine::where('user_id', $request->user()->id)->find($validated['user_medicine_id']);
        if (! $medicine) {
            return response()->json([
                'success' => false,
                'message' => 'Obat tidak ditemukan atau bukan milik akun Anda.',
            ], 404);
        }

        $schedule = MedicationSchedule::create([
            ...$validated,
            'user_id' => $request->user()->id,
            'is_active' => $validated['is_active'] ?? true,
            'timezone' => $validated['timezone'] ?? 'Asia/Jakarta',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Jadwal konsumsi obat berhasil dibuat.',
            'data' => $schedule->load('userMedicine'),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $schedule = MedicationSchedule::where('user_id', $request->user()->id)->find($id);
        if (! $schedule) {
            return response()->json([
                'success' => false,
                'message' => 'Jadwal tidak ditemukan atau tidak memiliki akses.',
            ], 404);
        }

        $validated = $request->validate([
            'dose' => ['sometimes', 'string', 'max:100'],
            'frequency' => ['sometimes', 'string', 'max:60'],
            'times_of_day' => ['sometimes', 'array', 'min:1'],
            'times_of_day.*' => ['required', 'regex:/^\d{2}:\d{2}$/'],
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $schedule->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Jadwal konsumsi berhasil diperbarui.',
            'data' => $schedule->fresh('userMedicine'),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $schedule = MedicationSchedule::where('user_id', $request->user()->id)->find($id);
        if (! $schedule) {
            return response()->json([
                'success' => false,
                'message' => 'Jadwal tidak ditemukan atau tidak memiliki akses.',
            ], 404);
        }

        $schedule->delete();

        return response()->json([
            'success' => true,
            'message' => 'Jadwal konsumsi berhasil dihapus.',
        ]);
    }

    public function logStatus(Request $request, int $id): JsonResponse
    {
        $schedule = MedicationSchedule::where('user_id', $request->user()->id)->find($id);
        if (! $schedule) {
            return response()->json([
                'success' => false,
                'message' => 'Jadwal tidak ditemukan atau tidak memiliki akses.',
            ], 404);
        }

        $validated = $request->validate([
            'status' => ['required', 'in:upcoming,taken,skipped,missed'],
            'scheduled_for' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $log = MedicationLog::create([
            'user_id' => $request->user()->id,
            'medication_schedule_id' => $schedule->id,
            'scheduled_for' => $validated['scheduled_for'] ?? now(),
            'logged_at' => in_array($validated['status'], ['taken', 'skipped'], true) ? now() : null,
            'status' => $validated['status'],
            'notes' => $validated['notes'] ?? null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Status konsumsi obat berhasil dicatat.',
            'data' => $log,
        ], 201);
    }
}
