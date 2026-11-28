# Report 11 – Project Recovery & Development Roadmap

Do **not** resume feature development until **Phases A through E** are completed and verified.

---

## Phase A – Critical Security & Trust-Boundary Lockdown (P0 Blockers)

| Task ID | Description | Reason | Priority | Dependencies | Affected Modules | Expected Outcome | Acceptance Criteria | Complexity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REC-A1** | Enforce `'auth'` on tenant route group & clean `ResolveTenant` guest query fallback | Fixes `BUG-001` (unauthenticated access via `?tenant=`) | **P0** | None | Routing, Multi-Tenancy | Every workspace URL requires login; tenant derived from `auth()->user()->tenant_id` (or Super Admin impersonation session) | All guest GETs to `/employees`, `/payroll`, `/users`, `/departments`, `/reports/custom` redirect `302` to `/login` | Low–Med |
| **REC-A2** | Add `'superadmin'` middleware + explicit controller guard on all `admin.*` routes | Fixes `BUG-002` (Staff/Supervisor accessing `/admin/dashboard`) | **P0** | None | Super Admin Hub | Only `is_super_admin = true` can view companies, toggle modules, reset admin passwords, or impersonate | `Staff`, `Supervisor`, `Company Owner` receive `403` on all `/admin/*` endpoints | Low |
| **REC-A3** | Remove `$this->user() === null` and `return true` bypasses across all 36+ `FormRequests` & `EmployeeController` | Fixes `BUG-001`, `BUG-003`, `BUG-007` | **P0** | `REC-A1` | Employees, Attendance, Leave, Payroll, Roster, Org, Evaluations | Zero FormRequest backdoors; strict permission check on every POST/PUT/DELETE | All `FormRequest::authorize()` require authenticated user + explicit Spatie permission or ownership policy | Medium |
| **REC-A4** | Add route `permission:` middleware & controller checks for Payroll, Loans, PayItems, Leave, Evaluations, Org, Reports & Dashboard | Fixes `BUG-003`, `BUG-005`, `BUG-008` | **P0** | `REC-A3` | Payroll, Leave, Reports, Dashboard, Evaluations, Org | `Staff` & `Supervisor` cannot access finance/admin endpoints; `CustomReportService` masks sensitive fields without `employee.view-sensitive` | Matrix RBAC PHPUnit suite proves `Staff`/`Supervisor` get `403` on unauthorized routes and redacted reports | Medium |
| **REC-A5** | Lock down `/api/biometric/ingest` fail-closed auth + remove `Tenant::first()` fallback | Fixes `BUG-004` | **P0** | None | Biometric Webhook | Rejects requests when API key is missing/unconfigured and rejects missing `tenant_id` | Empty `BIOMETRIC_API_KEY` returns `503`/`401`; missing `tenant_id` returns `422` | Low |
| **REC-A6** | Move regularization attachments from `'public'` disk to `'local'` with authorized download endpoint | Fixes `BUG-006` | **P0** | `REC-A4` | Regularizations, Storage | Private documents stored outside webroot | `Storage::disk('local')->exists(...)` passes; only owner/HOD/HR can stream file | Low |

---

## Phase B – Build Repair, IAM & Sidebar Integrity

| Task ID | Description | Reason | Priority | Dependencies | Affected Modules | Expected Outcome | Acceptance Criteria | Complexity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REC-B1** | Resolve all 6 TypeScript errors (`Portal/Dashboard`, `AccessControl/Index`, clean/route `EmployeeLogin`) + fix `"— EMS - EMS"` titles | Fixes `BUG-033`, `BUG-034`, `BUG-036` | **P0** | None | Frontend Build, UI | `npx tsc --noEmit` passes with exit code `0` | `npx tsc --noEmit` & `npm run build` succeed with zero errors | Low |
| **REC-B2** | Fix HOD lookup (`employee_id` first), fix `'leave.hod_approve'` -> `'leave.approve'`, remove unconditional `hasRole(['Supervisor'])` override & fix revoke vs role inheritance | Fixes `BUG-018`, `BUG-019` | **P1** | `REC-A4` | IAM, Leave, Regularizations, Shift Swaps, Evaluations | HODs without email work via `employee_id`; Access Control revocations take immediate effect even for `Supervisor` | Test verifies `EMP1002`-style user acts as HOD and revoked `Supervisor` loses approval access | Medium |
| **REC-B3** | Gate sidebar nav links per Spatie permission & redirect `Staff`-only logins from `/dashboard` -> `/portal/dashboard` | Fixes `BUG-008`, `BUG-031` | **P1** | `REC-A4`, `REC-B2` | Layout, Dashboard, Access Control | Sidebar matches exact user permissions; `/access-control` shows dynamic capability count (`75`) | Chrome check confirms `Supervisor` sees only HOD/Shift/Roster links; `Staff` lands on clean ESS view | Low–Med |
| **REC-B4** | Enforce tenant scoping during `emp_no` login & verify cross-tenant `User $user` route bindings | Fixes `BUG-009`, `BUG-027` | **P1** | `REC-A1` | Auth, Users, Access Control | Ambiguous cross-tenant `emp_no` logins prevented; cross-tenant ID tampering returns `403`/`404` | Multi-tenant duplicate `emp_no` test authenticates cleanly to intended tenant | Low–Med |

