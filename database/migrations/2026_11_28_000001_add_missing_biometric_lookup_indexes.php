<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table): void {
            $table->index(['tenant_id', 'biometric_device_id'], 'idx_employees_tenant_bio_pin');
        });

        Schema::table('raw_biometric_punches', function (Blueprint $table): void {
            $table->index(['tenant_id', 'raw_user_id'], 'idx_raw_punches_tenant_user');
        });

        Schema::table('attendance_logs', function (Blueprint $table): void {
            $table->index(['tenant_id', 'device_id'], 'idx_attendance_logs_tenant_device');
            $table->index(['tenant_id', 'raw_biometric_id'], 'idx_attendance_logs_tenant_raw_bio');
        });

        Schema::table('biometric_device_profiles', function (Blueprint $table): void {
            $table->index(['tenant_id', 'default_device_id'], 'idx_bio_profiles_tenant_default_dev');
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table): void {
            $table->dropIndex('idx_employees_tenant_bio_pin');
        });

        Schema::table('raw_biometric_punches', function (Blueprint $table): void {
            $table->dropIndex('idx_raw_punches_tenant_user');
        });

        Schema::table('attendance_logs', function (Blueprint $table): void {
            $table->dropIndex('idx_attendance_logs_tenant_device');
            $table->dropIndex('idx_attendance_logs_tenant_raw_bio');
        });

        Schema::table('biometric_device_profiles', function (Blueprint $table): void {
            $table->dropIndex('idx_bio_profiles_tenant_default_dev');
        });
    }
};
