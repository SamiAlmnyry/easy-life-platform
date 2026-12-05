<?php

namespace Tests\Feature;

use App\Models\Profession;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WorkerProfileAndLifecycleTest extends TestCase
{
    use RefreshDatabase;

    private function createProfession(string $name): Profession
    {
        return Profession::forceCreate([
            'name' => $name,
            'description' => 'تخصص ' . $name,
            'is_active' => true,
        ]);
    }

    private function createWorker(Profession $profession, array $overrides = []): Worker
    {
        static $counter = 1;

        return Worker::create(array_merge([
            'profession_id' => $profession->id,
            'name' => 'فني تجريبي ' . $counter,
            'phone' => '7720000' . str_pad((string) $counter++, 2, '0', STR_PAD_LEFT),
            'password' => 'Password123',
            'region' => 'صنعاء - شارع حدة',
            'bio' => 'فني صيانة منزلية بخبرة عملية.',
            'experience_years' => 3,
            'proof_document' => 'workers/documents/id-card.pdf',
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
            'reviewed_at' => now(),
            'availability_status' => Worker::AVAILABILITY_AVAILABLE,
        ], $overrides));
    }

    private function actingAsWorker(Worker $worker): void
    {
        Sanctum::actingAs($worker, [Worker::TOKEN_ABILITY]);
    }

    public function test_worker_can_view_and_update_permitted_profile_fields_and_persist_changes(): void
    {
        $electrician = $this->createProfession('كهربائي منازل');
        $solar = $this->createProfession('مهندس طاقة شمسية');
        $worker = $this->createWorker($electrician);

        $this->actingAsWorker($worker);

        $updateResponse = $this->patchJson("/api/workers/{$worker->id}/profile", [
            'name' => 'أحمد صالح المعمري',
            'phone' => '779123456',
            'profession_id' => $solar->id,
            'region' => 'صنعاء - شارع الستين',
            'bio' => 'متخصص في تركيب وصيانة أنظمة الطاقة الشمسية والمنازل.',
            'experience_years' => 7,
        ]);

        $updateResponse->assertOk()
            ->assertJsonPath('worker.name', 'أحمد صالح المعمري')
            ->assertJsonPath('worker.phone', '779123456')
            ->assertJsonPath('worker.profession_id', $solar->id)
            ->assertJsonPath('worker.region', 'صنعاء - شارع الستين')
            ->assertJsonPath('worker.experience_years', 7);

        $reloadResponse = $this->getJson("/api/workers/{$worker->id}");

        $reloadResponse->assertOk()
            ->assertJsonPath('worker.name', 'أحمد صالح المعمري')
            ->assertJsonPath('worker.region', 'صنعاء - شارع الستين')
            ->assertJsonPath('worker.bio', 'متخصص في تركيب وصيانة أنظمة الطاقة الشمسية والمنازل.')
            ->assertJsonPath('worker.experience_years', 7);

        $this->assertDatabaseHas('workers', [
            'id' => $worker->id,
            'name' => 'أحمد صالح المعمري',
            'phone' => '779123456',
            'profession_id' => $solar->id,
            'experience_years' => 7,
        ]);
    }

    public function test_worker_cannot_modify_verification_status_through_profile_or_availability(): void
    {
        $profession = $this->createProfession('سباك وصحي');
        $unverifiedWorker = $this->createWorker($profession, [
            'is_verified' => false,
            'verification_status' => Worker::STATUS_PENDING,
            'reviewed_at' => null,
        ]);

        $this->actingAsWorker($unverifiedWorker);

        $this->patchJson("/api/workers/{$unverifiedWorker->id}/profile", [
            'region' => 'عدن - كريتر',
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['is_verified', 'verification_status']);

        $this->patchJson("/api/workers/{$unverifiedWorker->id}/availability", [
            'availability_status' => Worker::AVAILABILITY_BUSY,
            'is_verified' => true,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['is_verified']);

        $this->assertDatabaseHas('workers', [
            'id' => $unverifiedWorker->id,
            'is_verified' => false,
            'verification_status' => Worker::STATUS_PENDING,
        ]);
    }

    public function test_worker_can_toggle_availability_status_between_available_and_busy(): void
    {
        $profession = $this->createProfession('فني تكييف');
        $worker = $this->createWorker($profession, [
            'availability_status' => Worker::AVAILABILITY_AVAILABLE,
        ]);

        $this->actingAsWorker($worker);

        $this->patchJson("/api/workers/{$worker->id}/availability", [
            'availability_status' => Worker::AVAILABILITY_BUSY,
        ])->assertOk()
            ->assertJsonPath('worker.availability_status', Worker::AVAILABILITY_BUSY);

        $this->patchJson("/api/workers/{$worker->id}/availability", [
            'availability_status' => Worker::AVAILABILITY_AVAILABLE,
        ])->assertOk()
            ->assertJsonPath('worker.availability_status', Worker::AVAILABILITY_AVAILABLE);

        $this->patchJson("/api/workers/{$worker->id}/availability", [
            'availability_status' => 'offline',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['availability_status']);
    }

    public function test_profile_update_validates_duplicate_phone_and_invalid_inputs(): void
    {
        $profession = $this->createProfession('نجار');
        $firstWorker = $this->createWorker($profession, ['phone' => '778000111']);
        $secondWorker = $this->createWorker($profession, ['phone' => '778000222']);

        $this->actingAsWorker($secondWorker);

        $this->patchJson("/api/workers/{$secondWorker->id}/profile", [
            'phone' => $firstWorker->phone,
            'experience_years' => -2,
            'profession_id' => 99999,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['phone', 'experience_years', 'profession_id']);
    }

    public function test_admin_can_remove_violating_worker_only_with_valid_reason(): void
    {
        $profession = $this->createProfession('كهربائي منازل');
        $worker = $this->createWorker($profession, ['name' => 'حساب مخالف']);

        $this->deleteJson("/api/admin/workers/{$worker->id}", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['deletion_reason']);

        $this->deleteJson("/api/admin/workers/{$worker->id}", [
            'deletion_reason' => 'خطأ',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['deletion_reason']);

        $this->deleteJson("/api/admin/workers/{$worker->id}", [
            'deletion_reason' => 'تكرار الشكاوى ومخالفة شروط استخدام المنصة.',
        ])->assertOk()
            ->assertJsonPath('removed_worker.id', $worker->id)
            ->assertJsonPath('removed_worker.deletion_reason', 'تكرار الشكاوى ومخالفة شروط استخدام المنصة.');

        $this->assertSoftDeleted('workers', [
            'id' => $worker->id,
            'deletion_reason' => 'تكرار الشكاوى ومخالفة شروط استخدام المنصة.',
        ]);
    }

    public function test_removed_worker_is_hidden_from_public_search_and_listed_in_admin_removed_tab(): void
    {
        $profession = $this->createProfession('فني سباكة');
        $activeWorker = $this->createWorker($profession, ['name' => 'فني ملتزم']);
        $violatingWorker = $this->createWorker($profession, ['name' => 'فني محذوف']);

        $this->deleteJson("/api/admin/workers/{$violatingWorker->id}", [
            'deletion_reason' => 'تقديم بيانات غير صحيحة ومخالفة السياسات.',
        ])->assertOk();

        // يختفي الحساب المحذوف من البحث العام للعملاء ولا يمكن فتح ملفه
        $this->getJson('/api/workers')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $activeWorker->id);

        $this->actingAsWorker($activeWorker);
        $this->getJson("/api/workers/{$violatingWorker->id}")->assertNotFound();

        // يظهر في تبويب الحسابات المحذوفة للإدارة مع سبب الحذف والعداد
        $this->getJson('/api/admin/workers?status=removed')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('counts.removed', 1)
            ->assertJsonPath('data.0.id', $violatingWorker->id)
            ->assertJsonPath('data.0.deletion_reason', 'تقديم بيانات غير صحيحة ومخالفة السياسات.');
    }
}