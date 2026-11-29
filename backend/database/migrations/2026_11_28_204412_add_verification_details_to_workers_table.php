<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workers', function (Blueprint $table) {
            $table->enum('verification_status', ['pending', 'approved', 'rejected'])
                ->default('pending')
                ->after('is_verified');
            $table->string('rejection_reason', 500)
                ->nullable()
                ->after('verification_status');
            $table->timestamp('reviewed_at')
                ->nullable()
                ->after('rejection_reason');

            $table->index(
                ['is_verified', 'verification_status', 'profession_id'],
                'workers_verification_profession_idx'
            );
            $table->index('region', 'workers_region_idx');
        });
    }

    public function down(): void
    {
        Schema::table('workers', function (Blueprint $table) {
            $table->dropIndex('workers_verification_profession_idx');
            $table->dropIndex('workers_region_idx');
            $table->dropColumn([
                'verification_status',
                'rejection_reason',
                'reviewed_at',
            ]);
        });
    }
};