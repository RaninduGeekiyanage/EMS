<?php

declare(strict_types=1);

namespace Tests\Feature\Audit;

use App\Models\AttendanceDaily;
use App\Models\Company;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeEpfInfo;
use App\Models\EmployeeEvaluation;
use App\Models\EmployeeLoan;
use App\Models\EmployeePayItem;
use App\Models\EmployeePaymentInfo;
use App\Models\LeaveEntitlement;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\PayItem;
use App\Models\PayrollEmployee;
use App\Models\PayrollMonthlyAdjustment;
use App\Models\PayrollRun;
use App\Models\PublicHoliday;
use App\Models\Roster;
use App\Models\RosterEntry;
use App\Models\Shift;
use App\Models\Tenant;
use App\Models\User;
use App\Services\AttendanceProcessingService;
use App\Services\LeaveService;
use App\Services\PayrollCalculationService;
use App\Services\Payroll\StaffLoanService;
use App\Services\PayslipGeneratorService;
use App\Services\ShiftService;
use Carbon\Carbon;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class PayrollAttendanceComplianceTest extends TestCase
{
    use RefreshDatabase;

    private Tenant $tenant;
    private User $hrManager;
    private Department $department;
    private Employee $employee;
    private User $staffUser;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);

        $this->tenant = Tenant::create([
            'name' => 'Lanka Compliance Holdings',
            'slug' => 'lanka-compliance',
            'is_active' => true,
            'is_ams_enabled' => true,
            'is_payroll_enabled' => true,
        ]);

        session(['tenant_id' => $this->tenant->id]);
        app()->instance('current_tenant', $this->tenant);
        app()->instance('current_tenant_id', $this->tenant->id);
        setPermissionsTeamId($this->tenant->id);

        $this->hrManager = User::factory()->create([
            'tenant_id' => $this->tenant->id,
            'email' => 'hr@compliance.lk',
        ]);
        $this->hrManager->assignRole('HR Manager');

        $this->department = Department::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Factory Operations',
        ]);

        $this->employee = Employee::create([
            'tenant_id' => $this->tenant->id,
            'department_id' => $this->department->id,
            'emp_no' => '5001',
            'full_name' => 'Ruwan Gunasekara',
            'nic' => '198912345678',
            'employment_type' => 'permanent',
            'employment_status' => 'active',
        ]);

        EmployeePaymentInfo::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'payment_mode' => 'monthly',
            'basic_salary' => 100000.00,
            'effective_date' => '2026-01-01',
        ]);

        EmployeeEpfInfo::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'is_epf_member' => true,
        ]);

        $this->staffUser = User::factory()->create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'email' => 'ruwan@compliance.lk',
        ]);
        $this->staffUser->assignRole('Staff');
    }

    public function test_deleting_draft_payroll_run_reverts_loan_installments_and_adjustments(): void
    {
        $loanService = app(StaffLoanService::class);
        $loan = $loanService->createLoan($this->tenant, [
            'employee_id' => $this->employee->id,
            'loan_reference_no' => 'LN-REVERT-01',
            'loan_title' => 'Festival Advance',
            'principal_amount' => 30000.00,
            'installment_count' => 3,
            'disbursed_at' => '2026-01-01',
            'deduction_start_month' => '2026-05-01',
        ]);

        $adjustment = PayrollMonthlyAdjustment::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'period_year' => 2026,
            'period_month' => 5,
            'entry_type' => 'addition',
            'title' => 'Spot Bonus',
            'amount' => 5000.00,
            'status' => 'approved',
        ]);

        $this->actingAs($this->hrManager)
            ->post('/payroll/runs', ['period_year' => 2026, 'period_month' => 5])
            ->assertRedirect();

        $run = PayrollRun::where('tenant_id', $this->tenant->id)
            ->where('period_year', 2026)
            ->where('period_month', 5)
            ->firstOrFail();

        $inst = $loan->installments()->where('due_year', 2026)->where('due_month', 5)->firstOrFail();
        $this->assertEquals('deducted', $inst->status);
        $this->assertEquals(20000.00, (float) $loan->fresh()->remaining_balance);
        $this->assertEquals('processed', $adjustment->fresh()->status);

        // Check Portal My Payslips recognizes deducted loan installment
        $portalResp = $this->actingAs($this->staffUser)->get('/portal/payslips');
        $portalResp->assertOk();
        $portalLoans = $portalResp->viewData('page')['props']['loans'] ?? [];
        $this->assertEquals(1, $portalLoans[0]['paid_installments_count']);

        // Delete draft run -> loan & adjustments must cleanly revert
        $this->actingAs($this->hrManager)
            ->delete("/payroll/{$run->id}")
            ->assertRedirect('/payroll');

        $this->assertEquals('scheduled', $inst->fresh()->status);
        $this->assertNull($inst->fresh()->payroll_run_id);
        $this->assertEquals(30000.00, (float) $loan->fresh()->remaining_balance);
        $this->assertEquals('approved', $adjustment->fresh()->status);
    }

    public function test_payroll_handles_late_days_empty_attendance_unapproved_ot_custom_cutoff_and_etf(): void
    {
        // 1. Unapproved OT ignored by default; zero-attendance employee does not get 26 worked days
        $calcService = app(PayrollCalculationService::class);
        $emptyRes = $calcService->calculateEmployeePayroll($this->employee, Carbon::parse('2026-06-01'), Carbon::parse('2026-06-30'));
        $this->assertEquals(0.00, $emptyRes['worked_days']);
        $this->assertNotNull($emptyRes['breakdown']['attendance']['warning']);

        AttendanceDaily::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'attendance_date' => '2026-06-10',
            'status' => 'late',
            'is_paid' => true,
            'worked_hours' => 10.00,
            'ot_hours' => 2.00, // unapproved!
            'approved_ot_hours' => null,
        ]);

        // Unapproved OT must NOT pay by default
        $lateRes = $calcService->calculateEmployeePayroll($this->employee, Carbon::parse('2026-06-01'), Carbon::parse('2026-06-30'));
        $this->assertEquals(1.00, $lateRes['worked_days']);
        $this->assertEquals(0.00, $lateRes['ot_pay']);

        // 2. Daily rate worker with late day + percentage_of_basic pay item + custom cut-off cycle
        $dailyEmp = Employee::create([
            'tenant_id' => $this->tenant->id,
            'department_id' => $this->department->id,
            'emp_no' => '5002',
            'full_name' => 'Daily Worker',
            'nic' => '199112345678',
            'employment_type' => 'permanent',
            'employment_status' => 'active',
        ]);
        EmployeePaymentInfo::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $dailyEmp->id,
            'payment_mode' => 'daily',
            'daily_rate' => 3000.00,
            'effective_date' => '2026-01-01',
        ]);
        EmployeeEpfInfo::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $dailyEmp->id,
            'is_epf_member' => true,
        ]);

        $pctItem = PayItem::create([
            'tenant_id' => $this->tenant->id,
            'code' => 'SKILL_10',
            'name' => 'Skill Allowance 10%',
            'item_type' => 'earning',
            'calculation_type' => 'percentage_of_basic',
            'percentage' => 10.00,
            'default_amount' => 0.00,
            'is_epf_eligible' => true,
            'is_etf_eligible' => true,
            'is_taxable' => true,
            'is_active' => true,
        ]);
        EmployeePayItem::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $dailyEmp->id,
            'pay_item_id' => $pctItem->id,
            'amount' => 0.00,
            'effective_from' => '2026-01-01',
            'is_active' => true,
        ]);

        // Set custom cut-off 21st prev to 20th current
        $this->tenant->setSetting('payroll_cutoff_mode', 'custom_cycle');
        $this->tenant->setSetting('payroll_cutoff_start_day', 21);
        $this->tenant->setSetting('payroll_cutoff_end_day', 20);

        // Log inside July cycle (June 25 + July 10 late) and outside cycle (July 25)
        AttendanceDaily::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $dailyEmp->id,
            'attendance_date' => '2026-06-25',
            'status' => 'present',
            'is_paid' => true,
            'worked_hours' => 8.00,
        ]);
        AttendanceDaily::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $dailyEmp->id,
            'attendance_date' => '2026-07-10',
            'status' => 'late',
            'is_paid' => true,
            'worked_hours' => 8.00,
        ]);
        AttendanceDaily::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $dailyEmp->id,
            'attendance_date' => '2026-07-25', // Belongs to Aug cut-off, NOT July!
            'status' => 'present',
            'is_paid' => true,
            'worked_hours' => 8.00,
        ]);

        $julyRun = $calcService->processPayroll($this->tenant, 2026, 7, $this->hrManager, true);
        $dailyLine = collect($julyRun['employees'])->firstWhere('employee_id', $dailyEmp->id);

        // 2 days * 3,000 = 6,000 earned basic; 10% allowance = 600; gross = 6,600
        // EPF/ETF eligible = 6,600 -> ETF 3% = 198.00
        $this->assertEquals(2.00, $dailyLine['worked_days']);
        $this->assertEquals(6000.00, $dailyLine['basic_salary']);
        $this->assertEquals(600.00, $dailyLine['allowances']);
        $this->assertEquals(6600.00, $dailyLine['gross_pay']);
        $this->assertEquals(198.00, $dailyLine['etf_employer']);
    }

    public function test_payslip_fallback_does_not_leak_hardcoded_third_party_company_name(): void
    {
        $payrollService = app(PayrollCalculationService::class);
        $res = $payrollService->processPayroll($this->tenant, 2026, 8, $this->hrManager);
        $pe = PayrollEmployee::where('payroll_run_id', $res['run']->id)->firstOrFail();

        // Notice no Company row created for $this->tenant
        $payslipGen = app(PayslipGeneratorService::class);
        $data = $payslipGen->buildPayslipData($pe);

        $this->assertEquals('Lanka Compliance Holdings', $data['company']['name']);
        $this->assertNotEquals('Ceylon Manufacturing PLC', $data['company']['name']);
    }

    public function test_sri_lanka_2026_holidays_seed_accurate_good_friday_and_poya_dates(): void
    {
        $shiftService = app(ShiftService::class);
        $shiftService->seedSriLankanHolidays(2026);

        // Good Friday 2026 is April 3 (Friday), NOT 2024's March 29 (Sunday)!
        $this->assertDatabaseHas('public_holidays', [
            'tenant_id' => $this->tenant->id,
            'holiday_date' => '2026-04-03',
            'name' => 'Good Friday',
        ]);
        $this->assertDatabaseHas('public_holidays', [
            'tenant_id' => $this->tenant->id,
            'holiday_date' => '2026-01-03',
            'name' => 'Duruthu Full Moon Poya Day',
        ]);
        $this->assertDatabaseMissing('public_holidays', [
            'tenant_id' => $this->tenant->id,
            'holiday_date' => '2026-03-29',
        ]);
    }

    public function test_short_leave_respects_tenant_settings_and_half_day_preserves_existing_punches(): void
    {
        $this->tenant->setSetting('short_leave_monthly_quota', 3);
        $this->tenant->setSetting('short_leave_max_minutes', 90);

        $leaveService = app(LeaveService::class);
        $leaveService->seedStatutoryTypes($this->tenant->id);
        $casual = LeaveType::where('tenant_id', $this->tenant->id)->where('code', 'CASUAL')->firstOrFail();

        LeaveEntitlement::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'leave_type_id' => $casual->id,
            'year' => 2026,
            'allocated_days' => 7.0,
            'used_days' => 0.0,
            'pending_days' => 0.0,
            'carried_forward_days' => 0.0,
        ]);

        // 100-min short leave exceeds tenant's 90-min cap
        $this->expectException(\Illuminate\Validation\ValidationException::class);
        $leaveService->applyLeave([
            'employee_id' => $this->employee->id,
            'leave_type_id' => $casual->id,
            'start_date' => '2026-09-10',
            'end_date' => '2026-09-10',
            'is_short_leave' => true,
            'short_leave_from' => '08:30',
            'short_leave_to' => '10:10',
            'reason' => 'Bank visit',
        ], $this->tenant->id, $this->staffUser);
    }

    public function test_half_day_leave_sync_preserves_real_punches_and_reconciles_carbon_roster_dates(): void
    {
        $leaveService = app(LeaveService::class);
        $leaveService->seedStatutoryTypes($this->tenant->id);
        $casual = LeaveType::where('tenant_id', $this->tenant->id)->where('code', 'CASUAL')->firstOrFail();

        // Pre-existing punch log on 2026-09-14 with 5.0 worked hours and 1.0 OT hour
        $daily = AttendanceDaily::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'attendance_date' => '2026-09-14',
            'check_in' => '2026-09-14 08:00:00',
            'check_out' => '2026-09-14 13:00:00',
            'worked_hours' => 5.00,
            'regular_hours' => 5.00,
            'ot_hours' => 1.00,
            'status' => 'present',
        ]);

        $req = LeaveRequest::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'leave_type_id' => $casual->id,
            'start_date' => '2026-09-14',
            'end_date' => '2026-09-14',
            'days_count' => 0.5,
            'is_half_day' => true,
            'half_day_type' => 'second_half',
            'reason' => 'Afternoon errand',
            'status' => 'approved',
            'approval_stage' => 'approved',
        ]);

        $leaveService->syncAttendanceLedgerForLeave($req);

        $daily->refresh();
        $this->assertEquals('half_day', $daily->status);
        $this->assertEquals(5.00, (float) $daily->worked_hours);
        $this->assertEquals(1.00, (float) $daily->ot_hours);

        // Verify reconcileMonthlySchedules handles Carbon roster_date vs Y-m-d string
        $roster = Roster::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Sept Roster',
            'code' => 'SEP-26',
            'month' => 9,
            'year' => 2026,
            'start_date' => '2026-09-01',
            'end_date' => '2026-09-30',
            'status' => 'published',
        ]);
        $shift = Shift::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Day',
            'code' => 'DAY',
            'start_time' => '08:00:00',
            'end_time' => '17:00:00',
        ]);
        RosterEntry::create([
            'tenant_id' => $this->tenant->id,
            'roster_id' => $roster->id,
            'employee_id' => $this->employee->id,
            'shift_id' => $shift->id,
            'roster_date' => '2026-09-19',
            'schedule_type' => 'rest_day',
            'status' => 'published',
        ]);
        $unpunched = AttendanceDaily::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'attendance_date' => '2026-09-19',
            'status' => 'absent',
        ]);

        $processing = app(AttendanceProcessingService::class);
        $processing->reconcileMonthlySchedules(Carbon::parse('2026-09-01'), Carbon::parse('2026-09-30'), $this->tenant->id);
        $this->assertEquals('rest_day', $unpunched->fresh()->status);
    }

    public function test_portal_dashboard_and_evaluations_ess_work_without_false_sunday_absent(): void
    {
        PublicHoliday::create([
            'tenant_id' => $this->tenant->id,
            'holiday_date' => now()->startOfMonth()->toDateString(),
            'name' => 'Audit Poya Day',
            'type' => 'poya',
        ]);

        EmployeeEvaluation::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->employee->id,
            'evaluator_id' => $this->hrManager->id,
            'evaluation_period' => 'Annual 2026',
            'evaluation_date' => '2026-09-30',
            'ratings_json' => ['quality' => ['score' => 90, 'remarks' => 'Strong']],
            'overall_score' => 90.0,
            'grade' => 'A+',
            'status' => 'hr_confirmed',
        ]);

        $dashboard = $this->actingAs($this->staffUser)->get('/portal/dashboard');
        $dashboard->assertOk();
        $days = $dashboard->viewData('page')['props']['timesheet']['this_month'] ?? [];
        $holidayDay = collect($days)->firstWhere('date', now()->startOfMonth()->toDateString());
        $this->assertEquals('holiday', $holidayDay['status']);

        $evals = $this->actingAs($this->staffUser)->get('/portal/evaluations');
        $evals->assertOk();
        $list = $evals->viewData('page')['props']['evaluations'] ?? [];
        $this->assertCount(1, $list);
        $this->assertEquals('Annual 2026', $list[0]['evaluation_period']);
    }
}
