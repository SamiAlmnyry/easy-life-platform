<?php

use App\Http\Controllers\Api\PlatformController;
use App\Http\Controllers\Api\ProfessionController;
use App\Http\Controllers\Api\ServiceRequestController;
use App\Http\Controllers\Api\WorkerAuthController;
use App\Http\Controllers\Api\WorkerController;
use App\Http\Middleware\EnsureWorkerAbility;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// نقطة البداية والصفحة الرئيسية للمنصة (US-101)
Route::get('/home', [PlatformController::class, 'home']);

// مصادقة الفنيين وبوابة الملف المهني المحمية (US-402): /api/worker
Route::prefix('worker')->group(function () {
    Route::post('/login', [WorkerAuthController::class, 'login']);

    Route::middleware(['auth:sanctum', EnsureWorkerAbility::class])->group(function () {
        Route::get('/me', [WorkerAuthController::class, 'me']);
        Route::post('/logout', [WorkerAuthController::class, 'logout']);
        Route::match(['put', 'patch'], '/profile', [WorkerController::class, 'updateMyProfile']);
        Route::patch('/availability', [WorkerController::class, 'updateMyAvailability']);
    });
});

// وحدة الفنيين والتوثيق والملف المهني (EPIC-02 & US-402): /api/workers
Route::prefix('workers')->group(function () {
    Route::get('/', [WorkerController::class, 'index']);
    Route::post('/register', [WorkerController::class, 'register']);

    Route::middleware(['auth:sanctum', EnsureWorkerAbility::class])->group(function () {
        Route::get('/{worker}', [WorkerController::class, 'show'])->whereNumber('worker');
        Route::match(['put', 'patch'], '/{worker}/profile', [WorkerController::class, 'updateProfile'])->whereNumber('worker');
        Route::patch('/{worker}/availability', [WorkerController::class, 'updateAvailability'])->whereNumber('worker');
    });
});

// مراجعة وثائق وتوثيق وحذف حسابات الفنيين للإدارة (US-202 & US-203)
Route::prefix('admin/workers')->group(function () {
    Route::get('/', [WorkerController::class, 'adminIndex']);
    Route::patch('/{worker}/verification', [WorkerController::class, 'reviewVerification'])->whereNumber('worker');
    Route::delete('/{worker}', [WorkerController::class, 'destroy'])->whereNumber('worker');
});

// وحدة طلبات الصيانة والتقييم (EPIC-03): /api/service-requests
Route::post('/service-requests', [ServiceRequestController::class, 'store']);
Route::get('/service-requests', [ServiceRequestController::class, 'index']);
Route::get('/service-requests/{id}', [ServiceRequestController::class, 'show']);
Route::patch('/service-requests/{id}/status', [ServiceRequestController::class, 'updateStatus']);
Route::patch('/service-requests/{id}/cancel', [ServiceRequestController::class, 'cancel']);
Route::post('/service-requests/{id}/review', [ServiceRequestController::class, 'submitReview']);

// وحدة التخصصات والمهن (EPIC-01): /api/professions
Route::prefix('professions')->group(function () {
    Route::get('/', [ProfessionController::class, 'index']);
    Route::post('/', [ProfessionController::class, 'store']);
    Route::put('/{profession}', [ProfessionController::class, 'update']);
    Route::patch('/{profession}/toggle', [ProfessionController::class, 'toggleStatus']);
    Route::delete('/{profession}', [ProfessionController::class, 'destroy']);
});