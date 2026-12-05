<?php

namespace App\Http\Middleware;

use App\Models\Worker;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureWorkerAbility
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'message' => 'يرجى تسجيل الدخول أولاً.',
            ], 401);
        }

        if (! $user instanceof Worker || ! $user->tokenCan(Worker::TOKEN_ABILITY)) {
            return response()->json([
                'message' => 'غير مصرح لك بالوصول إلى بوابة الفنيين.',
            ], 403);
        }

        if ($user->trashed()) {
            $user->currentAccessToken()?->delete();

            return response()->json([
                'message' => 'تم إيقاف أو حذف هذا الحساب من قِبل الإدارة.',
            ], 403);
        }

        return $next($request);
    }
}