# Report 02 – Project Recovery & Development History

## 1. Repository & Stack Discovery

- **Root Path:** `d:\Projects\EMS`
- **Git Branch & Status:** `main` (clean working tree at audit start — zero modified or untracked files before `docs/audit/`). Total commits: **63**.
- **Core Stack (`composer.json`, `package.json`, `.env`):**
  - PHP `^8.3` / `^8.4`, Laravel Framework `^11.31` (using Laravel 11 `bootstrap/app.php` middleware config)
  - Inertia.js (`inertiajs/inertia-laravel ^3.3`, `@inertiajs/react ^3.7.1`)
  - React `19.3`, TypeScript `7.0.2`, Vite `^5.0`, Tailwind CSS `^3.4.17`
  - Auth & RBAC: `laravel/sanctum ^4.3`, `spatie/laravel-permission ^6.25` (Team/Multi-tenant mode)
  - Exports & Media: `barryvdh/laravel-dompdf ^3.1`, `intervention/image ^4.1`, `laravel/horizon ^5.49`
  - Runtime Database (`mysql` on `ems`, `Asia/Colombo` timezone); Test Database (`phpunit.xml`: `sqlite` `:memory:`).
- **Component Inventory (Observed File Counts):**
  - **64** database migrations (all `[1] Ran` against `ems`)
  - **44** Eloquent models (`app/Models`)
  - **39** HTTP controllers (`app/Http/Controllers`)
  - **35** domain service classes (`app/Services`)
  - **58** FormRequest classes (`app/Http/Requests`)
  - **41** React/TypeScript Inertia page components (`resources/js/Pages`)
  - **184** registered routes (`php artisan route:list --except-vendor`)
  - **57** automated test files (`tests/**/*Test.php`)

---

## 2. Development Timeline & Major Milestones

Analysis of the 63-commit Git history (from initial commit `9c40fa2` on **2026-09-15** through latest commit `9fe7421` on **2026-10-06**) shows rapid, multi-agent-assisted development across 22 calendar days:

| Period | Milestone / Phase | Key Commits & Evidence | State Reached |
| :--- | :--- | :--- | :--- |
| **2026-09-15 – 2026-09-18** | **M01 – Multi-Tenant Core, Auth, Org & Employees** | Started `9c40fa2`; early docs/M01 foundations, `Tenant`, `Company`, `Branch`, `Department`, `Employee`, `RolesAndPermissionsSeeder`, Super Admin Hub. Earliest `docs/SYSTEM_AUDIT_REPORT.md` generated 2026-09-17. | Functionally rich backend/UI, but `routes/web.php` left M01 routes inside `'tenant'` without `'auth'` to accommodate early stateless `X-Tenant-ID` tests. |
| **2026-09-18 – 2026-09-29** | **M02 – Shifts, Duty Roster, Work Calendar & Biometric Attendance** | Biometric adapters (`ZKTecoAdapter`, `GenericCsvAdapter`, `ExcelAdapter`, `ConfigurableTextAdapter`, `DatabaseStagingAdapter`), `RosterService`, `RosterPattern`, `ShiftService`, `AttendanceProcessingService`, `04a69b9` (*Unified Schedule & Rest Day Alignment*), `0172373` (*fix bugs in shift pattern*). | Complex roster & attendance ledger implemented; `ProcessDailyAttendanceCommand` created but **never scheduled** in `routes/console.php`. |
| **2026-09-29 – 2026-10-01** | **M03 – Payroll, Sri Lankan Statutory (EPF/ETF/APIT) & Bank Exports** | `PayrollCalculationService`, `EpfEtfCalculatorService`, `ApitTaxCalculatorService`, `PayslipGeneratorService`, 6 Sri Lankan bank generators (`boc`, `combank`, `sampath`, `hnb`, `peoples`, `nsb`), `2358887` (*Timezone Conversion Bugs*). | End-to-end payroll run lifecycle + PDF payslips + bank files built; draft-vs-approved transaction flaws and rate defaults left unresolved. |
| **2026-10-01 (Batch)** | **M04 Phases 1–4 – Enterprise Suite** | `432a32c` (M04 specs), `674c920` (*M04 Phase 1 done* — Attendance Windows, Regularizations, Anomalies, Period Freeze), `8378536` (*M04 Phase 2* — HODs, Leave Accruals, Short Leaves, Comp-Off, Evaluations), `873c8c3` (*M04 Phase 3* — Pay Items, Staff Loans, Variable Adjustments, Custom Report Builder). | Heavy code velocity (~4 major Enterprise phases committed on a single day, 2026-10-01); security/permission enforcement deferred and skipped in FormRequests/controllers. |
| **2026-10-02 – 2026-10-06** | **M04 Phase 5 – ESS, IAM & Unified Roster Hardening** | `674b816` (*Phase 5: Employee Self-Service (ESS), IAM & System Hardening (M04-ESS)*), `9fe7421` (*Employee Self-Service (ESS), IAM & Unified Roster Engine* — final commit on 2026-10-06). | **Development stopped here.** Added ESS portal, 75-permission catalog, `must_change_password`, HOD authority toggles, and roster matrix updates — introducing TypeScript build errors and leaving permissions/dead pages unaligned. |

