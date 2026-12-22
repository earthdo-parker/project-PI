<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\MediCheckSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MediCheckApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(MediCheckSeeder::class);
    }

    public function test_health_endpoint_returns_ok(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('status', 'ok');
    }

    public function test_protected_routes_reject_unauthenticated_requests(): void
    {
        $this->getJson('/api/medicines')->assertStatus(401);
        $this->getJson('/api/schedules')->assertStatus(401);
        $this->getJson('/api/notifications')->assertStatus(401);
        $this->getJson('/api/settings')->assertStatus(401);
    }

    public function test_registration_login_and_user_medicine_isolation(): void
    {
        // Register User A
        $regA = $this->postJson('/api/auth/register', [
            'name' => 'User Satu',
            'email' => 'user.satu.'.uniqid().'@medicheck.local',
            'password' => 'Secret123!',
            'password_confirmation' => 'Secret123!',
            'privacy_consent' => true,
        ])->assertStatus(201);

        $tokenA = $regA->json('data.token');

        // User A creates a medicine matching Paracetamol 500 mg catalog
        $medRes = $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->postJson('/api/medicines', [
                'name' => 'Paracetamol',
                'brand' => 'Sanmol',
                'strength' => '500 mg',
                'dosage_form' => 'Tablet',
                'expiry_date' => '2027-11-12',
                'registration_number' => 'DBL7622205910A1',
                'source' => 'manual',
            ])->assertStatus(201);

        $medId = $medRes->json('data.id');
        $this->assertNotNull($medRes->json('data.medicine_catalog_id'));

        // Register User B
        $regB = $this->postJson('/api/auth/register', [
            'name' => 'User Dua',
            'email' => 'user.dua.'.uniqid().'@medicheck.local',
            'password' => 'Secret123!',
            'password_confirmation' => 'Secret123!',
            'privacy_consent' => true,
        ])->assertStatus(201);

        $tokenB = $regB->json('data.token');

        // User B MUST NOT access User A's medicine
        $this->withHeader('Authorization', "Bearer {$tokenB}")
            ->getJson("/api/medicines/{$medId}")
            ->assertStatus(404);

        $this->withHeader('Authorization', "Bearer {$tokenB}")
            ->deleteJson("/api/medicines/{$medId}")
            ->assertStatus(404);

        // User A can update and delete their own medicine
        $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->putJson("/api/medicines/{$medId}", [
                'name' => 'Paracetamol',
                'brand' => 'Sanmol Forte',
                'strength' => '500 mg',
                'dosage_form' => 'Tablet',
                'expiry_date' => '2027-12-01',
            ])->assertOk()
            ->assertJsonPath('data.brand', 'Sanmol Forte');

        // Schedule with multiple times per day
        $sched = $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->postJson('/api/schedules', [
                'user_medicine_id' => $medId,
                'dose' => '1 tablet',
                'frequency' => 'Daily',
                'times_of_day' => ['08:00', '20:00'],
                'start_date' => now()->format('Y-m-d'),
            ])->assertStatus(201);

        $schedId = $sched->json('data.id');

        // Log taken status
        $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->postJson("/api/schedules/{$schedId}/logs", ['status' => 'taken'])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'taken');

        // Notification dispatch deduplication
        $first = $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->postJson('/api/notifications/dispatch')
            ->assertOk();
        $this->assertGreaterThanOrEqual(2, $first->json('data.created_count'));

        $second = $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->postJson('/api/notifications/dispatch')
            ->assertOk();
        $this->assertSame(0, $second->json('data.created_count'));

        // Account deletion wipes user cleanly
        $this->withHeader('Authorization', "Bearer {$tokenA}")
            ->deleteJson('/api/auth/account')
            ->assertOk();
    }

    public function test_drug_interaction_checker_uses_stored_reference_and_handles_missing_data(): void
    {
        $res = $this->postJson('/api/interactions/check', [
            'medicines' => ['Ibuprofen 400 mg', 'Warfarin 2 mg'],
        ])->assertOk()
            ->assertJsonPath('data.0.category', 'potential_interaction')
            ->assertJsonPath('meta.is_demonstration', true);

        $this->assertNotEmpty($res->json('data.0.source'));

        $missing = $this->postJson('/api/interactions/check', [
            'medicines' => ['Obat Fiktif XYZ', 'Vitamin A'],
        ])->assertOk()
            ->assertJsonPath('data.0.category', 'insufficient_info');

        $this->assertTrue($missing->json('data.0.is_demonstration'));
    }

    public function test_catalog_search_returns_seeded_entries(): void
    {
        $this->getJson('/api/catalog?q=Paracetamol')
            ->assertOk()
            ->assertJsonPath('data.0.brand', 'Sanmol');
    }
}
