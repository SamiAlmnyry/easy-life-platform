<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminAbility
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->tokenCan('admin')) {
            return response()->json([
                'success' => false,
                'message' => 'غير مصرح لك بالوصول إلى صلاحيات الإدارة.',
            ], 403);
        }

        return $next($request);
    }
}