# Report 01 – Executive Summary

## 1. Overall Verdict

> **Status: NOT PRODUCTION-READY / CONDITIONAL RECOVERY CANDIDATE**  
> **Overall Security & Integrity Gate: FAIL (Critical Access-Control Bypass & High-Severity Payroll/Leave Defects)**

The Sri Lankan Employee Management System (`EMS`) at `d:\Projects\EMS` has substantial engineering depth across its core Laravel 11 backend and Inertia/React/TypeScript frontend (63 Git commits, 64 migrations, 58 database tables, 44 models, 39 controllers, 35 services, 41 Inertia pages, and 184 web/API routes). Automated backend unit/feature tests report **313 passing tests (1,644 assertions)** under in-memory SQLite (`phpunit.xml`).

However, live multi-role browser testing, TypeScript static checking, and line-by-line code inspection reveal **systemic authentication/authorization bypasses**, a **broken TypeScript build** (`npx tsc --noEmit` exits with code `1` and 6 compile errors), **defects in statutory payroll and Sri Lankan holiday/leave calculations**, and **documentation drift** introduced during rapid M04-ESS commits between October 1 and October 6, 2026.

Resuming new feature development **before** executing a targeted stabilization and security remediation pass would build on top of broken trust boundaries and corrupt payroll/attendance data integrity.

---

## 2. Quantitative Snapshot

