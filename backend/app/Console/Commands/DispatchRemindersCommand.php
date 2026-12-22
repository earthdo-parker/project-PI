<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\NotificationDispatcherService;
use Illuminate\Console\Command;

class DispatchRemindersCommand extends Command
{
    protected $signature = 'medicheck:dispatch-reminders';

    protected $description = 'Dispatch idempotent medication schedule and expiry reminders for all users.';

    public function handle(NotificationDispatcherService $dispatcher): int
    {
        $total = 0;
        User::with('settings')->chunk(100, function ($users) use ($dispatcher, &$total) {
            foreach ($users as $user) {
                $threshold = $user->settings?->expiry_threshold_days ?? 45;
                $tz = $user->settings?->timezone ?? 'Asia/Jakarta';
                $total += $dispatcher->dispatchForUser($user->id, $threshold, $tz);
            }
        });

        $this->info("Dispatched {$total} reminder/expiry notifications.");

        return self::SUCCESS;
    }
}
