# Report 03 – Complete System Architecture & Codebase Audit

## 1. Architectural Overview & Entry Points

- **Application Bootstrapping (`bootstrap/app.php`):**
  - Registers routes (`routes/web.php`, `routes/console.php`).
  - Registers middleware aliases: `'tenant' => ResolveTenant`, `'module' => EnsureModuleEnabled`, `'password.changed' => EnsurePasswordChanged`, `'role' => RoleMiddleware`, `'permission' => PermissionMiddleware`, `'role_or_permission' => RoleOrPermissionMiddleware`.
  - Exempts `api/biometric/ingest` from CSRF verification (lines 30–32).
  - Applies Inertia `HandleInertiaRequests` + `EnsurePasswordChanged` to the `'web'` middleware group.
- **Multi-Tenancy Mechanism:**
  - `BelongsToTenant` trait registers `TenantScope` global scope on tenant-scoped models and auto-populates `tenant_id` on `creating` from `session('tenant_id')` or `app('current_tenant_id')`.
  - `TenantTeamResolver` overrides Spatie Permission's team resolver using `session('tenant_id')`, container binding, `auth()->user()->tenant_id`, or `'global'` fallback (note: if `users.tenant_id` is `null` for Super Admin, returns `'global'`, cleanly separating global vs tenant team context).
- **Scheduled Jobs / Console (`routes/console.php`):**
  - Contains only `inspire` command! `ProcessDailyAttendanceCommand` (`attendance:process-daily`) exists in `app/Console/Commands/ProcessDailyAttendanceCommand.php` (109 lines) and works manually, but is **not scheduled** in `routes/console.php`.

---

## 2. Critical Security & Authorization Failures

### 2.1 Unauthenticated Access to Tenant Workspace (`routes/web.php:90`, `ResolveTenant`, `EmployeeController`, FormRequests)
- **Root Cause 1:** `routes/web.php:90` wraps virtually all M01/M02/M03/M04 routes in `Route::middleware(['tenant'])->group(...)` **without `'auth'` middleware**. Only `/access-control/*` and `/portal/*` sub-groups inside it add `'auth'`.
- **Root Cause 2:** `ResolveTenant.php:76-82` accepts `$request->query('tenant') ?? $request->query('tenant_id')` even for unauthenticated requests and persists `session(['tenant_id' => $tenant->id])` (line 28).
- **Root Cause 3:** Intentional test-bypass backdoors were baked into production controllers and FormRequests:
  - `EmployeeController.php`: lines `34-36` (`if ($request->user() !== null)`), `43` (`$canViewSensitive = $request->user() === null || ...`), `68`, `95`, `150`, `183`, `209`.
  - **19 FormRequests** contain `return $this->user() === null || $this->user()->can(...)`: `AdjustDailyPunchRequest`, `ProcessAttendanceRequest`, `SaveAttendanceRuleRequest`, `StoreEmployeeRequest`, `UpdateEmployeeRequest`, `ClearRosterRequest`, `GenerateRosterRequest`, `PublishRosterRequest`, `StoreRosterPatternRequest`, `SwapRosterRequest`, `UpdateRosterEntryRequest`, `UpdateRosterPatternRequest`, `AssignShiftRequest`, `StoreShiftRequest`, `UpdateShiftRequest`, `StorePublicHolidayRequest`, `UpdatePublicHolidayRequest`.
  - **17 FormRequests** unconditionally `return true;`: `AttendanceImportRequest`, `StoreBranchRequest`, `UpdateBranchRequest`, `UpdateCompanyRequest`, `StoreDepartmentRequest`, `UpdateDepartmentRequest`, `HrReviewEvaluationRequest`, `StoreEvaluationRequest`, `UpdateEvaluationRequest`, `AllocateEntitlementRequest`, `ApplyLeaveRequest`, `CreditCompensatoryLeaveRequest`, `HodActionLeaveRequest`, `RejectLeaveRequest`, `StoreLeaveTypeRequest`, `AssignEmployeePayItemRequest`, `BulkPayrollAdjustmentRequest`, `StoreEmployeeLoanRequest`, `StorePayItemRequest`, `StorePayrollAdjustmentRequest`, `UpdatePayItemRequest`, `RemoveRosterAllocationRequest`, `StoreRosterAllocationRequest`, `TransferRosterAllocationRequest`.
  - **5 Attendance FormRequests** check only `$this->user() !== null` without verifying any permission: `ActionRegularizationRequest`, `ApproveOvertimeRequest`, `FreezeAttendancePeriodRequest`, `ResolveAnomalyRequest`, `StoreRegularizationRequest`.
