<?php

declare(strict_types=1);

namespace Tests\Feature\Audit;

use App\Models\AttendanceRegularizationRequest;
use App\Models\Company;
use App\Models\Department;
use App\Models\DepartmentHead;
use App\Models\Employee;
use App\Models\EmployeePaymentInfo;
use App\Models\LeaveEntitlement;
use App\Models\LeaveType;
use App\Models\Tenant;
use App\Models\User;
use App\Services\LeaveService;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

final class SecurityAndRbacRegressionTest extends TestCase
{
    use RefreshDatabase;

    private Tenant $tenant;
    private Tenant $otherTenant;
    private User $superAdmin;
    private User $owner;
    private User $supervisor;
    private User $staff;
    private User $limitedOfficer;
    private Department $department;
    private Employee $staffEmployee;
    private Employee $supervisorEmployee;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);

        $this->tenant = Tenant::create([
            'name' => 'Ceylon Audit Corp',
            'slug' => 'ceylon-audit',
            'is_active' => true,
            'is_ams_enabled' => true,
            'is_payroll_enabled' => true,
        ]);

        $this->otherTenant = Tenant::create([
            'name' => 'Other Lanka Ltd',
            'slug' => 'other-lanka',
            'is_active' => true,
            'is_ams_enabled' => true,
            'is_payroll_enabled' => true,
        ]);

        Company::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Ceylon Audit Holdings',
        ]);

        $this->department = Department::create([
            'tenant_id' => $this->tenant->id,
            'name' => 'Operations',
            'code' => 'OPS',
        ]);

        $this->superAdmin = User::factory()->create([
            'email' => 'sa@audit.test',
            'is_super_admin' => true,
        ]);

        setPermissionsTeamId($this->tenant->id);

        $this->owner = User::factory()->create([
            'tenant_id' => $this->tenant->id,
            'email' => 'owner@audit.test',
        ]);
        $this->owner->assignRole('Company Owner');

        $this->supervisorEmployee = Employee::create([
            'tenant_id' => $this->tenant->id,
            'department_id' => $this->department->id,
            'emp_no' => '1001',
            'full_name' => 'Saman Supervisor',
            'nic' => '198810203040',
            'email' => null, // Deliberately null to verify employee_id-based HOD linking
            'employment_status' => 'active',
        ]);

        $this->supervisor = User::factory()->create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->supervisorEmployee->id,
            'email' => null,
            'username' => 'EMP1001',
        ]);
        $this->supervisor->assignRole('Supervisor');

        DepartmentHead::create([
            'tenant_id' => $this->tenant->id,
            'department_id' => $this->department->id,
            'employee_id' => $this->supervisorEmployee->id,
            'is_active' => true,
        ]);

        $this->staffEmployee = Employee::create([
            'tenant_id' => $this->tenant->id,
            'department_id' => $this->department->id,
            'emp_no' => '1003',
            'full_name' => 'Sunil Staff',
            'nic' => '199212345678',
            'email' => null,
            'employment_status' => 'active',
        ]);

        EmployeePaymentInfo::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->staffEmployee->id,
            'payment_mode' => 'monthly',
            'basic_salary' => 95000.00,
            'effective_date' => '2026-01-01',
        ]);

        $this->staff = User::factory()->create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->staffEmployee->id,
            'email' => null,
            'username' => 'EMP1003',
        ]);
        $this->staff->assignRole('Staff');

        $this->limitedOfficer = User::factory()->create([
            'tenant_id' => $this->tenant->id,
            'email' => 'hr.exec@audit.test',
        ]);
        $this->limitedOfficer->assignRole('HR Executive');
    }

    public function test_unauthenticated_users_are_redirected_to_login_even_with_tenant_query(): void
    {
        $routes = [
            '/employees?tenant=ceylon-audit',
            '/payroll?tenant=ceylon-audit',
            '/users?tenant=ceylon-audit',
            '/reports/custom?tenant=ceylon-audit',
            '/leave/requests?tenant=ceylon-audit',
            '/payroll/loans?tenant=ceylon-audit',
            '/departments?tenant=ceylon-audit',
            '/admin/dashboard',
        ];

        foreach ($routes as $url) {
            $response = $this->get($url);
            $response->assertRedirect('/login');
        }
    }

    public function test_staff_and_supervisor_cannot_access_super_admin_hub_or_impersonate(): void
    {
        foreach ([$this->staff, $this->supervisor, $this->owner] as $nonSuperAdmin) {
            $this->actingAs($nonSuperAdmin)
                ->get('/admin/dashboard')
                ->assertStatus(403);

            $this->actingAs($nonSuperAdmin)
                ->post("/admin/companies/{$this->otherTenant->id}/impersonate")
                ->assertStatus(403);

            $this->actingAs($nonSuperAdmin)
                ->get('/admin/access-control')
                ->assertStatus(403);
        }

        $this->actingAs($this->superAdmin)
            ->get('/admin/dashboard')
            ->assertOk();
    }

    public function test_staff_and_supervisor_blocked_from_payroll_users_and_custom_reports(): void
    {
        foreach ([$this->staff, $this->supervisor] as $actor) {
            $this->actingAs($actor)->get('/payroll')->assertStatus(403);
            $this->actingAs($actor)->post('/payroll/runs', ['period_year' => 2026, 'period_month' => 5])->assertStatus(403);
            $this->actingAs($actor)->get('/payroll/loans')->assertStatus(403);
            $this->actingAs($actor)->get('/users')->assertStatus(403);
            $this->actingAs($actor)->get('/reports/custom')->assertStatus(403);
        }

        $this->actingAs($this->staff)->post('/employees', ['full_name' => 'Hack'])->assertStatus(403);
    }

    public function test_staff_visiting_dashboard_redirects_to_portal_dashboard(): void
    {
        $this->actingAs($this->staff)
            ->get('/dashboard')
            ->assertRedirect(route('portal.dashboard'));
    }

    public function test_biometric_ingest_fails_closed_when_key_missing_invalid_or_tenant_omitted(): void
    {
        config(['services.biometric.api_key' => null]);
        $this->postJson('/api/biometric/ingest', [
            'tenant_id' => $this->tenant->id,
            'raw_user_id' => '1003',
            'punch_time' => '2026-10-01 08:00:00',
        ])->assertStatus(503);

        config(['services.biometric.api_key' => 'secret-bio-token']);

        $this->postJson('/api/biometric/ingest', [
            'tenant_id' => $this->tenant->id,
            'raw_user_id' => '1003',
            'punch_time' => '2026-10-01 08:00:00',
        ])->assertStatus(401);

        $this->withHeader('X-API-Key', 'secret-bio-token')
            ->postJson('/api/biometric/ingest', [
                'raw_user_id' => '1003',
                'punch_time' => '2026-10-01 08:00:00',
            ])->assertStatus(422);
    }

    public function test_custom_report_masks_sensitive_pii_without_view_sensitive_permission(): void
    {
        // HR Executive has payroll.view but NOT employee.view-sensitive
        $response = $this->actingAs($this->limitedOfficer)
            ->get('/reports/custom?columns[]=emp_no&columns[]=nic&columns[]=basic_salary');

        $response->assertOk();
        $rows = $response->viewData('page')['props']['report']['rows'] ?? [];
        $staffRow = collect($rows)->firstWhere('emp_no', '1003');
        $this->assertNotNull($staffRow);
        $this->assertEquals('********5678', $staffRow['nic']);
        $this->assertEquals('Restricted', $staffRow['basic_salary']);
    }

    public function test_regularization_attachment_stored_privately_on_local_disk_and_protected(): void
    {
        Storage::fake('local');
        Storage::fake('public');

        $file = UploadedFile::fake()->create('medical-note.pdf', 100, 'application/pdf');

        $this->actingAs($this->staff)
            ->post('/attendance/regularizations', [
                'attendance_date' => '2026-10-02',
                'request_type' => 'missing_punch',
                'requested_check_in' => '2026-10-02 08:00:00',
                'requested_check_out' => '2026-10-02 17:00:00',
                'reason' => 'Medical emergency check-in missed',
                'attachment' => $file,
            ])->assertRedirect();

        $reg = AttendanceRegularizationRequest::where('employee_id', $this->staffEmployee->id)->firstOrFail();
        $this->assertNotNull($reg->attachment_path);
        Storage::disk('local')->assertExists($reg->attachment_path);
        Storage::disk('public')->assertMissing($reg->attachment_path);

        // Another tenant employee / unrelated staff cannot download it
        $otherStaff = User::factory()->create(['tenant_id' => $this->tenant->id]);
        setPermissionsTeamId($this->tenant->id);
        $otherStaff->assignRole('Staff');

        $this->actingAs($otherStaff)
            ->get(route('attendance.regularizations.attachment', $reg))
            ->assertStatus(403);

        // Owner staff member can download it
        $this->actingAs($this->staff)
            ->get(route('attendance.regularizations.attachment', $reg))
            ->assertOk();
    }

    public function test_revoking_supervisor_hod_authority_overrides_role_defaults_and_supports_null_email_hod(): void
    {
        // 1. Before revoke, supervisor with NULL email acts as HOD via employee_id link
        $leaveService = app(LeaveService::class);
        $leaveService->seedStatutoryTypes($this->tenant->id);
        $casual = LeaveType::where('tenant_id', $this->tenant->id)->where('code', 'CASUAL')->firstOrFail();
        LeaveEntitlement::create([
            'tenant_id' => $this->tenant->id,
            'employee_id' => $this->staffEmployee->id,
            'leave_type_id' => $casual->id,
            'year' => 2026,
            'allocated_days' => 7.0,
            'used_days' => 0.0,
            'pending_days' => 0.0,
            'carried_forward_days' => 0.0,
        ]);

        $req1 = $leaveService->applyLeave([
            'employee_id' => $this->staffEmployee->id,
            'leave_type_id' => $casual->id,
            'start_date' => '2026-10-10',
            'end_date' => '2026-10-10',
            'reason' => 'Personal matter',
        ], $this->tenant->id, $this->staff);

        $this->assertEquals('pending_hod', $req1->approval_stage);
        $this->assertEquals($this->supervisor->id, $req1->hod_id);

        // 2. Owner revokes all HOD authority for supervisor
        $this->actingAs($this->owner)
            ->post("/access-control/users/{$this->supervisor->id}/hod-authority", [
                'action' => 'revoke_all',
            ])->assertRedirect();

        $this->supervisor->refresh();
        $this->supervisor->unsetRelation('roles')->unsetRelation('permissions');
        setPermissionsTeamId($this->tenant->id);

        $this->assertFalse($this->supervisor->can('leave.approve'));
        $this->assertFalse($this->supervisor->can('attendance.hod_approve_regularization'));
    }

    public function test_login_handles_duplicate_emp_no_across_tenants_safely(): void
    {
        $otherEmp = Employee::create([
            'tenant_id' => $this->otherTenant->id,
            'emp_no' => '1001',
            'full_name' => 'Duplicate Emp No Worker',
            'nic' => '199911112222',
            'employment_status' => 'active',
        ]);
        User::create([
            'tenant_id' => $this->otherTenant->id,
            'employee_id' => $otherEmp->id,
            'name' => 'Duplicate Emp No Worker',
            'username' => 'EMP1001-B',
            'password' => Hash::make('123456'),
        ]);

        // Unscoped EMP1001 refuses ambiguous match
        $this->post('/login', [
            'login' => 'EMP1001',
            'password' => '123456',
        ])->assertSessionHasErrors(['login']);

        // Scoped login with tenant slug logs in cleanly to intended tenant
        $this->supervisor->update(['password' => Hash::make('secret123')]);
        $response = $this->post('/login', [
            'login' => 'EMP1001',
            'password' => 'secret123',
            'tenant' => 'ceylon-audit',
        ]);

        $response->assertRedirect();
        $this->assertAuthenticatedAs($this->supervisor);
    }
}