| Dimension | Observed Result |
| :--- | :--- |
| **Stack** | PHP `^8.3`/`^8.4`, Laravel 11, Inertia 3.3 / React 19.3 / TypeScript 7.0.2, Spatie Permission 6.25 (Teams), DomPDF 3.1, MySQL (`ems`), Vite 5 + Tailwind 3.4 |
| **Codebase Footprint** | 64 migrations (`[1] Ran`), 44 Models, 39 Controllers, 35 Services, 58 FormRequests, 41 React Pages, 184 registered routes, 57 `*Test.php` files |
| **PHPUnit Suite (`php artisan test`)** | **313 passed (1,644 assertions)** in `154.00s` (SQLite `:memory:` only; does **not** catch MySQL schema mismatches, missing routes/middleware auth, or TS errors) |
| **TypeScript Check (`npx tsc --noEmit`)** | **FAILED** (Exit Code `1`, 6 errors across 3 files: `AccessControl/Index.tsx`, `Auth/EmployeeLogin.tsx`, `Portal/Dashboard.tsx`) |
| **Verified Critical Security Bypasses** | 1) Entire tenant web group lacks `'auth'` middleware (`routes/web.php:90`)<br>2) `EmployeeController` + 19 `FormRequest` classes explicitly allow `$this->user() === null`<br>3) `SuperAdmin\CompanyController` routes lack Super Admin middleware/checks — Staff & Supervisors can open `/admin/dashboard` (verified in Chrome)<br>4) 17 `FormRequest` classes hardcode `authorize(): true` and 20+ controllers perform zero permission checks |
| **Audit Defect Count** | **42 verified issues** logged in [Report 09](file:///d:/Projects/EMS/docs/audit/Report-09-Bug-and-Issue-Register.md) (6 Critical, 18 High, 14 Medium, 4 Low) |

---

## 3. Where Development Stopped

Development progressed across four milestones (`M01` Core Foundation, `M02` Attendance & Shift Engine, `M03` Payroll & Sri Lankan Statutory Compliance, and `M04` Enterprise Suite Phases 1–5) and **abruptly paused right after Commit `9fe7421` on October 6, 2026** (`Employee Self-Service (ESS), IAM & Unified Roster Engine`).

Cross-checking code, database, UI, and documentation confirms work stopped mid-hardening of **M04 Phase 5 (ESS & IAM)**:
- **PermissionCatalog expanded to 75 permissions**, yet UI text still displays `"44 STANDARD CAPABILITIES"` (`AccessControl/Index.tsx:98`).
- **Two unused/orphaned capabilities** (`evaluation.view_own` and `shift_swap.request`) were added to `PermissionCatalog` without ESS routes or React pages, and `Auth/EmployeeLogin.tsx` was left unrouted with compile errors.
- **Documentation froze mid-flight**: `docs/tasks/MASTER_TASK_LIST.md` still marks M04 `[ ]` pending, while `docs/modules/M04-enterprise-suite/TASKS.md` marks M04 Phases 1–5 `[x]` complete; `AGENT.md`, `README.md`, and `docs/SYSTEM_AUDIT_REPORT.md` are out of date.
- **No build/type-check gate ran** after recent UI changes, leaving `Portal/Dashboard.tsx`, `AccessControl/Index.tsx`, and `Auth/EmployeeLogin.tsx` failing `tsc --noEmit`.

---

## 4. Top 10 Immediate Risks

1. **Unauthenticated Exposure of PII, Salaries & Payroll (`BUG-001`)**: An unauthenticated visitor hitting `/employees?tenant=ceylon-tea`, `/payroll`, `/users`, `/reports/custom`, or `/leave/requests` receives HTTP `200` and full tenant records because `routes/web.php:90` wraps all core routes in `['tenant']` without `'auth'`, while `ResolveTenant` honors `?tenant=` query params for guests.
2. **Privilege Escalation to Super Admin & Cross-Tenant Impersonation (`BUG-002`)**: Logged-in `Staff` (`EMP1003`) and `Supervisor` (`EMP1001`) loaded `/admin/dashboard` HTTP `200` in Chrome with `"Work as Admin"` impersonation controls because `routes/web.php:65` only applies `['auth']` and `SuperAdmin\CompanyController` lacks `isSuperAdmin()` checks.
3. **Broken Role Isolation Across Payroll, Users, Reports & Biometric API (`BUG-003`, `BUG-004`, `BUG-005`)**: Controllers for Payroll, Leave, Evaluations, Reports, and Organization omit permission checks; `CustomReportService` exports unmasked NICs, salaries, and bank accounts; `RawBiometricIngestController` disables auth when `BIOMETRIC_API_KEY` is empty and falls back to `Tenant::first()`.
4. **Corrupted Draft Payroll Deletion & Loan Installment Accounting (`BUG-010`, `BUG-011`)**: `PayrollCalculationService` marks `EmployeeLoanInstallment` rows `'deducted'` and `PayrollMonthlyAdjustment` rows `'processed'` during `draft` run generation. Deleting a draft run in `PayrollRunController::destroy` leaves loan balances reduced and variable adjustments locked; Portal payslips query `'paid'` instead of `'deducted'`, showing `0` paid installments.
5. **Multiple Payroll Calculation Bugs (`BUG-012` – `BUG-017`)**: `payroll_require_approved_ot` defaults to `false`; `'late'` days are dropped from paid & no-pay day counts; zero-attendance monthly employees silently receive `26` worked days; daily/hourly rate calculation overwrites basic pay and breaks percentage pay items; M04 custom cut-off cycles are saved in UI but ignored in calculations; ETF (3%) is computed on gross pay including OT/reimbursements.
6. **Ineffective HOD Authority Toggles & Broken Email-Only HOD Lookup (`BUG-018`, `BUG-019`)**: `AccessControlController::updateHodAuthority` only strips direct permissions while `Supervisor` inherits 4 HOD permissions from the role, AND `LeaveService` / `AttendanceRegularizationService` OR with `hasRole(['Supervisor'])` plus `LeaveService:671` checks non-existent `'leave.hod_approve'`. Meanwhile 5 of 7 seeded employees have `email = NULL`, breaking email-based HOD resolution (`employee_id` on `users` is ignored).
7. **2026 Sri Lankan Public Calendar Displays 2024 Lunar Dates (`BUG-024`)**: `ShiftService::seedSriLankanHolidays` hardcodes 2024 lunar Poya, Good Friday, and Ramazan month-days regardless of `$year`. Live UI `/work-calendar` for 2026 lists `"2026-03-29 Sunday Good Friday"` and `"2026-01-25 Duruthu Poya"`.
8. **Attendance & Leave Ledger Sync Defects (`BUG-020` – `BUG-023`)**: Hardcoded short-leave quota (`2`) and max minutes (`120` vs `90` rule); half-day leave sync zeroes out worked hours/OT; `AttendanceProcessingService::reconcileMonthlySchedules:1665` compares a `Carbon` cast against string `'Y-m-d'` causing misses.
9. **Misleading Staff Portal & Executive Dashboard Leak (`BUG-028`, `BUG-029`)**: `/dashboard` exposes company-wide metrics and management shortcuts to `Staff`; `/portal/dashboard` renders past non-rostered weekends/holidays as `"General Shift | Absent"` while `/portal/attendance` shows `0/0` days for the same user.
10. **Failing TypeScript Build (`BUG-033`)**: `npx tsc --noEmit` fails with 6 type errors across 3 pages.

---

## 5. Recommended Path Forward

Follow the **8-Phase Recovery Roadmap** ([Report 11](file:///d:/Projects/EMS/docs/audit/Report-11-Project-Recovery-Roadmap.md)):
1. **Phase A (P0 Security Lockdown)**: Add `'auth'`, `'superadmin'`, per-route `permission:` middleware, remove `user() === null` FormRequest/Controller backdoors, remove `?tenant=` unauth switching, require biometric token unconditionally.
2. **Phase B (Build & IAM Repair)**: Fix all 6 TypeScript errors, wire `users.employee_id` in HOD resolution, align `PermissionCatalog` (`evaluation.view_own`, `shift_swap.request`), fix HOD revoke vs role inheritance and sidebar gating.
3. **Phase C–E (Payroll, Attendance, Leave & Calendar Integrity)**: Fix `PayrollCalculationService`, draft-delete rollback, loan status naming, cut-off cycle wiring, ETF base, `late` status payroll handling, leave/attendance ledger sync, and year-accurate Sri Lankan holidays.
4. **Phase F–H (Test Hardening, Doc Consolidation & Feature Resumption)**: Add real HTTP RBAC/auth regression tests (especially testing **unauthenticated** & **lowest-role** requests instead of relying solely on `actingAs($hrManager)`), sync docs, then resume new feature work.
