<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Services\NotificationDispatcherService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $items = AppNotification::where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    public function dispatchNow(Request $request, NotificationDispatcherService $dispatcher): JsonResponse
    {
        $settings = $request->user()->settings;
        $count = $dispatcher->dispatchForUser(
            $request->user()->id,
            $settings?->expiry_threshold_days ?? 45,
            $settings?->timezone ?? 'Asia/Jakarta',
        );

        return response()->json([
            'success' => true,
            'message' => "{$count} notifikasi baru dibuat (bebas duplikat).",
            'data' => ['created_count' => $count],
        ]);
    }

    public function markRead(Request $request, int $id): JsonResponse
    {
        $notif = AppNotification::where('user_id', $request->user()->id)->find($id);
        if (! $notif) {
            return response()->json([
                'success' => false,
                'message' => 'Notifikasi tidak ditemukan.',
            ], 404);
        }

        $notif->update([
            'delivery_status' => 'read',
            'read_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'data' => $notif,
        ]);
    }
}
