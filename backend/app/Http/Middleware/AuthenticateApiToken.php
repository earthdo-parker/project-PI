<?php

namespace App\Http\Middleware;

use App\Models\ApiToken;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateApiToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $plainToken = $request->bearerToken();
        if (! $plainToken) {
            return response()->json([
                'success' => false,
                'message' => 'Akses ditolak. Silakan masuk terlebih dahulu.',
            ], 401);
        }

        $tokenHash = hash('sha256', $plainToken);
        $record = ApiToken::with('user')->where('token_hash', $tokenHash)->first();

        if (! $record || ! $record->user || ($record->expires_at && $record->expires_at->isPast())) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi login tidak valid atau telah berakhir. Silakan masuk kembali.',
            ], 401);
        }

        $record->forceFill(['last_used_at' => now()])->save();
        $request->setUserResolver(fn () => $record->user);
        $request->attributes->set('api_token', $record);

        return $next($request);
    }
}
