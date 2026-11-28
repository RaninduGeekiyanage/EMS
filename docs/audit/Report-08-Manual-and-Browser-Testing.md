# Report 08 – Manual & Browser-Based Testing Report

## 1. Environment & Methodology

- **Target URL:** `http://127.0.0.1:8000` (Laravel 11 PHP 8.4 + Vite HMR `:5173` + MySQL `ems`).
- **Browser Automation Tool:** Chrome DevTools MCP using **4 completely isolated browser contexts** (`audit-unauth`, `audit-owner`, `audit-staff`, `audit-superadmin`) to guarantee zero cookie cross-contamination.
- **Safety Constraint:** Strictly non-destructive `GET` inspection, UI state verification, role-navigation testing, console error checks, and network status monitoring. Routes known to auto-mutate on GET (e.g., `/company/profile` `getOrCreateCompany()`) were intentionally avoided in live clicks and verified via source inspection.
- All 4 audit browser tabs were closed cleanly at the end of testing.

---

## 2. Multi-Role Test Matrix & Observed Results

| Context / User | Tested Route | HTTP Status | Expected Behavior | Actual Observed Browser Behavior | Console / Network Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`audit-unauth`** (Logged Out) | `/employees?tenant=ceylon-tea` | **200 OK** | Redirect `302` to `/login` | **PASS-THROUGH LEAK:** Full employee directory rendered unauthenticated. | Clean JS, 200 GET |
| **`audit-unauth`** (Logged Out) | `/payroll`, `/users`, `/reports/custom`, `/leave/requests`, `/payroll/loans` | **200 OK** | Redirect `302` to `/login` | **PASS-THROUGH LEAK:** Unauthenticated session retained `tenant_id` from `?tenant=` and opened Payroll Runs, User Accounts, Report Builder, Leaves, and Staff Loans! | 200 GET on all 5 URLs |
| **`audit-unauth`** (Logged Out) | `/portal/login` | **404** | Either login page or 404 if unified `/login` | Returned `404 Not Found`; `Auth/EmployeeLogin.tsx` is orphaned dead code. | Console 404 error |
| **`audit-owner`** (`owner@ceylon-tea.com`) | `/dashboard`, `/attendance/daily?date=2026-09-15`, `/departments`, `/work-calendar`, `/roster/patterns`, `/payroll/variable-inputs`, `/attendance/import` | **200 OK** | Full workspace visible | Pages loaded cleanly with layout & metrics. **Defects observed:**<br>• `/work-calendar` 2026 showed `2026-03-29 Sunday Good Friday` & `2026-01-25 Duruthu Poya` (2024 dates)<br>• `/attendance/import` showed `Missing PINs 7/7`<br>• `/roster/patterns` showed `0` patterns<br>• Page titles duplicated `"— EMS - EMS"` | Form field a11y issues (`No label associated with a form field`, missing `id`/`name`) |
| **`audit-staff`** (`EMP1001` Saman Kumara — Supervisor / SEC HOD) | `/evaluations`, `/shifts`, `/payroll`, `/admin/dashboard` | **200 OK** | Allowed `/evaluations`, `/shifts`; **blocked (`403`)** on `/payroll` & `/admin/dashboard` | **RBAC BYPASS:** Supervisor loaded `/payroll` **200 OK** AND `/admin/dashboard` **200 OK** (with `"Work as Admin"` button!). Sidebar displayed full Finance/Payroll, User Accounts, Access Control, Company Profile, and Report Builder links! | Console clean on bypasses |
| **`audit-staff`** (`EMP1001`) | `/settings/biometric`, `/roster/shift-swaps` | **403** | Allowed or denied per policy | Properly blocked with `403 Forbidden` (because route middleware checks explicit permissions on these two). | Console 403 expected |
| **`audit-staff`** (`EMP1001`) | `/portal/attendance` | **200 OK** | Displays rostered/punch timeline | Rendered `0/0` worked days despite active roster/schedule context. | Clean JS |
| **`audit-staff`** (`EMP1002`) | `/login` | **422 / Error** | Login with demo `EMP1002` / `123456` | Failed with `"These credentials do not match our records"` (whereas `EMP1001` & `EMP1003` logged in). In `ems`, `employees.emp_no` is `'1002'` and `users.email = NULL`. | Validation error |
| **`audit-staff`** (`EMP1003` Sunil Shantha — Staff) | `/dashboard` | **200 OK** | Redirect to `/portal/dashboard` or limited ESS view | **DATA LEAK:** Displayed company `"Total Staff: 7"`, `"Pending Leaves"`, `"Add Employee"` link (`/employees/create`), `"Import Attendance"` link, and `"Review approvals"`! | Clean JS |
| **`audit-staff`** (`EMP1003`) | `/portal/dashboard` | **200 OK** | Accurate rest/holiday vs absent status | **UI LOGIC DEFECT:** Marked past non-rostered weekends (Sundays) and holidays as `"General Shift \| Absent"`. | Clean JS |
| **`audit-staff`** (`EMP1003`) | `/admin/dashboard` | **200 OK** | **403 Forbidden** | **CRITICAL BYPASS:** `Staff` role accessed Super Admin Platform Hub `200 OK`. | Clean JS |
| **`audit-superadmin`** (`ranindu.rag@gmail.com`) | `/admin/dashboard`, `/admin/access-control` | **200 OK** | Full Super Admin tenant & permission governance | Rendered all tenant overview metrics, module toggles, and 75-permission Access Control matrix cleanly. | 2 form field `id`/`name` console issues |

---

## 3. Summary of Browser & Frontend Console Findings

- **Runtime JavaScript Errors:** None encountered during rendered Inertia navigations; Vite HMR (`[::1]:5173`) served modules cleanly when `public/hot` was present. (However, **`npx tsc --noEmit` fails offline** with 6 type errors across 3 TSX files, which would block `npm run build` / TypeScript pipelines).
- **Accessibility / DOM Hygiene Issues (Chrome DevTools):** Nearly every data table / filter bar logged `A form field element should have an id or name attribute` and `No label associated with a form field` (`work-calendar`, `roster/patterns`, `payroll/variable-inputs`, `attendance/import`, `evaluations`, `admin/access-control`).
- **Document Title Formatting Bug:** Consistent `"— EMS - EMS"` duplicate suffix visible in browser tabs across `/dashboard`, `/departments`, `/work-calendar`, and `/attendance/daily`.
