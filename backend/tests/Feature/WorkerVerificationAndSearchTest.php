<?php

namespace Tests\Feature;

use App\Models\Profession;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkerVerificationAndSearchTest extends TestCase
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
            'phone' => '7710000' . str_pad((string) $counter++, 2, '0', STR_PAD_LEFT),
            'password' => 'Password123',
            'region' => 'صنعاء - حدة',
            'proof_document' => 'workers/documents/id-card.pdf',
            'is_verified' => false,
            'verification_status' => Worker::STATUS_PENDING,
            'availability_status' => 'available',
        ], $overrides));
    }

    public function test_admin_can_view_unverified_workers_with_documents_and_counts(): void
    {
        $profession = $this->createProfession('كهربائي منازل');

        $pendingWorker = $this->createWorker($profession, [
            'name' => 'أحمد قيد المراجعة',
            'is_verified' => false,
            'verification_status' => Worker::STATUS_PENDING,
        ]);

        $rejectedWorker = $this->createWorker($profession, [
            'name' => 'خالد مرفوض',
            'is_verified' => false,
            'verification_status' => Worker::STATUS_REJECTED,
            'rejection_reason' => 'الوثيقة غير واضحة',
        ]);

        $this->createWorker($profession, [
            'name' => 'سالم موثق',
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
            'reviewed_at' => now(),
        ]);

        $response = $this->getJson('/api/admin/workers');

        $response->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('counts.unverified', 2)
            ->assertJsonPath('counts.pending', 1)
            ->assertJsonPath('counts.rejected', 1)
            ->assertJsonPath('counts.approved', 1);

        $ids = collect($response->json('data'))->pluck('id')->all();
        $this->assertContains($pendingWorker->id, $ids);
        $this->assertContains($rejectedWorker->id, $ids);
        $this->assertNotEmpty($response->json('data.0.proof_document_url'));
    }

    public function test_admin_can_approve_worker_and_prevent_duplicate_approval(): void
    {
        $profession = $this->createProfession('سباك وصحي');
        $worker = $this->createWorker($profession);

        $response = $this->patchJson("/api/admin/workers/{$worker->id}/verification", [
            'decision' => 'approve',
        ]);

        $response->assertOk()
            ->assertJsonPath('worker.is_verified', true)
            ->assertJsonPath('worker.verification_status', Worker::STATUS_APPROVED)
            ->assertJsonPath('worker.rejection_reason', null);

        $this->assertDatabaseHas('workers', [
            'id' => $worker->id,
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
        ]);

        $duplicate = $this->patchJson("/api/admin/workers/{$worker->id}/verification", [
            'decision' => 'approve',
        ]);

        $duplicate->assertStatus(422);
    }

    public function test_admin_can_reject_worker_only_with_valid_reason(): void
    {
        $profession = $this->createProfession('فني تكييف');
        $worker = $this->createWorker($profession);

        $missingReason = $this->patchJson("/api/admin/workers/{$worker->id}/verification", [
            'decision' => 'reject',
        ]);

        $missingReason->assertStatus(422)
            ->assertJsonValidationErrors(['rejection_reason']);

        $validRejection = $this->patchJson("/api/admin/workers/{$worker->id}/verification", [
            'decision' => 'reject',
            'rejection_reason' => 'صورة بطاقة الهوية غير مكتملة وغير واضحة.',
        ]);

        $validRejection->assertOk()
            ->assertJsonPath('worker.is_verified', false)
            ->assertJsonPath('worker.verification_status', Worker::STATUS_REJECTED)
            ->assertJsonPath('worker.rejection_reason', 'صورة بطاقة الهوية غير مكتملة وغير واضحة.');
    }

    public function test_public_search_returns_only_verified_workers_and_hides_documents(): void
    {
        $profession = $this->createProfession('مهندس طاقة شمسية');

        $verifiedWorker = $this->createWorker($profession, [
            'name' => 'علي الموثق',
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
            'reviewed_at' => now(),
        ]);

        $this->createWorker($profession, [
            'name' => 'عمر قيد المراجعة',
            'is_verified' => false,
            'verification_status' => Worker::STATUS_PENDING,
        ]);

        $this->createWorker($profession, [
            'name' => 'سعيد مرفوض',
            'is_verified' => false,
            'verification_status' => Worker::STATUS_REJECTED,
            'rejection_reason' => 'وثيقة مخالفة للشروط',
        ]);

        $response = $this->getJson('/api/workers');

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $verifiedWorker->id)
            ->assertJsonPath('data.0.is_verified', true);

        $this->assertArrayNotHasKey('proof_document_url', $response->json('data.0'));
    }

    public function test_customers_can_filter_verified_workers_by_profession_and_region(): void
    {
        $electrician = $this->createProfession('كهربائي منازل');
        $plumber = $this->createProfession('سباك وصحي');

        $target = $this->createWorker($electrician, [
            'name' => 'محمد الكهربائي',
            'region' => 'صنعاء - شارع حدة',
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
            'reviewed_at' => now(),
        ]);

        $this->createWorker($electrician, [
            'name' => 'ياسر الكهربائي',
            'region' => 'عدن - كريتر',
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
            'reviewed_at' => now(),
        ]);

        $this->createWorker($plumber, [
            'name' => 'طارق السباك',
            'region' => 'صنعاء - شارع حدة',
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
            'reviewed_at' => now(),
        ]);

        $response = $this->getJson("/api/workers?profession_id={$electrician->id}&region=صنعاء");

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $target->id);

        $invalidFilter = $this->getJson('/api/workers?profession_id=99999');
        $invalidFilter->assertStatus(422)
            ->assertJsonValidationErrors(['profession_id']);
    }
}