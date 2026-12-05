<?php

namespace Tests\Feature;

use App\Models\Profession;
use App\Models\User;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkerAuthTest extends TestCase
{
    use RefreshDatabase;

    private function createProfession(string $name = 'كهربائي منازل'): Profession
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
            'name' => 'فني معتمد ' . $counter,
            'phone' => '7750000' . str_pad((string) $counter++, 2, '0', STR_PAD_LEFT),
            'password' => 'Secret123',
            'region' => 'صنعاء - شارع حدة',
            'bio' => 'خبرة عملية في الصيانة.',
            'experience_years' => 4,
            'proof_document' => 'workers/documents/proof.pdf',
            'is_verified' => true,
            'verification_status' => Worker::STATUS_APPROVED,
            'reviewed_at' => now(),
            'availability_status' => Worker::AVAILABILITY_AVAILABLE,
        ], $overrides));
    }

    public function test_worker_can_login_fetch_profile_and_update_own_data_via_me_routes(): void
    {
        $profession = $this->createProfession();
        $worker = $this->createWorker($profession, [
            'phone' => '771112233',
            'password' => 'WorkerPass123',
        ]);

        $loginResponse = $this->postJson('/api/worker/login', [
            'phone' => '771112233',
            'password' => 'WorkerPass123',
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('role', Worker::TOKEN_ABILITY)
            ->assertJsonPath('worker.id', $worker->id)
            ->assertJsonMissingPath('worker.password')
            ->assertJsonStructure(['token', 'token_type', 'role', 'worker']);

        $token = $loginResponse->json('token');

        $this->withToken($token)
            ->getJson('/api/worker/me')
            ->assertOk()
            ->assertJsonPath('role', Worker::TOKEN_ABILITY)
            ->assertJsonPath('worker.id', $worker->id);

        $this->withToken($token)
            ->patchJson('/api/worker/profile', [
                'name' => 'معتصم الفني المحدث',
                'phone' => '771112233',
                'region' => 'صنعاء - شارع الستين',
                'experience_years' => 6,
            ])
            ->assertOk()
            ->assertJsonPath('worker.name', 'معتصم الفني المحدث')
            ->assertJsonPath('worker.region', 'صنعاء - شارع الستين')
            ->assertJsonPath('worker.experience_years', 6);

        $this->withToken($token)
            ->patchJson('/api/worker/availability', [
                'availability_status' => Worker::AVAILABILITY_BUSY,
            ])
            ->assertOk()
            ->assertJsonPath('worker.availability_status', Worker::AVAILABILITY_BUSY);
    }

    public function test_worker_login_fails_with_invalid_credentials_or_missing_fields(): void
    {
        $profession = $this->createProfession();
        $this->createWorker($profession, [
            'phone' => '774445566',
            'password' => 'ValidPass123',
        ]);

        $this->postJson('/api/worker/login', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['phone', 'password']);

        $this->postJson('/api/worker/login', [
            'phone' => '774445566',
            'password' => 'WrongPass999',
        ])->assertStatus(401);

        $this->postJson('/api/worker/login', [
            'phone' => '770000000',
            'password' => 'ValidPass123',
        ])->assertStatus(401);
    }

    public function test_soft_deleted_worker_cannot_login_and_existing_tokens_are_revoked(): void
    {
        $profession = $this->createProfession();
        $worker = $this->createWorker($profession, [
            'phone' => '776667788',
            'password' => 'Secret123',
        ]);

        $token = $this->postJson('/api/worker/login', [
            'phone' => '776667788',
            'password' => 'Secret123',
        ])->assertOk()->json('token');

        $this->deleteJson("/api/admin/workers/{$worker->id}", [
            'deletion_reason' => 'مخالفة شروط الجودة وتكرار الشكاوى.',
        ])->assertOk();

        $this->postJson('/api/worker/login', [
            'phone' => '776667788',
            'password' => 'Secret123',
        ])->assertStatus(403)
            ->assertJsonPath('deletion_reason', 'مخالفة شروط الجودة وتكرار الشكاوى.');

        $this->app['auth']->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/worker/me')
            ->assertStatus(401);
    }

    public function test_unauthenticated_guest_cannot_access_protected_worker_endpoints(): void
    {
        $profession = $this->createProfession();
        $worker = $this->createWorker($profession);

        $this->getJson('/api/worker/me')->assertStatus(401);
        $this->patchJson('/api/worker/profile', ['region' => 'عدن'])->assertStatus(401);
        $this->patchJson('/api/worker/availability', ['availability_status' => Worker::AVAILABILITY_BUSY])->assertStatus(401);
        $this->getJson("/api/workers/{$worker->id}")->assertStatus(401);
        $this->patchJson("/api/workers/{$worker->id}/profile", ['region' => 'عدن'])->assertStatus(401);
        $this->patchJson("/api/workers/{$worker->id}/availability", ['availability_status' => Worker::AVAILABILITY_BUSY])->assertStatus(401);
    }

    public function test_worker_cannot_view_or_modify_another_workers_profile_or_availability(): void
    {
        $profession = $this->createProfession();
        $workerA = $this->createWorker($profession, ['phone' => '771000001', 'password' => 'Secret123']);
        $workerB = $this->createWorker($profession, ['phone' => '771000002', 'password' => 'Secret123', 'region' => 'تعز']);

        $tokenA = $this->postJson('/api/worker/login', [
            'phone' => '771000001',
            'password' => 'Secret123',
        ])->assertOk()->json('token');

        $this->withToken($tokenA)
            ->getJson("/api/workers/{$workerB->id}")
            ->assertStatus(403);

        $this->withToken($tokenA)
            ->patchJson("/api/workers/{$workerB->id}/profile", ['region' => 'إب'])
            ->assertStatus(403);

        $this->withToken($tokenA)
            ->patchJson("/api/workers/{$workerB->id}/availability", ['availability_status' => Worker::AVAILABILITY_BUSY])
            ->assertStatus(403);

        $this->assertDatabaseHas('workers', [
            'id' => $workerB->id,
            'region' => 'تعز',
            'availability_status' => Worker::AVAILABILITY_AVAILABLE,
        ]);
    }

    public function test_non_worker_user_or_wrong_token_ability_is_rejected_with_403(): void
    {
        $profession = $this->createProfession();
        $worker = $this->createWorker($profession);
        $adminUser = User::factory()->create();

        $this->actingAs($adminUser, 'sanctum')
            ->getJson('/api/worker/me')
            ->assertStatus(403);

        $this->actingAs($adminUser, 'sanctum')
            ->patchJson("/api/workers/{$worker->id}/profile", ['region' => 'المكلا'])
            ->assertStatus(403);

        $this->app['auth']->forgetGuards();

        $wrongAbilityToken = $worker->createToken('invalid-scope', ['admin'])->plainTextToken;

        $this->withToken($wrongAbilityToken)
            ->getJson('/api/worker/me')
            ->assertStatus(403);
    }

    public function test_worker_can_logout_and_revoked_token_is_rejected(): void
    {
        $profession = $this->createProfession();
        $this->createWorker($profession, [
            'phone' => '779998877',
            'password' => 'Secret123',
        ]);

        $token = $this->postJson('/api/worker/login', [
            'phone' => '779998877',
            'password' => 'Secret123',
        ])->assertOk()->json('token');

        $this->withToken($token)
            ->postJson('/api/worker/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/worker/me')
            ->assertStatus(401);
    }
}