- **Observed Impact (Live Chrome):** Unauthenticated session (`audit-unauth`) loaded `/employees?tenant=ceylon-tea`, `/payroll`, `/users`, `/reports/custom`, `/leave/requests`, and `/payroll/loans` with **HTTP 200 OK** and full employee/financial records.

### 2.2 Broken Super Admin Isolation (`routes/web.php:65`, `SuperAdmin\CompanyController`)
- `routes/web.php:65` defines `Route::middleware(['auth'])->prefix('admin')->name('admin.')->group(...)` with **no Super Admin middleware**.
- Only `StoreCompanyRequest` and `ResetAdminPasswordRequest` check `$this->user()->isSuperAdmin()`. `SuperAdmin\CompanyController` methods `index`, `toggleStatus`, `toggleModule`, `impersonate`, and `exitImpersonation` perform **zero authorization checks**.
- **Observed Impact (Live Chrome):** Both `EMP1001` (`Supervisor`) and `EMP1003` (`Staff`) opened `/admin/dashboard` HTTP `200`, viewing all tenant companies and rendering `"Work as Admin"` impersonation controls. (`SuperAdmin\AccessControlController`, by contrast, explicitly aborts 403 if `!isSuperAdmin()`).

### 2.3 Missing Permission Enforcement Across Management Controllers & Sensitive Data Leaks
- Controllers missing any permission/policy checks on CRUD/action routes: `PayrollRunController`, `PayItemController`, `StaffLoanController`, `PayrollAdjustmentController`, `PayslipController` (admin routes), `BankExportController`, `LeaveRequestController`, `CustomReportController`, `EmployeeEvaluationController`, `UserAccountController` (`index`, `destroy`), `CompanyController`, `BranchController`, `DepartmentController`, `AttendanceDailyController`, `AttendanceTimesheetController`, `AttendanceLogController`, `AttendanceImportController`, `AttendanceRegularizationController`, `AttendanceAnomalyController`, `DashboardController`.
- `CustomReportService` exports raw `nic`, `basic_salary`, and `account_no` without gating on `employee.view-sensitive`.
- `DashboardController` / `DashboardService` serves company headcount (`7`), pending leaves, and payroll readiness card to `Staff` users on `/dashboard` (verified in Chrome for `EMP1003`).
- `HandleInertiaRequests.php:98` sets `$canManage = true` for `Supervisor` (because `Supervisor` has `employee.view` and `shift.view`), causing `AuthenticatedLayout.tsx` to render **Payroll Runs, Pay Items, Loans, Variable Inputs, User Accounts, Company Profile, and Custom Reports** links in the Supervisor's sidebar (verified in Chrome for `EMP1001`).

### 2.4 Insecure Biometric Webhook & Public Attachment Storage
- `RawBiometricIngestController.php:28-50`: Falls back to `Tenant::first()` when `tenant_id` is omitted, and skips bearer-token authentication altogether when `config('services.biometric.api_key')` / `BIOMETRIC_API_KEY` is empty, while `/api/biometric/ingest` is CSRF-exempt (`bootstrap/app.php:30-32`).
- `AttendanceRegularizationController.php:134`: Stores supporting attachments on `'public'` disk (`$request->file('attachment')->store('regularizations', 'public')`), directly violating `AGENT_RULES.md` Rules 5.4 & 7.6 (`local` private disk + authorized download route) and exposing employee medical/attendance notes publicly if `storage:link` is enabled.

---

## 3. Authentication, IAM & Cross-Tenant Login Issues

