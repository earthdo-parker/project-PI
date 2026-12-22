<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\MedicationSchedule;
use App\Models\UserMedicine;
use Carbon\Carbon;

class NotificationDispatcherService
{
    /**
     * Generate idempotent in-app notifications (and prepare FCM push channel)
     * for approaching medicine expirations and active medication schedules.
     */
    public function dispatchForUser(int $userId, int $expiryThresholdDays = 45, string $timezone = 'Asia/Jakarta'): int
    {
        $created = 0;
        $today = Carbon::now($timezone)->startOfDay();

        // 1. Expiry alerts
        $medicines = UserMedicine::where('user_id', $userId)->get();
        foreach ($medicines as $med) {
            $daysLeft = $today->diffInDays(Carbon::parse($med->expiry_date, $timezone)->startOfDay(), false);
            if ($daysLeft > $expiryThresholdDays) {
                continue;
            }

            $statusTag = $daysLeft < 0 ? 'expired' : 'expiring';
            $dedupeKey = "expiry:{$userId}:{$med->id}:{$statusTag}:{$today->format('Y-m-d')}";
            if (AppNotification::where('dedupe_key', $dedupeKey)->exists()) {
                continue;
            }

            AppNotification::create([
                'user_id' => $userId,
                'type' => 'expiry',
                'title' => $daysLeft < 0
                    ? "Obat kedaluwarsa: {$med->name}"
                    : "Segera kedaluwarsa: {$med->name}",
                'body' => $daysLeft < 0
                    ? "{$med->name} telah melewati tanggal kedaluwarsa. Jangan digunakan."
                    : "{$med->name} akan kedaluwarsa dalam {$daysLeft} hari.",
                'channel' => 'in_app',
                'delivery_status' => 'sent',
                'dedupe_key' => $dedupeKey,
                'scheduled_at' => now(),
                'sent_at' => now(),
            ]);
            $created++;
        }

        // 2. Active medication reminders for today
        $schedules = MedicationSchedule::with('userMedicine')
            ->where('user_id', $userId)
            ->where('is_active', true)
            ->whereDate('start_date', '<=', $today->format('Y-m-d'))
            ->get();

        foreach ($schedules as $schedule) {
            if ($schedule->end_date && $schedule->end_date->lt($today)) {
                continue;
            }
            $times = is_array($schedule->times_of_day) ? $schedule->times_of_day : [];
            foreach ($times as $timeStr) {
                $dedupeKey = "reminder:{$userId}:{$schedule->id}:{$today->format('Y-m-d')}:{$timeStr}";
                if (AppNotification::where('dedupe_key', $dedupeKey)->exists()) {
                    continue;
                }
                $medName = $schedule->userMedicine?->name ?? 'Obat';
                AppNotification::create([
                    'user_id' => $userId,
                    'type' => 'reminder',
                    'title' => "Pengingat minum obat pukul {$timeStr}",
                    'body' => "Waktunya mengonsumsi {$medName} ({$schedule->dose}).",
                    'channel' => 'in_app',
                    'delivery_status' => 'sent',
                    'dedupe_key' => $dedupeKey,
                    'scheduled_at' => Carbon::parse("{$today->format('Y-m-d')} {$timeStr}", $timezone),
                    'sent_at' => now(),
                ]);
                $created++;
            }
        }

        return $created;
    }
}