---

## 3. Exact Point Where Development Stopped

Cross-checking commit `9fe7421`, the `ems` database, `npx tsc --noEmit`, and React pages confirms development halted **mid-polish of M04 Phase 5 (`ESS & IAM`)**:
1. **Unfinished UI Refactor / Broken TypeScript Compilation:** `Portal/Dashboard.tsx:234` was rewritten using `<AuthenticatedLayout header="...">` instead of `title="..."`, `AccessControl/Index.tsx` introduced nullable `boolean | null | undefined` `isLoading` state on `disabled` props, and `Auth/EmployeeLogin.tsx` still referenced `errors.email` after changing form field to `login` — none caught because `npm run build` / `tsc --noEmit` was not executed cleanly at stop time (`public/hot` still points to Vite dev server).
2. **Orphaned & Partial ESS Endpoints:**
   - `resources/js/Pages/Auth/EmployeeLogin.tsx` exists on disk with zero routes or controller calls referencing `"Auth/EmployeeLogin"`.
   - `PermissionCatalog` (`app/Services/PermissionCatalog.php`) defines `'evaluation.view_own'` and `'shift_swap.request'`, and `HandleInertiaRequests` mentions them, yet no ESS portal routes or React UI exist for an employee to view their own evaluations or submit shift swap requests (`Staff` hits 403 on `/roster/shift-swaps`).
   - `AccessControl/Index.tsx:98` UI copy still reads `"44 STANDARD CAPABILITIES"` despite `PermissionCatalog` having expanded to 75 permissions.
3. **Unresolved Seeded Demo Accounts & Schema Drift:**
   - `ems` live MySQL database contains `ceylon-tea` with 7 employees (`emp_no` `1001`–`3002`), where 5 employees have `email = NULL`, while HOD authority lookup still resolves exclusively by email (`LeaveService`, `AttendanceRegularizationService`, `ShiftSwapService`, `EmployeeEvaluationController`, `AccessControlController`), leaving `EMP1002`/`1003`/`1004`/`2001`/`3002` disconnected from email-based HOD workflows.
4. **Pending Tasks in `MASTER_TASK_LIST.md` vs `TASKS.md`:** `M04` was planned across multiple files, marked `[x]` complete in the module file before actual authorization, UI, and statutory edge cases were verified.

---

## 4. Documentation Assessment & Contradictions

| Document | Current Claim | Verified Reality | Verdict |
| :--- | :--- | :--- | :--- |
| [AGENT.md](file:///d:/Projects/EMS/AGENT.md) | Status: `"Not Started"`, lists M01 tasks as upcoming bootstrap work. | Full M01–M04 app exists (63 commits, 58 tables). | **Severely Outdated** |
| [README.md](file:///d:/Projects/EMS/README.md) | Also shows M01 bootstrap instructions as `"Not Started"`. | Outdated boilerplate. | **Severely Outdated** |
| [docs/SYSTEM_AUDIT_REPORT.md](file:///d:/Projects/EMS/docs/SYSTEM_AUDIT_REPORT.md) | Dated Sept 17, 2026; claims `"100% Architecture & Documentation Alignment"`. | Written at M01 before 50+ M02/M03/M04 commits; ignores critical auth gaps and TS failures. | **Misleading / Obsolete** |
| [docs/SRS.md](file:///d:/Projects/EMS/docs/SRS.md) | Covers only M01–M03 baseline requirements. | Missing M04 Enterprise Suite (Regularization, Evaluations, Loans, Pay Items, ESS). | **Incomplete** |
| [docs/tasks/MASTER_TASK_LIST.md](file:///d:/Projects/EMS/docs/tasks/MASTER_TASK_LIST.md) | Shows M04 Enterprise Suite (37 tasks) unchecked `[ ]` Planning. | Directly contradicts `docs/modules/M04-enterprise-suite/TASKS.md` which checks `[x]` Phases 1–5 (38 tasks). | **Contradictory** |
| [docs/tasks/M04-tasks.md](file:///d:/Projects/EMS/docs/tasks/M04-tasks.md) | Brief 9-line placeholder/pointer file. | Superseded by `docs/modules/M04-enterprise-suite/TASKS.md`. | **Redundant** |
| [docs/rules/AGENT_RULES.md](file:///d:/Projects/EMS/docs/rules/AGENT_RULES.md) | Mandates: ULIDs for all PKs (Rule 3.2), `local` disk for uploads (Rules 5.4/7.6), strict permission checks (Rule 5.5), explicit `tenant_id` scoping + FormRequests. | Violated in multiple places (`users.id` is auto-increment bigint; `AttendanceRegularizationController` stores files on `'public'` disk; 19 FormRequests allow `user() === null`; 17 return `true`; 20+ controllers omit authorization). | **Rules Systematically Violated** |
| [how.txt](file:///d:/Projects/EMS/how.txt) & `code` | `how.txt` contains local scratch/developer notes (54 lines); `code` is an empty file (`0` bytes). | Uncleaned root scratch artifacts. | **Cleanup Needed** |