---

## Phase C – Payroll & Sri Lankan Statutory Accuracy

| Task ID | Description | Reason | Priority | Dependencies | Affected Modules | Expected Outcome | Acceptance Criteria | Complexity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REC-C1** | Defer loan `'deducted'` & adjustment `'processed'` mutation until run finalization OR reverse atomically on draft deletion + sync `'deducted'`/`'paid'` status in `PortalController` | Fixes `BUG-010`, `BUG-011` | **P0** | None | Payroll Runs, Staff Loans, Variable Inputs, ESS Payslips | Creating & deleting draft runs leaves loan balances and adjustments 100% intact; Portal shows accurate paid count | Draft create -> delete leaves loan `remaining_balance` & adjustment `status='approved'` unchanged | Medium |
| **REC-C2** | Fix `PayrollCalculationService`: default `require_approved_ot=true`, handle `'late'` as paid day (using `$log->is_paid`), flag zero-attendance instead of granting 26 days, wire custom cut-off dates | Fixes `BUG-012`, `BUG-013`, `BUG-014`, `BUG-015` | **P1** | `REC-C1` | Payroll Engine | Accurate worked days, no-pay, OT gating, and custom `start_day–end_day` cut-off periods | Regression tests pass for `'late'`, empty attendance warning, unapproved OT exclusion, and 21st–20th cut-off | High |
| **REC-C3** | Fix daily/hourly basic salary assignment, `percentage_of_basic` evaluation order, EPF/ETF percentage defaults (`8/12/3`), and ETF 3% base (`is_etf_eligible` sum vs gross) | Fixes `BUG-016`, `BUG-017` | **P1** | `REC-C2` | Payroll, Statutory EPF/ETF, Pay Items | Daily/hourly percentage items calculate accurately; ETF 3% excludes non-ETF OT/reimbursements | Unit & Feature tests verify earned basic, percentage items, and SL EPF/ETF statutory rules | Medium |
| **REC-C4** | Replace hardcoded company fallback in `PayslipGeneratorService` & avoid auto-create in `GET /company/profile` | Fixes `BUG-031`, `BUG-032` | **P2** | None | Payslips, Company Profile | No third-party company info on blank tenant payslips; clean idempotent GETs | Unit test verifies fallback uses `Tenant->name` cleanly | Low |

---

## Phase D – Attendance, Roster, Leave & Sri Lankan Work Calendar Repair

| Task ID | Description | Reason | Priority | Dependencies | Affected Modules | Expected Outcome | Acceptance Criteria | Complexity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REC-D1** | Fix `ShiftService::seedSriLankanHolidays` with year-accurate gazetted SL holiday tables + Easter computation | Fixes `BUG-024` | **P1** | None | Work Calendar, OT Multipliers | Seeding 2025/2026/2027 generates exact Poya, Good Friday, Ramazan, Thai Pongal, Deepavali dates | `TC-CAL-01` passes (`2026-04-03` Friday Good Friday, exact 2026 Poya dates) | Medium |
| **REC-D2** | Fix `LeaveService` hardcoded short-leave quota/mins (`tenant_settings`), half-day punch preservation, and short-leave attendance status clearing | Fixes `BUG-022`, `BUG-023` | **P1** | None | Leave, Attendance Ledger | Short leave obeys tenant config; half-day leaves preserve worked punches/OT; short leave clears `'late'` | Tests pass for 90-min limit, tenant quota override, and afternoon half-day with morning 5h punches | Medium |
| **REC-D3** | Fix `AttendanceProcessingService::reconcileMonthlySchedules:1665` Carbon-to-string key comparison, `buildTimesheetDays` half-day/short-leave status, & schedule `attendance:process-daily` | Fixes `BUG-020`, `BUG-021`, `BUG-035` | **P1** | None | Attendance Processing, Timesheet, Console Scheduler | Accurate roster reconciliation, accurate partial-leave timesheet state, automated nightly processing | `reconcileMonthlySchedules` matches `Carbon` `roster_date`; `schedule:list` shows daily attendance command | Medium |

