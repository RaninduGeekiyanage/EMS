# Report 10 – Missing Requirements & Module Recommendations

Requirements are strictly separated into urgent functional gaps vs Sri Lankan regulatory needs vs optional future scope (excluding full general-ledger accounting per scope boundary).

---

## 1. Critical Missing Security & Governance Features (Required Before Production)

1. **Tenant Route Authentication & Strict Authorization Matrix:** Wrapping tenant routes in `'auth'`, eliminating `user() === null` FormRequest/controller bypasses, adding `superadmin` middleware on `/admin/*`, and removing guest `?tenant=` query switching.
2. **Scoped Biometric Device Authentication:** Per-tenant or per-device webhook secret management UI (`BiometricDeviceProfile` token rotation) instead of a single optional global `BIOMETRIC_API_KEY`.
3. **Immutable Payroll Finalization & Audit Trail:** Explicit status transition guards (`draft -> approved -> locked -> paid`) with automatic loan/adjustment reversal when cancelling or deleting a `draft` payroll run.
4. **Private Signed Attachment Downloads:** Authenticated controller endpoint streaming uploaded regularization / leave / employee documents from `local` private storage.

---

## 2. Partially Implemented Features Requiring Completion

1. **ESS Self-Service Endpoints & Views for Existing Permissions:**
   - Complete **`My Appraisals`** (`evaluation.view_own` — already in `PermissionCatalog`) so staff can read confirmed KPI evaluations.
   - Complete **`My Shift Swaps`** (`shift_swap.request` — already in `PermissionCatalog`) so employees can propose swaps to peers/HOD without hitting `403` on `/roster/shift-swaps`.
2. **HOD Authority True Revocation:** Make Access Control `"Revoke All"` / individual toggles truly override `Supervisor` role defaults (either move HOD approvals out of base `Supervisor` role into a dedicated HOD role/grants, or add explicit model deny/flag).
3. **Custom Payroll Cut-Off Execution:** Connect `payroll_cutoff_mode` / `start_day` / `end_day` settings (already saved via `PayrollRunController::updateSettings`) to `PayrollCalculationService`, `AttendanceTimesheetController`, and `AttendanceRegularizationController::freezePeriod`.
4. **Real Executive Dashboard Readiness Checks:** Replace hardcoded `payrollStatus.is_ready = true` in `DashboardService` with live checks (unmapped biometric PINs, pending regularizations, unresolved anomalies, pending leaves, unapproved OT).
5. **Employee Self-Service Password/Profile Flow:** Decide cleanly between removing orphaned `Auth/EmployeeLogin.tsx` or exposing `/employee/login` with clear tenant selector.

---

## 3. Sri Lankan HR & Statutory Compliance Considerations

Evaluated against **Shop and Office Employees Act (No. 19 of 1954)**, **Wages Boards Ordinance**, **EPF Act No. 15 of 1958**, **ETF Act No. 46 of 1980**, and **IRD APIT (2025/2026)**:

| Domain | Current Coverage in EMS | Missing / Needs Adjustment | Classification |
| :--- | :--- | :--- | :--- |
| **EPF (8% / 12%) & ETF (3%) Calculation** | Supports `is_epf_member`, company EPF flag, per-item `is_epf_eligible` & `is_etf_eligible` flags. | ETF currently multiplies `3%` by `$grossPay` instead of ETF-eligible earnings (`BUG-017`). | **Defect to Fix** |
| **Monthly Statutory Schedules & Remittance Exports (C-Form, R4/ETF Return, APIT T-10)** | Computes amounts per `PayrollEmployee` & generates bank transfer files. | **Missing statutory return exports:** No EPF **C-Form** PDF/TXT export, no **ETF R4 Monthly Remittance** return, and no **APIT Monthly/Annual T-10** certificate export. | **Legally Valuable Missing Requirement** |
| **Shop & Office vs Wages Board OT & Holiday Rules** | `employment_category` (`shop_and_office`, `wages_board`) stored on `employees`; `WorkCalendar` tags `statutory`, `poya`, `mercantile`; `OvertimeCalculationService` has day-type multipliers. | 1) Seeded Sri Lankan holiday dates are frozen at 2024 lunar dates (`BUG-024`)<br>2) **No Shop & Office weekly 45-hour / Poya 1.5x–2x + lieu-day policy differentiation** enforced automatically vs Wages Board 48-hour rules<br>3) **No Poya / Statutory holiday worked lieu-day auto-credit** toggle tied to Comp-Off. | **Partial / Domain Gap** |
| **Earned / Pro-Rata First-Year Annual Leave (Shop & Office Act)** | `LeaveService` has annual entitlement tables (`14`, `10`, `7`, `4` by quarter joined) and casual/medical/maternity types. | Verify exact UI controls for **half-pay / no-pay leave conversion**, **carry-forward & encashment caps**, and **Year-End Leave Balance Rollover command**. | **Needs Verification / Partial** |
| **APIT Tax Slab Year Maintenance** | `apit_tax_slabs` supports `tax_year = '2025/2026'` (`0%` up to `1.2M`, `6%`–`36%` up to `>3.7M`). | No Admin UI to clone/configure new IRD fiscal year slabs (`2026/2027+`) or employee APIT primary/secondary employment table selection. | **Operational Gap** |
| **Gratuity Provision / Final Settlement** | Resigned/terminated statuses exist on `employees`. | No final settlement calculator (Payment of Gratuity Act No. 12 of 1983 for 5+ years: `0.5 month * years`, notice pay, leave encashment). | **Missing (Optional / Phase 2 HR)** |

---

## 4. Recommended Operational & UX Improvements

1. **Guided Company Onboarding Checklist:** Auto-surface sequential setup progress on Dashboard (`Company Profile -> Branches & Depts -> Work Calendar (Year Verified) -> Shifts & Patterns -> Employee Biometric PINs`).
2. **Pre-Payroll Readiness & Zero-Attendance Safeguard:** Before saving a payroll run, display a blocking summary listing active staff with `0` attendance logs, unapproved OT hours, unapproved leave requests, and unresolved anomalies.
3. **Bulk Employee CSV Import & Document Vault:** Currently employees must be created one by one; a validated CSV/Excel employee import + secure NIC/appointment letter upload vault will dramatically speed client onboarding.
4. **Scheduled Attendance & Accrual Jobs:** Schedule `attendance:process-daily` cleanly in `routes/console.php` with per-tenant failure logging (`Log`/alerting).
5. **Dual-Database CI Gate:** Run PHPUnit against MySQL (`ems_test`) + `npx tsc --noEmit` on every commit/PR.

---

## 5. Optional Future Enhancements (Out of Immediate Recovery Scope)

- Shift-level minimum headcount alerts & automated overtime pre-approval requests from ESS.
- Multi-currency payroll or foreign remittance support (not needed for local LKR baseline).
- Direct biometric device TCP push agent / ADMS push protocol middleware beyond file/webhook ingestion.
- Payslip email dispatch queue (`Mail`) with password-protected PDF attachments (NIC-based password).
- *Explicitly excluded per scope:* Double-entry General Ledger (GL) or full accounting suite.
