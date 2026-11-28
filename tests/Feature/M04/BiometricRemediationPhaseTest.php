<?php

declare(strict_types=1);

namespace Tests\Feature\M04;

use App\Models\AttendanceDaily;
use App\Models\AttendanceLog;
use App\Models\AttendancePeriodLock;
use App\Models\Department;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\RosterEntry;
use App\Models\RosterPattern;
use App\Models\Shift;
use App\Models\ShiftAssignment;
use App\Models\Tenant;
use App\Models\User;
use App\Services\AttendanceProcessingService;
use App\Services\LeaveService;
use App\Services\ShiftService;
use Carbon\Carbon;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

final class BiometricRemediationPhaseTest extends TestCase
{
    use RefreshDatabase;

    private Tenant $tenant;
    private User $hrUser;
    private Department $department;
    private Employee $employee;
    private Shift $dayShift;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);

        $this->tenant = Tenant::create([
            'name' => 'Ceylon Precision Mfg',
            'slug' => 'ceylon-precision',
            'is_active' => true,
        ]);

        session(['tenant_id' => $this->tenant->id]);
        app()->instance('current_tenant_id', $this->tenant->id);
        app()->instance('current_tenant', $this->tenant);
        if (function_exists('setPermissionsTeamId')) {
            setPermissionsTeamId($this->tenant->id);
        }

        $this->hrUser = User::factory()->create([
            'tenant_id' => $this->tenant->id,
            'name' => 'HR Manager',
            'email' => 'hr@ceylonprecision.lk',
        ]);
        $this->hrUser->assignRole('HR Manager');

        $this->department = Department::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Operations',
            'code' => 'OPS',
        ]);

        $this->employee = Employee::create([
            'tenant_id' => $this->tenant->id,
            'department_id' => $this->department->id,
            'emp_no' => 'EMP-1001',
            'full_name' => 'Kamal Perera',
            'nic' => '901234567V',
            'employment_status' => 'active',
            'date_of_joining' => '2025-01-01',
            'basic_salary' => 60000,
        ]);

        $this->dayShift = Shift::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'General Day Shift',
            'code' => 'GEN-DAY',
            'shift_type' => 'regular',
            'start_time' => '08:30',
            'end_time' => '17:30',
            'break_minutes' => 60,
            'grace_minutes' => 10,
            'ot_threshold_minutes' => 480,
            'is_night_shift' => false,
            'punch_mode' => 'first_last',
            'break_deduction_type' => 'auto_deduct',
            'min_work_hours_for_break' => 300,
            'is_active' => true,
        ]);

        ShiftAssignment::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'shift_id' => $this->dayShift->id,
            'effective_from' => '2026-01-01',
        ]);
    }

    public function test_short_leave_waives_lateness_credits_hours_and_enforces_ot_guard(): void
    {
        $leaveType = LeaveType::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Casual Leave',
            'code' => 'CL',
            'is_paid' => true,
            'default_days' => 7,
        ]);

        $date = Carbon::parse('2026-11-10'); // Tuesday

        LeaveRequest::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'leave_type_id' => $leaveType->id,
            'start_date' => $date->toDateString(),
            'end_date' => $date->toDateString(),
            'days_count' => 0.00,
            'is_short_leave' => true,
            'short_leave_from' => '08:30',
            'short_leave_to' => '10:30',
            'short_leave_duration_minutes' => 120,
            'reason' => 'Personal appointment',
            'status' => 'approved',
        ]);

        // Employee arrives at 10:30 (2h late) and leaves at 18:00 (0.5h after 17:30).
        // Gross = 7.5h (450m) - 60m break = 6.5h worked + 2.0h short leave = 8.5h effective -> 0.5h OT (NOT 1.0h!)
        AttendanceLog::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'punch_datetime' => '2026-11-10 10:30:00',
            'punch_type' => 'in',
        ]);
        AttendanceLog::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'punch_datetime' => '2026-11-10 18:00:00',
            'punch_type' => 'out',
        ]);

        $service = app(AttendanceProcessingService::class);
        $service->processDate($date, $this->employee->id, null, false, $this->tenant->id);

        $daily = AttendanceDaily::where('employee_id', $this->employee->id)
            ->whereDate('attendance_date', '2026-11-10')
            ->firstOrFail();

        $this->assertSame('present', $daily->status);
        $this->assertSame(0, $daily->late_minutes);
        $this->assertEquals(6.50, $daily->worked_hours);
        $this->assertEquals(8.00, $daily->regular_hours);
        $this->assertEquals(0.50, $daily->ot_hours);
        $this->assertTrue($daily->is_paid);

        // Absent on a short leave day with 0 punches must remain absent, not full-day leave
        $absentDate = Carbon::parse('2026-11-11');
        LeaveRequest::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'leave_type_id' => $leaveType->id,
            'start_date' => $absentDate->toDateString(),
            'end_date' => $absentDate->toDateString(),
            'days_count' => 0.00,
            'is_short_leave' => true,
            'short_leave_from' => '08:30',
            'short_leave_to' => '10:30',
            'short_leave_duration_minutes' => 120,
            'reason' => 'Personal appointment',
            'status' => 'approved',
        ]);

        $service->processDate($absentDate, $this->employee->id, null, false, $this->tenant->id);
        $absentDaily = AttendanceDaily::where('employee_id', $this->employee->id)
            ->whereDate('attendance_date', '2026-11-11')
            ->firstOrFail();
        $this->assertSame('absent', $absentDaily->status);
    }

    public function test_short_leave_monthly_quota_blocks_approval_without_bypass(): void
    {
        $leaveType = LeaveType::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Casual Leave',
            'code' => 'CL',
            'is_paid' => true,
            'default_days' => 7,
        ]);

        $this->tenant->setSetting('short_leave_monthly_quota', 1);

        $sl1 = LeaveRequest::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'leave_type_id' => $leaveType->id,
            'start_date' => '2026-11-05',
            'end_date' => '2026-11-05',
            'days_count' => 0.00,
            'is_short_leave' => true,
            'short_leave_from' => '08:30',
            'short_leave_to' => '10:00',
            'short_leave_duration_minutes' => 90,
            'reason' => 'Bank visit',
            'status' => 'approved',
        ]);

        $sl2 = LeaveRequest::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'leave_type_id' => $leaveType->id,
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-12',
            'days_count' => 0.00,
            'is_short_leave' => true,
            'short_leave_from' => '08:30',
            'short_leave_to' => '10:00',
            'short_leave_duration_minutes' => 90,
            'reason' => 'Medical visit',
            'status' => 'pending',
        ]);

        $this->assertNotNull($sl1->id);
        $this->expectException(ValidationException::class);
        app(LeaveService::class)->approveLeave($sl2, $this->hrUser, true);
    }

    public function test_adjust_daily_record_calculates_rest_day_ot_on_sunday(): void
    {
        $sunday = Carbon::parse('2026-11-15'); // Sunday
        $record = AttendanceDaily::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'attendance_date' => $sunday->toDateString(),
            'shift_id' => $this->dayShift->id,
            'status' => 'absent',
            'worked_hours' => 0,
            'regular_hours' => 0,
            'ot_hours' => 0,
            'double_ot_hours' => 0,
        ]);

        $updated = app(AttendanceProcessingService::class)->adjustDailyRecord($record, [
            'check_in' => '2026-11-15 08:30:00',
            'check_out' => '2026-11-15 13:30:00',
            'status' => 'present',
            'manual_reason' => 'Sunday emergency support',
        ], $this->hrUser);

        $this->assertEquals(4.00, $updated->worked_hours);
        $this->assertEquals(0.00, $updated->regular_hours);
        $this->assertEquals(4.00, $updated->ot_hours);
    }

    public function test_attendance_period_lock_blocks_reprocessing(): void
    {
        AttendancePeriodLock::create([
            'tenant_id' => $this->tenant->id,
            'year' => 2026,
            'month' => 11,
            'department_id' => null,
            'period_start' => '2026-11-01',
            'period_end' => '2026-11-30',
            'status' => AttendancePeriodLock::STATUS_HR_LOCKED,
            'hr_locked_by' => $this->hrUser->id,
            'hr_locked_at' => now(),
        ]);

        $service = app(AttendanceProcessingService::class);
        $this->assertTrue($service->isDateInLockedPayrollPeriod(Carbon::parse('2026-11-10'), $this->tenant->id, $this->department->id));

        AttendanceLog::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'punch_datetime' => '2026-11-10 08:30:00',
            'punch_type' => 'in',
        ]);

        $service->processDate(Carbon::parse('2026-11-10'), $this->employee->id, null, false, $this->tenant->id);
        $this->assertNull(AttendanceDaily::where('employee_id', $this->employee->id)->whereDate('attendance_date', '2026-11-10')->first());
    }

    public function test_unscheduled_shift_flags_anomaly_and_confirm_shift_resolves_it(): void
    {
        $eveningShift = Shift::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Evening Shift',
            'code' => 'ROT-EVE',
            'shift_type' => 'rotational',
            'start_time' => '14:00',
            'end_time' => '22:00',
            'break_minutes' => 30,
            'grace_minutes' => 10,
            'ot_threshold_minutes' => 450,
            'is_night_shift' => false,
            'is_active' => true,
        ]);

        $date = Carbon::parse('2026-11-12');
        AttendanceLog::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'punch_datetime' => '2026-11-12 14:00:00',
            'punch_type' => 'in',
        ]);
        AttendanceLog::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'punch_datetime' => '2026-11-12 22:00:00',
            'punch_type' => 'out',
        ]);

        $service = app(AttendanceProcessingService::class);
        $service->processDate($date, $this->employee->id, null, false, $this->tenant->id);

        $daily = AttendanceDaily::where('employee_id', $this->employee->id)
            ->whereDate('attendance_date', '2026-11-12')
            ->firstOrFail();

        $this->assertSame($eveningShift->id, $daily->shift_id);
        $this->assertTrue(collect($daily->anomalies)->contains('type', 'UNSCHEDULED_SHIFT'));

        $this->actingAs($this->hrUser)->post("/attendance/daily/{$daily->id}/resolve-anomaly", [
            'mechanism' => 'confirm_shift',
            'justification' => 'Confirmed swap to evening shift.',
        ])->assertRedirect();

        $daily->refresh();
        $this->assertFalse(collect($daily->anomalies)->contains('type', 'UNSCHEDULED_SHIFT'));
        $this->assertDatabaseHas('roster_entries', [
            'employee_id' => $this->employee->id,
            'roster_date' => '2026-11-12',
            'shift_id' => $eveningShift->id,
            'is_overridden' => true,
        ]);
    }

    public function test_twenty_four_hour_shift_pairs_across_midnight_without_next_day_leakage(): void
    {
        $shift24 = Shift::create([
            'tenant_id' => $this->tenant->id,
            'name' => '24h Security Duty',
            'code' => 'SEC-24H',
            'shift_type' => 'night',
            'start_time' => '08:00',
            'end_time' => '08:00',
            'break_minutes' => 60,
            'grace_minutes' => 10,
            'ot_threshold_minutes' => 480,
            'is_night_shift' => true,
            'is_active' => true,
        ]);

        RosterEntry::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'roster_date' => '2026-11-18',
            'shift_id' => $shift24->id,
            'schedule_type' => 'shift',
            'status' => 'published',
        ]);
        RosterEntry::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'roster_date' => '2026-11-19',
            'shift_id' => null,
            'schedule_type' => 'rest_day',
            'status' => 'published',
        ]);

        AttendanceLog::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'punch_datetime' => '2026-11-18 08:00:00',
            'punch_type' => 'in',
        ]);
        AttendanceLog::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'punch_datetime' => '2026-11-19 08:00:00',
            'punch_type' => 'out',
        ]);

        $service = app(AttendanceProcessingService::class);
        $service->processDate(Carbon::parse('2026-11-18'), $this->employee->id, null, false, $this->tenant->id);
        $service->processDate(Carbon::parse('2026-11-19'), $this->employee->id, null, false, $this->tenant->id);

        $day1 = AttendanceDaily::where('employee_id', $this->employee->id)->whereDate('attendance_date', '2026-11-18')->firstOrFail();
        $day2 = AttendanceDaily::where('employee_id', $this->employee->id)->whereDate('attendance_date', '2026-11-19')->firstOrFail();

        $this->assertSame('present', $day1->status);
        $this->assertEquals(23.00, $day1->worked_hours);
        $this->assertEquals(8.00, $day1->regular_hours);
        $this->assertEquals(15.00, $day1->ot_hours);
        $this->assertSame('rest_day', $day2->status);
        $this->assertNull($day2->check_in);
    }

    public function test_default_weekly_pattern_fallback_resolves_schedule_without_roster(): void
    {
        ShiftAssignment::where('employee_id', $this->employee->id)->delete();

        $satHalf = Shift::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Saturday Half Day',
            'code' => 'SAT-HALF',
            'shift_type' => 'half_day',
            'start_time' => '08:30',
            'end_time' => '13:00',
            'break_minutes' => 0,
            'is_active' => true,
        ]);

        $pattern = RosterPattern::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Standard 5.5 Day Week',
            'code' => 'STD-WEEK',
            'pattern_type' => 'weekly',
            'cycle_length_days' => 7,
            'pattern_data' => [
                ['day' => 0, 'shift_id' => $this->dayShift->id, 'is_rest_day' => false],
                ['day' => 1, 'shift_id' => $this->dayShift->id, 'is_rest_day' => false],
                ['day' => 2, 'shift_id' => $this->dayShift->id, 'is_rest_day' => false],
                ['day' => 3, 'shift_id' => $this->dayShift->id, 'is_rest_day' => false],
                ['day' => 4, 'shift_id' => $this->dayShift->id, 'is_rest_day' => false],
                ['day' => 5, 'shift_id' => $satHalf->id, 'is_rest_day' => false],
                ['day' => 6, 'shift_id' => null, 'is_rest_day' => true],
            ],
            'is_active' => true,
        ]);

        $this->tenant->setSetting('default_weekly_pattern_id', $pattern->id);

        $shiftService = app(ShiftService::class);
        $satSchedule = $shiftService->resolveDailySchedule($this->employee, Carbon::parse('2026-11-14')); // Saturday
        $sunSchedule = $shiftService->resolveDailySchedule($this->employee, Carbon::parse('2026-11-15')); // Sunday

        $this->assertSame('weekly_pattern', $satSchedule['source']);
        $this->assertSame($satHalf->id, $satSchedule['shift']?->id);
        $this->assertTrue($sunSchedule['is_off']);
        $this->assertSame('rest_day', $sunSchedule['schedule_type']);
    }
}