---

## Phase E – ESS Completion, UX Polish & Schema Optimization

| Task ID | Description | Reason | Priority | Dependencies | Affected Modules | Expected Outcome | Acceptance Criteria | Complexity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REC-E1** | Fix `/portal/dashboard` weekend/holiday `"Absent"` bug, `leave_type_name`, and `/portal/attendance` discrepancy | Fixes `BUG-029` | **P1** | `REC-D1` | ESS Portal | Rest days and holidays display as `"Off / Holiday"`; dashboard & My Attendance reconcile 100% | `EMP1001` & `EMP1003` portal screens show consistent rest/holiday statuses | Medium |
| **REC-E2** | Implement ESS views/endpoints for `evaluation.view_own` and `shift_swap.request`, fix Dashboard readiness check | Fixes `BUG-028`, `BUG-030` | **P2** | `REC-B2`, `REC-B3` | ESS, Evaluations, Shift Swaps, Dashboard | Every `PermissionCatalog` key maps to working functionality; Dashboard checks real readiness flags | Staff can view confirmed appraisals and submit shift swap requests | Medium |
| **REC-E3** | Add DB migration for missing MySQL indexes (`employees.biometric_device_id`, `raw_biometric_punches.raw_user_id`, `attendance_logs.*`), fix Chrome a11y `id`/`name`/`label` warnings | Fixes `BUG-025`, `BUG-037` | **P2** | None | Database, Frontend Forms | Indexed biometric queries; zero form accessibility warnings in DevTools | `INFORMATION_SCHEMA` confirms indexes; DevTools form issue count drops to 0 | Low |

---

## Phase F – Automated Test Overhaul & Dual-DB CI

| Task ID | Description | Reason | Priority | Dependencies | Affected Modules | Expected Outcome | Acceptance Criteria | Complexity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REC-F1** | Rewrite old unauth M01 tests to authenticate cleanly & implement all 25 new security/payroll/calendar tests (`TC-SEC-*` through `TC-BUILD-01` from Report 07) | Eliminates blind spots that hid `BUG-001`..`BUG-017` | **P1** | Phases A–E | Tests, CI | Comprehensive positive & negative test coverage | 100% pass on both SQLite & isolated MySQL (`ems_test`), plus `tsc --noEmit` & `npm run build` | Medium–High |

---

## Phase G – Documentation & Demo Seed Alignment

| Task ID | Description | Reason | Priority | Dependencies | Affected Modules | Expected Outcome | Acceptance Criteria | Complexity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REC-G1** | Sync `AGENT.md`, `README.md`, `SRS.md`, `MASTER_TASK_LIST.md`, clean `how.txt` / `code`, update `AmsDemoSeeder` (`PINs`, `patterns`, valid `EMP1002` login) | Fixes `BUG-038`, `BUG-039`, `BUG-040` | **P2** | Phases A–F | Docs, Seeders | Single source of truth for onboarding developers & clean demo environment | Fresh `migrate:fresh --seed` produces clean biometric PINs, roster patterns, and working demo logins | Low |

---

## Phase H – Resume Approved Feature Development

| Task ID | Description | Reason | Priority | Dependencies | Affected Modules | Expected Outcome | Acceptance Criteria | Complexity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REC-H1** | Build Sri Lankan statutory return exports (EPF C-Form, ETF R4 Return, APIT T-10) & APIT Tax Year maintenance UI | Completes Sri Lankan compliance gaps (Report 10) | **P2** | Phases A–G | Payroll, Reports, Super Admin | End-to-end statutory filing readiness | Verified C-Form, R4, and T-10 outputs match monthly payroll totals | High |
| **REC-H2** | Add Bulk Employee CSV Onboarding, Guided Setup Checklist & Scheduled Automated Accruals | Operational scale features | **P3** | `REC-H1` | Employees, Leave, Settings | Fast client onboarding & zero-touch monthly leave/attendance maintenance | Verified bulk import rollback on validation errors & scheduled cron verification | Medium |
