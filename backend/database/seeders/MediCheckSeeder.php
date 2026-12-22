<?php

namespace Database\Seeders;

use App\Models\ActiveIngredient;
use App\Models\InteractionSource;
use App\Models\MedicationSchedule;
use App\Models\MedicineCatalog;
use App\Models\MedicineInteraction;
use App\Models\User;
use App\Models\UserMedicine;
use App\Models\UserSetting;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class MediCheckSeeder extends Seeder
{
    public function run(): void
    {
        // Active Ingredients (demonstration seed)
        $paracetamol = ActiveIngredient::firstOrCreate(
            ['name' => 'Paracetamol'],
            ['description' => 'Analgesik dan antipiretik umum (Acetaminophen).']
        );
        $ibuprofen = ActiveIngredient::firstOrCreate(
            ['name' => 'Ibuprofen'],
            ['description' => 'Obat antiinflamasi nonsteroid (NSAID).']
        );
        $amoxicillin = ActiveIngredient::firstOrCreate(
            ['name' => 'Amoxicillin'],
            ['description' => 'Antibiotik golongan penisilin.']
        );
        $omeprazole = ActiveIngredient::firstOrCreate(
            ['name' => 'Omeprazole'],
            ['description' => 'Penghambat pompa proton (PPI) untuk lambung.']
        );
        $warfarin = ActiveIngredient::firstOrCreate(
            ['name' => 'Warfarin'],
            ['description' => 'Antikoagulan (pengencer darah).']
        );
        $aspirin = ActiveIngredient::firstOrCreate(
            ['name' => 'Aspirin'],
            ['description' => 'Salisilat / antiplatelet & NSAID.']
        );
        $clopidogrel = ActiveIngredient::firstOrCreate(
            ['name' => 'Clopidogrel'],
            ['description' => 'Antiplatelet untuk mencegah pembekuan darah.']
        );

        // Master Medicine Catalog (labeled clearly as demonstration data, not live BPOM sync)
        $sanmol = MedicineCatalog::firstOrCreate(
            ['registration_number' => 'DBL7622205910A1'],
            [
                'name' => 'Paracetamol',
                'brand' => 'Sanmol',
                'strength' => '500 mg',
                'dosage_form' => 'Tablet',
                'category' => 'Analgesic / Antipyretic',
                'manufacturer' => 'PT Sanbe Farma',
                'reference_source' => 'Demonstration Dataset (referensi struktur BPOM)',
                'is_verified' => false,
                'last_verified_at' => null,
            ]
        );
        $sanmol->activeIngredients()->syncWithoutDetaching([$paracetamol->id => ['amount' => '500 mg']]);

        $amoxsan = MedicineCatalog::firstOrCreate(
            ['registration_number' => 'DKL8522206001A1'],
            [
                'name' => 'Amoxicillin',
                'brand' => 'Amoxsan',
                'strength' => '500 mg',
                'dosage_form' => 'Capsule',
                'category' => 'Antibiotic',
                'manufacturer' => 'PT Caprifarmindo Laboratories',
                'reference_source' => 'Demonstration Dataset (referensi struktur BPOM)',
                'is_verified' => false,
                'last_verified_at' => null,
            ]
        );
        $amoxsan->activeIngredients()->syncWithoutDetaching([$amoxicillin->id => ['amount' => '500 mg']]);

        $ozid = MedicineCatalog::firstOrCreate(
            ['registration_number' => 'DKL9811626603A1'],
            [
                'name' => 'Omeprazole',
                'brand' => 'Ozid',
                'strength' => '20 mg',
                'dosage_form' => 'Capsule',
                'category' => 'Gastric / PPI',
                'manufacturer' => 'PT Darya-Varia Laboratoria',
                'reference_source' => 'Demonstration Dataset (referensi struktur BPOM)',
                'is_verified' => false,
                'last_verified_at' => null,
            ]
        );
        $ozid->activeIngredients()->syncWithoutDetaching([$omeprazole->id => ['amount' => '20 mg']]);

        $proris = MedicineCatalog::firstOrCreate(
            ['registration_number' => 'DKL9921621310A1'],
            [
                'name' => 'Ibuprofen',
                'brand' => 'Proris',
                'strength' => '400 mg',
                'dosage_form' => 'Tablet',
                'category' => 'NSAID / Anti-inflammatory',
                'manufacturer' => 'PT Pharos Indonesia',
                'reference_source' => 'Demonstration Dataset (referensi struktur BPOM)',
                'is_verified' => false,
                'last_verified_at' => null,
            ]
        );
        $proris->activeIngredients()->syncWithoutDetaching([$ibuprofen->id => ['amount' => '400 mg']]);

        // Interaction Sources (demonstration reference)
        $demoSource = InteractionSource::firstOrCreate(
            ['name' => 'MediCheck Limited Demonstration Reference (Not Live DrugBank)'],
            [
                'url' => 'https://go.drugbank.com/clinical/drug_drug_interaction_checker/',
                'source_type' => 'demonstration',
                'last_reviewed_at' => '2026-12-22',
                'notes' => 'Data demonstrasi terbatas. Wajib diganti dengan API/referensi klinis berlisensi sebelum penggunaan klinis.',
            ]
        );

        $insertPair = function (ActiveIngredient $a, ActiveIngredient $b, string $summary) use ($demoSource) {
            $ids = [$a->id, $b->id];
            sort($ids);
            MedicineInteraction::firstOrCreate(
                ['ingredient_a_id' => $ids[0], 'ingredient_b_id' => $ids[1]],
                [
                    'interaction_source_id' => $demoSource->id,
                    'category' => 'potential_interaction',
                    'severity_label' => 'Perlu Evaluasi Medis',
                    'summary' => $summary,
                    'is_demonstration' => true,
                    'reference_date' => '2026-12-22',
                ]
            );
        };

        $insertPair($ibuprofen, $warfarin, 'Penggunaan bersamaan NSAID (Ibuprofen) dan antikoagulan (Warfarin) pada literatur umum dapat meningkatkan risiko perdarahan. Konsultasikan ke dokter atau apoteker.');
        $insertPair($ibuprofen, $aspirin, 'Kombinasi dua obat NSAID/salisilat berpotensi meningkatkan iritasi lambung dan perdarahan saluran cerna. Perlu arahan tenaga kesehatan.');
        $insertPair($omeprazole, $clopidogrel, 'Omeprazole dapat memengaruhi aktivasi Clopidogrel pada sebagian pasien menurut peringatan label umum. Diskusikan alternatif dengan dokter.');

        // Demo User (safe local demo credentials documented in README)
        $demoUser = User::firstOrCreate(
            ['email' => 'demo@medicheck.local'],
            [
                'name' => 'Ahmad Ardo',
                'password' => Hash::make('MediCheck123!'),
                'privacy_consent_at' => now(),
            ]
        );

        UserSetting::firstOrCreate(
            ['user_id' => $demoUser->id],
            [
                'expiry_threshold_days' => 45,
                'timezone' => 'Asia/Jakarta',
                'notifications_enabled' => false,
                'camera_preference' => 'environment',
            ]
        );

        $med1 = UserMedicine::firstOrCreate(
            ['user_id' => $demoUser->id, 'name' => 'Paracetamol', 'strength' => '500 mg'],
            [
                'medicine_catalog_id' => $sanmol->id,
                'brand' => 'Sanmol',
                'active_ingredients_text' => 'Acetaminophen 500 mg',
                'dosage_form' => 'Tablet',
                'category' => 'Analgesic / Antipyretic',
                'frequency' => '3x sehari bila perlu',
                'expiry_date' => '2027-11-12',
                'registration_number' => 'DBL7622205910A1',
                'source' => 'manual',
                'is_catalog_verified' => false,
            ]
        );

        $med2 = UserMedicine::firstOrCreate(
            ['user_id' => $demoUser->id, 'name' => 'Ibuprofen', 'strength' => '400 mg'],
            [
                'medicine_catalog_id' => $proris->id,
                'brand' => 'Proris',
                'active_ingredients_text' => 'Ibuprofen 400 mg',
                'dosage_form' => 'Tablet',
                'category' => 'NSAID / Anti-inflammatory',
                'frequency' => '2x sehari sesudah makan',
                'expiry_date' => '2027-01-28',
                'registration_number' => 'DKL9921621310A1',
                'source' => 'manual',
                'is_catalog_verified' => false,
            ]
        );

        MedicationSchedule::firstOrCreate(
            ['user_id' => $demoUser->id, 'user_medicine_id' => $med1->id],
            [
                'dose' => '1 tablet',
                'frequency' => 'Daily',
                'times_of_day' => ['08:00', '16:00'],
                'start_date' => '2026-12-20',
                'is_active' => true,
                'timezone' => 'Asia/Jakarta',
                'notes' => 'Sesudah makan bila demam/nyeri',
            ]
        );
    }
}
