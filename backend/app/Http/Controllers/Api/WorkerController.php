<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\RegisterWorkerRequest;
use App\Http\Requests\RemoveWorkerAccountRequest;
use App\Http\Requests\ReviewWorkerVerificationRequest;
use App\Http\Requests\SearchWorkersRequest;
use App\Http\Requests\UpdateWorkerAvailabilityRequest;
use App\Http\Requests\UpdateWorkerProfileRequest;
use App\Models\Worker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class WorkerController extends Controller
{
    public function register(RegisterWorkerRequest $request): JsonResponse
    {
        $data = $request->validated();

        $avatarPath = null;
        if ($request->hasFile('avatar')) {
            $avatarPath = $request->file('avatar')->store('workers/avatars', 'public');
        }

        $proofDocumentPath = $request->file('proof_document')->store('workers/documents', 'public');

        $worker = Worker::create([
            'profession_id' => $data['profession_id'],
            'name' => $data['name'],
            'phone' => $data['phone'],
            'password' => $data['password'],
            'region' => $data['region'],
            'bio' => null,
            'experience_years' => 0,
            'avatar' => $avatarPath,
            'proof_document' => $proofDocumentPath,
            'is_verified' => false,
            'verification_status' => Worker::STATUS_PENDING,
            'availability_status' => Worker::AVAILABILITY_AVAILABLE,
        ]);

        $worker->load('profession:id,name');

        return response()->json([
            'message' => 'تم تسجيل حسابك بنجاح، وجارٍ مراجعة وثائقك من قِبل الإدارة لتوثيق الحساب.',
            'worker' => [
                'id' => $worker->id,
                'name' => $worker->name,
                'phone' => $worker->phone,
                'region' => $worker->region,
                'bio' => $worker->bio,
                'experience_years' => $worker->experience_years,
                'profession' => $worker->profession,
                'avatar_url' => $worker->avatar ? Storage::url($worker->avatar) : null,
                'proof_document_url' => Storage::url($worker->proof_document),
                'is_verified' => $worker->is_verified,
                'verification_status' => $worker->verification_status,
                'availability_status' => $worker->availability_status,
                'created_at' => $worker->created_at,
            ],
        ], 201);
    }

    /**
     * البحث عن الفنيين الموثقين فقط وتصفيتهم حسب التخصص والمنطقة (واجهة العملاء العامة).
     */
    public function index(SearchWorkersRequest $request): JsonResponse
    {
        $filters = $request->validated();

        $workers = Worker::query()
            ->with('profession:id,name')
            ->verified()
            ->filter($filters)
            ->when(! empty($filters['availability_status']), function ($query) use ($filters) {
                $query->where('availability_status', $filters['availability_status']);
            })
            ->orderByRaw("CASE WHEN availability_status = 'available' THEN 0 ELSE 1 END")
            ->latest('reviewed_at')
            ->latest('id')
            ->get()
            ->map(fn (Worker $worker) => $this->formatPublicWorker($worker))
            ->values();

        return response()->json([
            'message' => 'تم جلب قائمة الفنيين الموثقين بنجاح.',
            'data' => $workers,
            'meta' => [
                'total' => $workers->count(),
            ],
        ]);
    }

    /**
     * عرض بيانات الملف المهني للفني بعد التحقق الصارم من ملكية الحساب (US-203 & US-402).
     */
    public function show(Request $request, Worker $worker): JsonResponse
    {
        if ($forbidden = $this->ensureWorkerOwnsProfile($request, $worker)) {
            return $forbidden;
        }

        $worker->load('profession:id,name');

        return response()->json([
            'message' => 'تم جلب بيانات الملف المهني بنجاح.',
            'worker' => $this->formatWorkerProfile($worker),
        ]);
    }

    /**
     * تحديث البيانات المسموح بها في الملف المهني للفني المالك فقط مع منع تعديل حالة التوثيق (US-203 & US-402).
     */
    public function updateProfile(UpdateWorkerProfileRequest $request, Worker $worker): JsonResponse
    {
        if ($forbidden = $this->ensureWorkerOwnsProfile($request, $worker)) {
            return $forbidden;
        }

        $data = $request->validated();

        $allowedUpdates = array_intersect_key($data, array_flip([
            'name',
            'phone',
            'profession_id',
            'region',
            'bio',
            'experience_years',
        ]));

        if ($request->hasFile('avatar')) {
            if ($worker->avatar && Storage::disk('public')->exists($worker->avatar)) {
                Storage::disk('public')->delete($worker->avatar);
            }

            $allowedUpdates['avatar'] = $request->file('avatar')->store('workers/avatars', 'public');
        }

        if (! empty($allowedUpdates)) {
            $worker->fill($allowedUpdates);
            $worker->save();
        }

        $worker->refresh()->load('profession:id,name');

        return response()->json([
            'message' => 'تم تحديث بيانات الملف المهني وحفظها بنجاح.',
            'worker' => $this->formatWorkerProfile($worker),
        ]);
    }

    /**
     * تحديث الملف المهني للفني المسجّل دخوله مباشرة عبر /api/worker/profile (US-402).
     */
    public function updateMyProfile(UpdateWorkerProfileRequest $request): JsonResponse
    {
        /** @var Worker $worker */
        $worker = $request->user();

        return $this->updateProfile($request, $worker);
    }

    /**
     * تغيير حالة التوفر للفني المالك فقط بين متاح ومشغول (US-203 & US-402).
     */
    public function updateAvailability(UpdateWorkerAvailabilityRequest $request, Worker $worker): JsonResponse
    {
        if ($forbidden = $this->ensureWorkerOwnsProfile($request, $worker)) {
            return $forbidden;
        }

        $data = $request->validated();

        $worker->availability_status = $data['availability_status'];
        $worker->save();

        $worker->refresh()->load('profession:id,name');

        $statusLabel = $worker->availability_status === Worker::AVAILABILITY_AVAILABLE
            ? 'متاح الآن لاستقبال الطلبات'
            : 'مشغول حالياً';

        return response()->json([
            'message' => "تم تحديث حالة التوفر بنجاح إلى: {$statusLabel}.",
            'worker' => $this->formatWorkerProfile($worker),
        ]);
    }

    /**
     * تغيير حالة التوفر للفني المسجّل دخوله مباشرة عبر /api/worker/availability (US-402).
     */
    public function updateMyAvailability(UpdateWorkerAvailabilityRequest $request): JsonResponse
    {
        /** @var Worker $worker */
        $worker = $request->user();

        return $this->updateAvailability($request, $worker);
    }

    /**
     * عرض الفنيين ووثائقهم للمدير بغرض مراجعة التوثيق وإدارة الحسابات (US-202 & US-203).
     */
    public function adminIndex(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'string', Rule::in(['unverified', 'pending', 'rejected', 'approved', 'removed', 'all'])],
            'profession_id' => ['nullable', 'integer', 'exists:professions,id'],
            'region' => ['nullable', 'string', 'max:100'],
            'search' => ['nullable', 'string', 'max:120'],
        ], [
            'status.in' => 'حالة التصفية غير صالحة.',
            'profession_id.exists' => 'التخصص المهني المختار غير موجود.',
        ]);

        $status = $validated['status'] ?? 'unverified';

        $query = ($status === 'removed' ? Worker::onlyTrashed() : Worker::query())
            ->with('profession:id,name')
            ->filter($validated);

        match ($status) {
            'unverified' => $query->unverified(),
            'pending' => $query->where('is_verified', false)->where('verification_status', Worker::STATUS_PENDING),
            'rejected' => $query->where('is_verified', false)->where('verification_status', Worker::STATUS_REJECTED),
            'approved' => $query->verified(),
            'removed', 'all' => null,
        };

        $workers = $query
            ->latest('id')
            ->get()
            ->map(fn (Worker $worker) => $this->formatAdminWorker($worker))
            ->values();

        return response()->json([
            'message' => 'تم جلب قائمة مراجعة وثائق وحسابات الفنيين بنجاح.',
            'data' => $workers,
            'counts' => [
                'unverified' => Worker::unverified()->count(),
                'pending' => Worker::where('is_verified', false)->where('verification_status', Worker::STATUS_PENDING)->count(),
                'rejected' => Worker::where('is_verified', false)->where('verification_status', Worker::STATUS_REJECTED)->count(),
                'approved' => Worker::verified()->count(),
                'removed' => Worker::onlyTrashed()->count(),
            ],
        ]);
    }

    /**
     * اعتماد أو رفض توثيق حساب الفني من قِبل المدير (US-202).
     */
    public function reviewVerification(ReviewWorkerVerificationRequest $request, Worker $worker): JsonResponse
    {
        $data = $request->validated();

        if ($data['decision'] === 'approve') {
            if (empty($worker->proof_document)) {
                return response()->json([
                    'message' => 'لا يمكن اعتماد الحساب لعدم توفر وثيقة إثبات مرفقة.',
                ], 422);
            }

            if ($worker->is_verified && $worker->verification_status === Worker::STATUS_APPROVED) {
                return response()->json([
                    'message' => 'حساب هذا الفني موثق ومعتمد مسبقاً.',
                ], 422);
            }

            $worker->update([
                'is_verified' => true,
                'verification_status' => Worker::STATUS_APPROVED,
                'rejection_reason' => null,
                'reviewed_at' => now(),
            ]);

            $worker->load('profession:id,name');

            return response()->json([
                'message' => 'تم اعتماد وتوثيق حساب الفني بنجاح، وأصبح ظاهراً في نتائج البحث للعملاء.',
                'worker' => $this->formatAdminWorker($worker),
            ]);
        }

        $worker->update([
            'is_verified' => false,
            'verification_status' => Worker::STATUS_REJECTED,
            'rejection_reason' => trim($data['rejection_reason']),
            'reviewed_at' => now(),
        ]);

        $worker->load('profession:id,name');

        return response()->json([
            'message' => 'تم رفض توثيق حساب الفني وحجبه عن النتائج العامة للعملاء.',
            'worker' => $this->formatAdminWorker($worker),
        ]);
    }

    /**
     * حذف حساب فني مخالف من قِبل المدير مع حفظ سبب الحذف وإلغاء توكناته (Soft Delete - US-203 & US-402).
     */
    public function destroy(RemoveWorkerAccountRequest $request, Worker $worker): JsonResponse
    {
        $data = $request->validated();

        $worker->forceFill([
            'deletion_reason' => trim($data['deletion_reason']),
            'availability_status' => Worker::AVAILABILITY_BUSY,
        ])->save();

        $worker->tokens()->delete();
        $worker->delete();

        return response()->json([
            'message' => 'تم حذف الحساب المخالف وإزالته من المنصة بنجاح.',
            'removed_worker' => [
                'id' => $worker->id,
                'name' => $worker->name,
                'deletion_reason' => $worker->deletion_reason,
                'deleted_at' => $worker->deleted_at,
            ],
        ]);
    }

    private function ensureWorkerOwnsProfile(Request $request, Worker $worker): ?JsonResponse
    {
        $authUser = $request->user();

        if (! $authUser) {
            return response()->json([
                'message' => 'يرجى تسجيل الدخول أولاً.',
            ], 401);
        }

        if (
            ! $authUser instanceof Worker
            || ! $authUser->tokenCan(Worker::TOKEN_ABILITY)
            || (int) $authUser->id !== (int) $worker->id
        ) {
            return response()->json([
                'message' => 'غير مصرح لك بعرض أو تعديل ملف فني آخر.',
            ], 403);
        }

        return null;
    }

    private function formatPublicWorker(Worker $worker): array
    {
        return [
            'id' => $worker->id,
            'name' => $worker->name,
            'phone' => $worker->phone,
            'region' => $worker->region,
            'bio' => $worker->bio,
            'experience_years' => $worker->experience_years ?? 0,
            'profession' => $worker->profession,
            'avatar_url' => $worker->avatar_url,
            'is_verified' => $worker->is_verified,
            'availability_status' => $worker->availability_status,
            'reviewed_at' => $worker->reviewed_at,
        ];
    }

    private function formatWorkerProfile(Worker $worker): array
    {
        return [
            'id' => $worker->id,
            'name' => $worker->name,
            'phone' => $worker->phone,
            'region' => $worker->region,
            'bio' => $worker->bio,
            'experience_years' => $worker->experience_years ?? 0,
            'profession_id' => $worker->profession_id,
            'profession' => $worker->profession,
            'avatar_url' => $worker->avatar_url,
            'is_verified' => $worker->is_verified,
            'verification_status' => $worker->verification_status,
            'rejection_reason' => $worker->rejection_reason,
            'availability_status' => $worker->availability_status,
            'reviewed_at' => $worker->reviewed_at,
            'created_at' => $worker->created_at,
            'updated_at' => $worker->updated_at,
        ];
    }

    private function formatAdminWorker(Worker $worker): array
    {
        return [
            'id' => $worker->id,
            'name' => $worker->name,
            'phone' => $worker->phone,
            'region' => $worker->region,
            'bio' => $worker->bio,
            'experience_years' => $worker->experience_years ?? 0,
            'profession' => $worker->profession,
            'avatar_url' => $worker->avatar_url,
            'proof_document_url' => $worker->proof_document_url,
            'is_verified' => $worker->is_verified,
            'verification_status' => $worker->verification_status,
            'rejection_reason' => $worker->rejection_reason,
            'deletion_reason' => $worker->deletion_reason,
            'availability_status' => $worker->availability_status,
            'reviewed_at' => $worker->reviewed_at,
            'deleted_at' => $worker->deleted_at,
            'created_at' => $worker->created_at,
        ];
    }
}