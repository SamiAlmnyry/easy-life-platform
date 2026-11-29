<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\RegisterWorkerRequest;
use App\Http\Requests\ReviewWorkerVerificationRequest;
use App\Http\Requests\SearchWorkersRequest;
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
            'avatar' => $avatarPath,
            'proof_document' => $proofDocumentPath,
            'is_verified' => false,
            'verification_status' => Worker::STATUS_PENDING,
            'availability_status' => 'available',
        ]);

        $worker->load('profession:id,name');

        return response()->json([
            'message' => 'تم تسجيل حسابك بنجاح، وجارٍ مراجعة وثائقك من قِبل الإدارة لتوثيق الحساب.',
            'worker' => [
                'id' => $worker->id,
                'name' => $worker->name,
                'phone' => $worker->phone,
                'region' => $worker->region,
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
     * عرض الفنيين ووثائقهم للمدير بغرض مراجعة التوثيق (الافتراضي: غير الموثقين).
     */
    public function adminIndex(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'string', Rule::in(['unverified', 'pending', 'rejected', 'approved', 'all'])],
            'profession_id' => ['nullable', 'integer', 'exists:professions,id'],
            'region' => ['nullable', 'string', 'max:100'],
            'search' => ['nullable', 'string', 'max:120'],
        ], [
            'status.in' => 'حالة التصفية غير صالحة.',
            'profession_id.exists' => 'التخصص المهني المختار غير موجود.',
        ]);

        $status = $validated['status'] ?? 'unverified';

        $query = Worker::query()
            ->with('profession:id,name')
            ->filter($validated);

        match ($status) {
            'unverified' => $query->unverified(),
            'pending' => $query->where('is_verified', false)->where('verification_status', Worker::STATUS_PENDING),
            'rejected' => $query->where('is_verified', false)->where('verification_status', Worker::STATUS_REJECTED),
            'approved' => $query->verified(),
            'all' => null,
        };

        $workers = $query
            ->latest('id')
            ->get()
            ->map(fn (Worker $worker) => $this->formatAdminWorker($worker))
            ->values();

        return response()->json([
            'message' => 'تم جلب قائمة مراجعة وثائق الفنيين بنجاح.',
            'data' => $workers,
            'counts' => [
                'unverified' => Worker::unverified()->count(),
                'pending' => Worker::where('is_verified', false)->where('verification_status', Worker::STATUS_PENDING)->count(),
                'rejected' => Worker::where('is_verified', false)->where('verification_status', Worker::STATUS_REJECTED)->count(),
                'approved' => Worker::verified()->count(),
            ],
        ]);
    }

    /**
     * اعتماد أو رفض توثيق حساب الفني من قِبل المدير.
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

    private function formatPublicWorker(Worker $worker): array
    {
        return [
            'id' => $worker->id,
            'name' => $worker->name,
            'phone' => $worker->phone,
            'region' => $worker->region,
            'profession' => $worker->profession,
            'avatar_url' => $worker->avatar_url,
            'is_verified' => $worker->is_verified,
            'availability_status' => $worker->availability_status,
            'reviewed_at' => $worker->reviewed_at,
        ];
    }

    private function formatAdminWorker(Worker $worker): array
    {
        return [
            'id' => $worker->id,
            'name' => $worker->name,
            'phone' => $worker->phone,
            'region' => $worker->region,
            'profession' => $worker->profession,
            'avatar_url' => $worker->avatar_url,
            'proof_document_url' => $worker->proof_document_url,
            'is_verified' => $worker->is_verified,
            'verification_status' => $worker->verification_status,
            'rejection_reason' => $worker->rejection_reason,
            'availability_status' => $worker->availability_status,
            'reviewed_at' => $worker->reviewed_at,
            'created_at' => $worker->created_at,
        ];
    }
}