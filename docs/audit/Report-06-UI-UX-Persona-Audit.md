# Report 06 – UI/UX Audit Across Three HR Personas (+ ESS)

Evaluated through live Chrome DevTools walkthroughs of the active application (`http://127.0.0.1:8000`) and inspection of `AuthenticatedLayout.tsx` and page components.

---

## 1. Persona 1: Senior HR Manager (`Company Owner` / `HR Manager`)

**Goals:** Oversee compliance, approve final payroll & exceptions, verify department HOD authority, audit system access.

- **Positive Observations:**
  - Consistent dark/light visual hierarchy, clean stat cards, clear tabular layouts across Payroll Runs, Daily Attendance Ledger, Work Calendar, and Variable Inputs.
  - Payroll lock badge on Duty Roster prevents accidental post-payroll roster edits.
- **Pain Points & UX/Business Defects:**
  - **Fake Dashboard Readiness (`DashboardService`):** Executive Dashboard displays `"Statutory Compliant"` and `payrollStatus.is_ready = true` even when 0 attendance logs, 0 biometric PINs mapped (`7/7 Missing PINs` observed on `/attendance/import`), or unresolved anomalies exist.
  - **Wrong Statutory Calendar Silently Trusted:** On `/work-calendar` for `2026`, Sri Lankan lunar holidays show 2024 dates (e.g., `"2026-03-29 Sunday Good Friday"`, `"2026-01-25 Duruthu Poya"`). A Senior HR Manager relies on this table because the UI explicitly states: *"Work calendar drives overtime multipliers (2.0x on Poya/Statutory)"*.
  - **Misleading Access Control Copy & Broken Revoke Semantics:** On `/access-control`, the header reads `"44 STANDARD CAPABILITIES"` (actual catalog has 75). More critically, revoking a `Supervisor` HOD's authority via `"Revoke All"` removes direct grants while leaving role-inherited HOD permissions silently active — giving HR false confidence that access was removed.
  - **Unauthenticated & Cross-Role Exposure:** Executive data (payroll, user list, bank accounts in custom reports) is reachable without authentication or by lower roles, making executive governance unsafe.
  - **Browser Title Polish:** Every Inertia view appends `"- EMS"` to titles that already include `"— EMS"` (e.g., `"Work Calendar & Public Holidays — EMS - EMS"`).

---

## 2. Persona 2: HR Executive / Payroll & Attendance Officer

**Goals:** Manage daily attendance, import biometric punches, resolve anomalies, verify variable adjustments, run monthly payroll, generate payslips/bank exports.

- **Positive Observations:**
  - Dedicated templates (`ZKTeco`, `Hikvision`, `Realand`, `CSV`) and preview/staging workflow on `/attendance/import` reduce onboarding friction.
  - Variable Inputs month/year switcher, Addition/Deduction tabs, and Pay Items statutory presets (`BRA 2005`, `BRA 2016`) align cleanly with Sri Lankan payroll practice.
- **Pain Points & Workflow Traps:**
  - **Cut-Off Cycle Configuration Illusion:** HR can configure a custom attendance cut-off cycle (e.g., 21st to 20th) in Payroll Settings, yet `PayrollCalculationService` silently runs 1st–30th/31st, producing mismatched OT/no-pay totals relative to the Timesheet screen.
  - **Draft Payroll Deletion Traps:** Clicking `"Delete"` on a `draft` payroll run succeeds in UI without warning or rollback, yet leaves staff loan installments permanently marked `'deducted'` and variable adjustments marked `'processed'`. Recreating the draft skips those already-processed deductions!
  - **Overtime Approval Bypass by Default:** `payroll_require_approved_ot` defaults to `false`, meaning raw unapproved attendance OT flows directly into salary payouts unless HR discovers and flips the hidden flag.
  - **Late Employee Payroll Drop:** Employees flagged `'late'` on a day are neither counted in worked days nor no-pay days in `PayrollCalculationService`, silently distorting daily-rate payouts.
  - **Half-Day & Short Leave Collateral Damage:** Approving a half-day leave overwrites actual biometric worked hours to `4.00` and zeroes OT hours, erasing legitimate extra work performed on the working half of that day.
  - **Missing PIN & Empty Profile Friction:** `/attendance/import` warns `Missing PINs 7 / 7` in seeded demo state, yet Shift Groups/Patterns (`0 patterns`) and Biometric Import lack a single guided setup checklist connecting Shifts -> Patterns -> Roster -> PIN Mapping -> Import.

---

## 3. Persona 3: Basic / Inexperienced HR User & Regular Staff / Supervisor (`EMP1001`, `EMP1003`)

**Goals:** Understand allowed actions immediately, view personal attendance/leaves/payslips, submit regularizations, or review team requests without risking accidental admin changes.

- **Critical Navigation & Clarity Failures Observed in Chrome:**
  1. **Supervisor (`EMP1001`) Sees Full Payroll, User Management & Access Control Sidebar:** In live browser testing as `Saman Kumara (Supervisor)`, the sidebar exposed `WORKFORCE & ORG -> User Accounts, Roles & Permissions, Company Profile`, `PAYROLL & FINANCE -> Payroll Runs, Pay Items Master, Loans & Advances, Variable Inputs`, and `INTELLIGENCE & REPORTS -> Custom HR Builder`. Clicking `/settings/biometric` threw an abrupt HTTP `403 Forbidden`, while `/payroll` and `/evaluations` opened wide open! An inexperienced supervisor can easily wander into company payroll.
  2. **Staff (`EMP1003`) Lands on Executive Management Dashboard (`/dashboard`):** Immediately after login as `Sunil Shantha (Staff)`, `/dashboard` loaded `"Add Employee"`, `"Import Attendance"`, `"Review approvals ->"`, `"Total Staff: 7"`, and company pending leaves — despite the sidebar only showing `"MY SELF-SERVICE"`. Even worse, visiting `/admin/dashboard` directly allowed `Staff` to see the **Super Admin Platform Hub**!
  3. **Contradictory Attendance Truth Between ESS Screens (`BUG-029`):**
     - On `/portal/dashboard`, past non-rostered weekends and holidays show `"General Shift | Absent"` for `EMP1003` — scaring a basic employee into thinking they were marked absent on Sundays!
     - On `/portal/attendance`, `EMP1001` saw `0/0` days while having an active roster/timeline.
  4. **Missing Self-Service Links for Granted Permissions:** Staff have `'evaluation.view_own'` and `'shift_swap.request'` in `PermissionCatalog`, but no ESS navigation item exists for either; clicking HOD `"Shift Swap Reviews"` yields `403`.
  5. **Accessibility Console Warnings:** Chrome DevTools reported `No label associated with a form field` and `A form field element should have an id or name attribute` across `/work-calendar`, `/roster/patterns`, `/payroll/variable-inputs`, `/attendance/import`, `/evaluations`, and `/admin/access-control`, degrading keyboard/screen-reader usability.
  6. **Dead `/employee/login` Expectations:** Although `Auth/EmployeeLogin.tsx` exists in source, `/employee/login` returns `404 Not Found`; everyone uses unified `/login`.