- **Dual Identifier Login Risk (`LoginRequest.php`):** Allows logging in by email OR employee number, querying `User` globally without tenant scoping. If two tenants both have employee `EMP-001` or `1001`, authentication can collide or depend on iteration order.
- **Email-Only HOD Lookup (`LeaveService:664`, `AttendanceRegularizationService:109`, `ShiftSwapService:469`, `EmployeeEvaluationController:41`, `AccessControlController:127`):** Resolves a user's managed departments by matching `User->email` against `Employee->email`, completely ignoring `users.employee_id`. In the seeded database, **5 of 7 active employees have `email = NULL`**, making HOD resolution brittle and silently failing whenever an employee lacks an email or uses an alternate login email.
- **Broken `updateHodAuthority` vs Role Inheritance (`AccessControlController`, `LeaveService`, `AttendanceRegularizationService`):**
  - `Supervisor` role is seeded in `RolesAndPermissionsSeeder` with 4 of the 6 HOD permissions (`leave.approve`, `attendance.hod_approve_regularization`, `attendance.hod_approve_ot`, `shift_swap.approve_department`).
  - `AccessControlController::updateHodAuthority` (`toggle` off / `revoke_all`) only strips **direct** permissions; role-inherited permissions remain active.
  - Furthermore, `LeaveService.php:671` checks non-existent permission `'leave.hod_approve'` (catalog uses `'leave.approve'`) OR `$user->hasRole(['Supervisor', ...])`, and `AttendanceRegularizationService.php:116` also ORs with `hasRole(['Supervisor', ...])` — bypassing Access Control revocation completely.
- **Cross-Tenant Route-Model Binding Gaps:** `User` is not tenant-scoped globally (needs to support Super Admin with `tenant_id = null`), and controllers like `UserAccountController` and `AccessControlController` inject `User $user` without consistently verifying `$user->tenant_id === $currentTenantId` before read/mutate.

---

## 4. Business Logic, Transactions & Code Quality Issues

- **Partial State Mutation on `draft` Payroll & Unclean Delete (`PayrollCalculationService`, `PayrollRunController::destroy`):** Creating a `draft` payroll run immediately marks due `EmployeeLoanInstallment` rows `'deducted'` (`remaining_balance` reduced) and `PayrollMonthlyAdjustment` rows `'processed'`. Deleting a `draft` run (`PayrollRunController::destroy`) deletes the run without reverting loan installments or adjustments, corrupting loan ledgers. Also `StaffLoanService::markInstallmentsDeductedForRun` marks installments deducted even if `net_pay <= 0` or deduction wasn't taken.
- **Multi-Location Payroll Defects (`PayrollCalculationService`, `EpfEtfCalculatorService`):** Covered in detail in Report 04 & Report 09 (`payroll_require_approved_ot` default `false`, `late` days omitted from worked/no-pay, zero-attendance employees receiving 26 paid days, default `0.08` vs `8.00` rate inconsistency, `percentage_of_basic` evaluated before daily/hourly basic resolution, `M04-P06` cut-off settings ignored, ETF calculated on gross including OT/reimbursements, `is_paid` JSON vs column mismatch).
- **Hardcoded Domain Rules & Stale Dates:**
  - `ShiftService::seedSriLankanHolidays:601`: hardcodes 2024 lunar Poya, Good Friday (`03-29`), and Ramazan (`04-11`) month-days for every `$year`.
  - `LeaveService.php:442, 567`: hardcodes `2` short leaves/month and `120` max minutes instead of reading `tenant_settings`.
  - `PayslipGeneratorService.php:123-128`: hardcodes `'Ceylon Manufacturing PLC'`/`'PV-987654'` fallback company metadata when `Company` record is absent.
  - `DashboardService.php`: hardcodes `payrollStatus.is_ready = true` instead of checking real payroll run / attendance status.
- **Dead / Orphaned Code & Build Failures:**
  - `resources/js/Pages/Auth/EmployeeLogin.tsx` is unreferenced by any route/controller and fails `npx tsc --noEmit` (2 errors on `errors.email`).
  - `resources/js/Pages/Portal/Dashboard.tsx:234` fails `npx tsc --noEmit` (`header` prop instead of `title` on `AuthenticatedLayout`).
  - `resources/js/Pages/AccessControl/Index.tsx:1065,1073,1091` fails `npx tsc --noEmit` (`boolean | null | undefined` assigned to `disabled`).
  - Double `" - EMS"` title suffix across layouts/pages (e.g., `"Dashboard — EMS - EMS"`).
  - `how.txt` and empty `code` file left in repository root.
