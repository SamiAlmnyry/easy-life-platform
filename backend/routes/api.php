<?php

use App\Http\Controllers\Api\PlatformController;
use App\Http\Controllers\Api\ProfessionController;
use App\Http\Controllers\Api\ServiceRequestController;
use App\Http\Controllers\Api\WorkerController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// نقطة البداية والصفحة الرئيسية للمنصة (US-101)
Route::get('/home', [PlatformController::class, 'home']);

// وحدة الفنيين والتوثيق (EPIC-02): /api/workers
Route::prefix('workers')->group(function () {
    Route::get('/', [WorkerController::class, 'index']);
    Route::post('/register', [WorkerController::class, 'register']);
});

// مراجعة وثائق وتوثيق الفنيين للإدارة (US-202)
Route::prefix('admin/workers')->group(function () {
    Route::get('/', [WorkerController::class, 'adminIndex']);
    Route::patch('/{worker}/verification', [WorkerController::class, 'reviewVerification']);
});

// نقاط التكامل المستقبلية لوحدات الفريق:
// - وحدة التخصصات (EPIC-01): /api/professions
// - وحدة الفنيين والتوثيق (EPIC-02): /api/workers
// - وحدة طلبات الصيانة والتقييم (EPIC-03): /api/service-requests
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