<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\WorkerLoginRequest;
use App\Models\Worker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class WorkerAuthController extends Controller
{
    public function login(WorkerLoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();

        $worker = Worker::withTrashed()
            ->with('profession:id,name')
            ->where('phone', $credentials['phone'])
            ->first();

        if (! $worker || ! Hash::check($credentials['password'], $worker->password)) {
            return response()->json([
                'message' => 'رقم الهاتف أو كلمة المرور غير صحيحة.',
            ], 401);
        }

        if ($worker->trashed()) {
            return response()->json([
                'message' => 'تم إيقاف أو حذف هذا الحساب من قِبل الإدارة ولا يمكن تسجيل الدخول إليه.',
                'deletion_reason' => $worker->deletion_reason,
            ], 403);
        }

        $token = $worker->createToken('worker-portal', [Worker::TOKEN_ABILITY])->plainTextToken;

        return response()->json([
            'message' => 'تم تسجيل الدخول بنجاح.',
            'token' => $token,
            'token_type' => 'Bearer',
            'role' => Worker::TOKEN_ABILITY,
            'worker' => $worker,
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var Worker $worker */
        $worker = $request->user();

        return response()->json([
            'role' => Worker::TOKEN_ABILITY,
            'worker' => $worker->load('profession:id,name'),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $worker = $request->user();

        if ($worker && $worker->currentAccessToken()) {
            $worker->currentAccessToken()->delete();
        }

        return response()->json([
            'message' => 'تم تسجيل الخروج بنجاح.',
        ]);
    }
}