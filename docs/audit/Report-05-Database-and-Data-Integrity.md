# Report 05 – Database & Data Integrity Audit

## 1. Schema & Engine Overview (`ems` MySQL vs `phpunit.xml` SQLite)

- **Production/Local Database:** MySQL (`DB_DATABASE=ems`), InnoDB engine, `utf8mb4_0900_ai_ci`, timezone `+00:00` DB session with Laravel `APP_TIMEZONE=Asia/Colombo`.
- **Migrations:** **64** migration files in `database/migrations/` — all 64 report `[1] Ran` via `php artisan migrate:status`.
- **Total Tables:** **58** tables.
- **Foreign Key Constraints:** **134** explicit `INFORMATION_SCHEMA.KEY_COLUMN_USAGE` foreign keys across domain tables.
  - Tables with zero outbound foreign keys (expected framework/root tables): `cache`, `cache_locks`, `failed_jobs`, `job_batches`, `jobs`, `migrations`, `password_reset_tokens`, `permissions`, `roles`, `sessions`, `tenants`.
- **Soft Deletes:** **28** domain tables implement `deleted_at` soft deletion (`employees`, `departments`, `companies`, `payroll_runs`, `employee_loans`, etc.).
- **Test-Environment Divergence Risk:** `phpunit.xml` runs exclusively on `sqlite` `:memory:`. MySQL-specific column types, strict mode errors, SQL `ONLY_FULL_GROUP_BY`, index key lengths, and JSON/enum behaviors are **never** exercised during `php artisan test`.

---

## 2. Primary Key Standard & Architecture Violations

Per `docs/rules/AGENT_RULES.md` (Rule 3.2): *"Primary keys are ULIDs — never auto-increment integers."*

| Findings | Observed Tables (`EXTRA = auto_increment`) | Impact |
| :--- | :--- | :--- |
| **Users Table Uses Auto-Increment `bigint unsigned`** | `users.id` (along with framework tables `roles`, `permissions`, `jobs`, `failed_jobs`, `migrations`) | Sequential integer user IDs are exposed in URLs (`/access-control/users/4/hod-authority`, `/users/10/reset-password`) and force `int` casts (`(int) $request->query('user_id')`, `?int $createdByUserId`), diverging from the 26-char ULID convention used across all 43 other domain models. |

---

## 3. Missing Indexes on High-Frequency Lookup Columns

Querying `INFORMATION_SCHEMA.STATISTICS` against all `*_id` columns across `ems` revealed **5 unindexed identifier columns**:

| Table | Unindexed Column | Nullable | Runtime Impact |
| :--- | :--- | :--- | :--- |
| `employees` | `biometric_device_id` | YES | Queried on every biometric punch ingestion (`RawBiometricIngestController`, `AttendanceImportService`, `AttendanceProcessingService`); causes full table scan per tenant as employee count grows. |
| `raw_biometric_punches` | `raw_user_id` | NO | Used to map staged device punches back to employees and deduplicate device logs. |
| `attendance_logs` | `device_id` | YES | Used when filtering/auditing punch logs by terminal. |
| `attendance_logs` | `raw_biometric_id` | YES | Raw device identifier column without supporting index. |
| `biometric_device_profiles` | `default_device_id` | YES | Configuration lookup identifier. |

*(Recommendation: Add a composite unique or selective index on `(tenant_id, biometric_device_id)` on `employees` once nullable empty strings are normalized, and composite index `(tenant_id, raw_user_id)` on `raw_biometric_punches`.)*

---

## 4. Data Integrity & Referential Anomalies (Live `ems` Inspection)

Read-only inspection of live `ems` records identified the following integrity gaps:

1. **Missing Employee Emails Breaking Email-Keyed Joins (`EMPLOYEES_NULL_EMAIL = 5`):**
   - Out of 7 active employees in `ceylon-tea`, **5** (`1002 Nimal Perera`, `1003 Sunil Shantha`, `1004 Anura Silva`, `2001 Dilani Fernando`, `3002 Kasun Rajapakshe`) have `employees.email = NULL` (and `users.email = NULL`), linked properly via `users.employee_id`.
   - Meanwhile, `LeaveService`, `AttendanceRegularizationService`, `ShiftSwapService`, `EmployeeEvaluationController`, and `AccessControlController` still look up HOD/employee relationships via `email` matching instead of `users.employee_id`. Any HOD without matching `email` silently loses team routing.
2. **Demo Credential vs Employee Number Formatting Mismatch:**
   - All 7 seeded employees store bare numeric `emp_no` (`1001`, `1002`, `1003`, `1004`, `2001`, `3001`, `3002`), while `Users` login supports `EMP1001`/`1001`; `EMP1002` login failed in Chrome with default demo credentials (`These credentials do not match our records`), whereas `EMP1001` and `EMP1003` succeeded.
   - Because `LoginRequest` does not scope `emp_no` lookup by tenant, two tenants creating `1001` introduce cross-tenant authentication collision risk (since `employees.emp_no` is unique per tenant, not globally unique).
3. **Orphaned Loan & Adjustment States on Draft Payroll Deletion:**
   - `PayrollCalculationService::processPayroll` updates `employee_loan_installments.status` from `'scheduled'` to `'deducted'` (and decrements `employee_loans.remaining_balance`) and sets `payroll_monthly_adjustments.status = 'processed'` as soon as a **`draft`** `PayrollRun` is saved.
   - `PayrollRunController::destroy` deletes `draft` runs **without** rolling back those foreign rows, leaving orphan `'deducted'` installments pointing to deleted or non-existent payroll run references and permanently altered loan balances.
4. **Status Enum Mismatch Between Payroll & Portal Queries:**
   - `PayrollCalculationService` and `StaffLoanService` set `employee_loan_installments.status = 'deducted'`.
   - `PortalController::myPayslips:374` counts paid loan installments via `where('status', 'paid')` — guaranteed to return `0` in all cases.
5. **Global Tax Slabs Without Tenant Override UI (`apit_tax_slabs`):**
   - `apit_tax_slabs` contains 7 rows for `tax_year = "2025/2026"` with `tenant_id = null` (0% up to 1.2M, 6%–36% progressive up to >3.7M). No admin UI exists to update tax years/slabs when statutory tax law changes.
6. **Public Holiday `tenant_id` Reliance on Global Scope:**
   - `AttendanceProcessingService` lines `1648` and `1759` query `PublicHoliday` relying only on `TenantScope` instead of explicit `->where('tenant_id', ...)` defense-in-depth, risking empty/wrong results in unauthenticated CLI/queue contexts if container tenant binding is unset.
7. **Attendance Logs & Carbon String Comparison Mismatch:**
   - `AttendanceProcessingService::reconcileMonthlySchedules:1665` calls `$empRosters->firstWhere('roster_date', $dateStr)`. Because `RosterEntry` casts `'roster_date' => 'date:Y-m-d'` (returning a `Carbon` instance), strict/loose comparison against `'YYYY-MM-DD'` fails to match entries consistently (unlike `RosterService:220-224` which normalizes via `toDateString()`).
8. **Empty `tenant_settings` in Live Seed & Ignored Cut-Off Configuration:**
   - `tenant_settings` in `ems` is `[]` (empty). Even when configured via `PayrollRunController::updateSettings` (`payroll_cutoff_mode`, `payroll_cutoff_start_day`, `payroll_cutoff_end_day`), `PayrollCalculationService` ignores custom cut-off ranges and hardcodes calendar `1st` to `endOfMonth()`.
