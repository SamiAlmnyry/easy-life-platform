<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workers', function (Blueprint $table) {
            $table->text('bio')
                ->nullable()
                ->after('region');
            $table->unsignedTinyInteger('experience_years')
                ->default(0)
                ->after('bio');
            $table->string('deletion_reason', 500)
                ->nullable()
                ->after('reviewed_at');
            $table->softDeletes();

            $table->index('availability_status', 'workers_availability_idx');
        });
    }

    public function down(): void
    {
        Schema::table('workers', function (Blueprint $table) {
            $table->dropIndex('workers_availability_idx');
            $table->dropSoftDeletes();
            $table->dropColumn([
                'bio',
                'experience_years',
                'deletion_reason',
            ]);
        });
    }
};