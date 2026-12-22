<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Extend users with privacy consent metadata
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('privacy_consent_at')->nullable()->after('remember_token');
        });

        // Hashed bearer tokens for stateless API auth (no secrets stored in plain text)
        Schema::create('api_tokens', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 100)->default('web-app');
            $table->string('token_hash', 64)->unique();
            $table->timestamp('last_used_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'expires_at']);
        });

        // 2. user_settings
        Schema::create('user_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->unsignedSmallInteger('expiry_threshold_days')->default(45);
            $table->string('timezone', 64)->default('Asia/Jakarta');
            $table->boolean('notifications_enabled')->default(false);
            $table->string('camera_preference', 20)->default('environment');
            $table->string('fcm_token', 512)->nullable();
            $table->timestamps();
        });

        // 3. active_ingredients
        Schema::create('active_ingredients', function (Blueprint $table) {
            $table->id();
            $table->string('name', 160)->unique();
            $table->string('description', 500)->nullable();
            $table->string('reference_code', 80)->nullable()->index();
            $table->timestamps();
        });

        // 4. medicine_catalog (global master catalog, separated from user collections)
        Schema::create('medicine_catalog', function (Blueprint $table) {
            $table->id();
            $table->string('name', 180)->index();
            $table->string('brand', 180)->nullable()->index();
            $table->string('strength', 80)->nullable();
            $table->string('dosage_form', 60)->default('Tablet');
            $table->string('category', 100)->nullable();
            $table->string('registration_number', 100)->nullable()->unique();
            $table->string('manufacturer', 180)->nullable();
            $table->string('reference_source', 200)->default('Demo Dataset');
            $table->boolean('is_verified')->default(false);
            $table->date('last_verified_at')->nullable();
            $table->timestamps();
        });

        // 5. medicine_ingredients (many-to-many between catalog & active ingredients)
        Schema::create('medicine_ingredients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('medicine_catalog_id')->constrained('medicine_catalog')->cascadeOnDelete();
            $table->foreignId('active_ingredient_id')->constrained('active_ingredients')->restrictOnDelete();
            $table->string('amount', 80)->nullable();
            $table->timestamps();
            $table->unique(['medicine_catalog_id', 'active_ingredient_id'], 'med_ing_unique');
        });

        // 6. user_medicines (isolated personal collection per user)
        Schema::create('user_medicines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('medicine_catalog_id')->nullable()->constrained('medicine_catalog')->nullOnDelete();
            $table->string('name', 180);
            $table->string('brand', 180)->nullable();
            $table->string('active_ingredients_text', 500)->nullable();
            $table->string('strength', 80)->nullable();
            $table->string('dosage_form', 60)->default('Tablet');
            $table->string('category', 100)->nullable();
            $table->string('frequency', 180)->nullable();
            $table->date('expiry_date')->index();
            $table->string('registration_number', 100)->nullable();
            $table->text('notes')->nullable();
            $table->string('source', 30)->default('manual'); // manual | scanner
            $table->boolean('is_catalog_verified')->default(false);
            $table->timestamps();
            $table->index(['user_id', 'expiry_date']);
            $table->index(['user_id', 'name']);
        });

        // 7. prescriptions (private files stored outside public disk)
        Schema::create('prescriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('file_path', 500);
            $table->string('original_filename', 255);
            $table->string('mime_type', 80);
            $table->unsignedInteger('file_size_bytes');
            $table->string('mode', 30)->default('packaging'); // packaging | prescription
            $table->string('status', 30)->default('pending'); // pending | processed | failed
            $table->timestamps();
            $table->index(['user_id', 'status']);
        });

        // 8. ocr_results
        Schema::create('ocr_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('prescription_id')->nullable()->constrained('prescriptions')->cascadeOnDelete();
            $table->foreignId('matched_catalog_id')->nullable()->constrained('medicine_catalog')->nullOnDelete();
            $table->string('engine', 60)->default('mock'); // google_cloud_vision | mock
            $table->boolean('is_simulated')->default(true);
            $table->string('processing_status', 30)->default('completed'); // completed | partial | failed
            $table->longText('raw_text')->nullable();
            $table->json('extracted_fields')->nullable();
            $table->json('unreadable_fields')->nullable();
            $table->decimal('confidence', 5, 4)->nullable();
            $table->boolean('user_confirmed')->default(false);
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'user_confirmed']);
        });

        // 9. medication_schedules (supports multiple times per day via JSON array)
        Schema::create('medication_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('user_medicine_id')->constrained('user_medicines')->cascadeOnDelete();
            $table->string('dose', 100);
            $table->string('frequency', 60)->default('Daily');
            $table->json('times_of_day'); // e.g. ["08:00", "20:00"]
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->boolean('is_active')->default(true);
            $table->string('timezone', 64)->default('Asia/Jakarta');
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'is_active']);
        });

        // 10. medication_logs
        Schema::create('medication_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('medication_schedule_id')->constrained('medication_schedules')->cascadeOnDelete();
            $table->timestamp('scheduled_for')->index();
            $table->timestamp('logged_at')->nullable();
            $table->string('status', 30)->default('upcoming'); // upcoming | taken | skipped | missed
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'status']);
        });

        // 11. interaction_sources
        Schema::create('interaction_sources', function (Blueprint $table) {
            $table->id();
            $table->string('name', 180);
            $table->string('url', 500)->nullable();
            $table->string('source_type', 60)->default('demonstration'); // verified_api | clinical_ref | demonstration
            $table->date('last_reviewed_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // 12. medicine_interactions
        Schema::create('medicine_interactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ingredient_a_id')->constrained('active_ingredients')->restrictOnDelete();
            $table->foreignId('ingredient_b_id')->constrained('active_ingredients')->restrictOnDelete();
            $table->foreignId('interaction_source_id')->constrained('interaction_sources')->restrictOnDelete();
            $table->string('category', 50)->default('potential_interaction'); // potential_interaction | insufficient_info
            $table->string('severity_label', 60)->nullable();
            $table->text('summary');
            $table->boolean('is_demonstration')->default(true);
            $table->date('reference_date')->nullable();
            $table->timestamps();
            $table->unique(['ingredient_a_id', 'ingredient_b_id'], 'interaction_pair_unique');
        });

        // 13. notifications (with dedupe_key to prevent duplicate reminders)
        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('type', 60); // reminder | expiry | system
            $table->string('title', 180);
            $table->text('body');
            $table->string('channel', 30)->default('in_app'); // in_app | fcm
            $table->string('delivery_status', 30)->default('pending'); // pending | sent | failed | read
            $table->string('dedupe_key', 180)->nullable()->unique();
            $table->timestamp('scheduled_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'delivery_status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('medicine_interactions');
        Schema::dropIfExists('interaction_sources');
        Schema::dropIfExists('medication_logs');
        Schema::dropIfExists('medication_schedules');
        Schema::dropIfExists('ocr_results');
        Schema::dropIfExists('prescriptions');
        Schema::dropIfExists('user_medicines');
        Schema::dropIfExists('medicine_ingredients');
        Schema::dropIfExists('medicine_catalog');
        Schema::dropIfExists('active_ingredients');
        Schema::dropIfExists('user_settings');
        Schema::dropIfExists('api_tokens');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('privacy_consent_at');
        });
    }
};
