import React, { useLayoutEffect, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import ThemeToggle from '@/Components/ThemeToggle';
import FontSizeToggle from '@/Components/FontSizeToggle';
import {
    LayoutDashboard,
    Building2,
    FolderTree,
    Users,
    Clock,
    CalendarDays,
    CalendarRange,
    FileSpreadsheet,
    CalendarCheck,
    Calendar,
    Palmtree,
    DollarSign,
    ShieldAlert,
    LogOut,
    ChevronLeft,
    ChevronRight,
    Menu,
    X,
    UserCheck,
    ArrowLeftRight,
    CheckCircle2,
    AlertCircle,
    AlertTriangle,
    ShieldCheck,
    Sparkles,
    ArrowLeft,
    FileText,
    Cpu,
    SlidersHorizontal,
    Fingerprint,
    Receipt,
    CreditCard,
    Percent,
    Award,
} from 'lucide-react';

interface AuthProps {
    user: {
        id: number;
        name: string;
        email: string;
        tenant_id: string | null;
        is_super_admin: boolean;
        is_company_owner: boolean;
        roles: string[];
        permissions?: string[];
        is_hod?: boolean;
        can_manage?: boolean;
    } | null;
    tenant: {
        id: string;
        name: string;
        slug: string;
        is_active: boolean;
        is_ams_enabled: boolean;
        is_payroll_enabled: boolean;
    } | null;
    is_impersonating: boolean;
}

interface PageProps {
    auth: AuthProps;
    flash: {
        status?: string;
        success?: string;
        error?: string;
    };
    [key: string]: any;
}

interface LayoutProps {
    title?: string;
    backUrl?: string;
    showBackButton?: boolean;
    fullHeight?: boolean;
    children: React.ReactNode;
}

const SIDEBAR_SCROLL_KEY = 'ems_sidebar_scroll';

export default function AuthenticatedLayout({
    title,
    backUrl,
    showBackButton,
    fullHeight = false,
    children,
}: LayoutProps) {
    const { auth, flash } = usePage<PageProps>().props;
    const [collapsed, setCollapsed] = useState<boolean>(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('ems_sidebar_collapsed') === 'true';
        }
        return false;
    });
    const [mobileOpen, setMobileOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);

    const desktopNavRef = useRef<HTMLElement | null>(null);
    const mobileNavRef = useRef<HTMLElement | null>(null);

    // Restore sidebar scroll position synchronously before paint so clicking menu items never snaps back to top
    useLayoutEffect(() => {
        if (typeof window === 'undefined') return;
        const saved = sessionStorage.getItem(SIDEBAR_SCROLL_KEY);
        if (saved !== null) {
            const top = Number(saved);
            if (!Number.isNaN(top) && desktopNavRef.current) {
                desktopNavRef.current.scrollTop = top;
            }
        }
    }, []);

    const handleNavScroll = (e: React.UIEvent<HTMLElement>) => {
        if (typeof window !== 'undefined') {
            sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(e.currentTarget.scrollTop));
        }
    };

    const persistNavScroll = () => {
        if (typeof window !== 'undefined' && desktopNavRef.current) {
            sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(desktopNavRef.current.scrollTop));
        }
    };

    const toggleCollapsed = () => {
        const next = !collapsed;
        setCollapsed(next);
        localStorage.setItem('ems_sidebar_collapsed', String(next));
    };

    const handleLogout = (e: React.FormEvent) => {
        e.preventDefault();
        router.post('/logout');
    };

    const handleExitImpersonation = () => {
        router.post('/admin/impersonate/exit');
    };

    const { url } = usePage();
    const currentPath = (url || (typeof window !== 'undefined' ? window.location.pathname : '')).split('?')[0];

    const isLinkActive = (path: string) => {
        if (path === '/dashboard' || path === '/admin/dashboard') {
            return currentPath === path;
        }
        if (path === '/roster') {
            return (
                currentPath === '/roster' ||
                (currentPath.startsWith('/roster/') &&
                    !currentPath.startsWith('/roster/patterns') &&
                    !currentPath.startsWith('/roster/shift-swaps'))
            );
        }
        return currentPath === path || currentPath.startsWith(`${path}/`);
    };

    const navItemClass = (path: string, isMobile = false) => `
        flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition duration-150 group
        ${!isMobile && collapsed ? 'justify-center px-2' : ''}
        ${isLinkActive(path)
            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/25 font-semibold ring-1 ring-indigo-500/40'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900/80'}
    `;

    const isSuperAdmin = Boolean(auth?.user?.is_super_admin);
    const isOwner = Boolean(auth?.user?.is_company_owner);
    const userPermissions = auth?.user?.permissions ?? [];
    const hasPerm = (permission: string) => isSuperAdmin || isOwner || userPermissions.includes(permission);
    const hasAnyPerm = (list: string[]) => isSuperAdmin || isOwner || list.some((p) => userPermissions.includes(p));

    const isHod = Boolean(
        hasAnyPerm([
            'attendance.hod_approve_ot',
            'attendance.hr_confirm_ot',
            'attendance.hod_approve_regularization',
            'attendance.hr_confirm_regularization',
            'leave.approve',
            'shift_swap.approve_department',
            'shift_swap.approve_all',
            'evaluation.hod_submit',
            'evaluation.hr_review',
            'evaluation.view',
            'hr.bypass_all',
        ]) ||
        (auth?.user?.is_hod && !userPermissions.length) ||
        isSuperAdmin ||
        isOwner
    );

    const canManage = Boolean(
        auth?.user?.can_manage ||
        auth?.user?.roles?.includes('Company Admin') ||
        auth?.user?.roles?.includes('HR Manager') ||
        auth?.user?.roles?.includes('HR Executive') ||
        isSuperAdmin ||
        isOwner
    );

    const canAccessExecutiveDashboard = Boolean(
        isSuperAdmin ||
        isOwner ||
        auth?.user?.roles?.includes('Company Admin') ||
        auth?.user?.roles?.includes('HR Manager') ||
        auth?.user?.roles?.includes('HR Executive') ||
        hasAnyPerm(['payroll.view', 'user.view', 'access-control.view', 'employee.create'])
    );

    const canAccessWorkforceSection = hasAnyPerm([
        'employee.create',
        'employee.update',
        'department.create',
        'department.update',
        'company.update',
        'user.view',
        'user.manage',
        'access-control.view',
        'access-control.manage',
    ]);

    const canAccessAmsSection = Boolean(
        auth?.tenant?.is_ams_enabled &&
        hasAnyPerm(['shift.view', 'roster.view', 'attendance.view', 'attendance.import', 'work-calendar.view'])
    );

    const canAccessPayrollSection = Boolean(
        auth?.tenant?.is_payroll_enabled &&
        hasPerm('payroll.view')
    );

    const canAccessReportsSection = hasAnyPerm([
        'employee.view-sensitive',
        'payroll.view',
        'user.view',
        'employee.create',
    ]);

    const canAccessAttendanceSettings = Boolean(
        isSuperAdmin ||
        isOwner ||
        auth?.user?.roles?.includes('Company Admin') ||
        hasAnyPerm(['attendance.settings.view', 'attendance.settings.manage'])
    );

    const canAccessBiometricSettings = Boolean(
        isSuperAdmin ||
        isOwner ||
        auth?.user?.roles?.includes('Company Admin') ||
        hasAnyPerm(['biometric-device.view', 'biometric-device.manage'])
    );

    const canAccessSettings = Boolean(canAccessBiometricSettings || canAccessAttendanceSettings);

    const shouldShowBack = showBackButton !== undefined
        ? showBackButton
        : Boolean(backUrl || (currentPath && currentPath !== '/dashboard' && currentPath !== '/admin/dashboard' && currentPath !== '/'));

    const handleBack = () => {
        if (backUrl) {
            router.visit(backUrl);
        } else if (typeof window !== 'undefined' && window.history.length > 1) {
            window.history.back();
        } else {
            router.visit(auth?.user?.is_super_admin && !auth?.tenant ? '/admin/dashboard' : '/dashboard');
        }
    };

    const cleanTitle = title ? title.replace(/\s+[—-]\s+EMS$/i, '') : 'Workspace';

    const renderNavSections = (isMobile: boolean) => {
        const showLabels = isMobile || !collapsed;
        const onLinkClick = () => {
            persistNavScroll();
            if (isMobile) setMobileOpen(false);
        };

        return (
            <>
                {canAccessExecutiveDashboard && (
                    <div className="space-y-0.5">
                        {showLabels && (
                            <p className="px-2.5 text-[0.625rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                                Executive Suite
                            </p>
                        )}
                        <Link href="/dashboard" className={navItemClass('/dashboard', isMobile)} title="Executive Dashboard" onClick={onLinkClick}>
                            <LayoutDashboard className="w-4 h-4 flex-shrink-0" />
                            {showLabels && <span className="truncate">Executive Dashboard</span>}
                        </Link>
                    </div>
                )}

                {/* Group 1: My Self-Service (ESS) */}
                <div className="space-y-0.5 pt-1">
                    {showLabels && (
                        <p className="px-2.5 text-[0.625rem] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider flex items-center justify-between mb-1">
                            <span>My Self-Service</span>
                            <span className="text-[0.5625rem] px-1.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-mono">ESS</span>
                        </p>
                    )}
                    <Link href="/portal/dashboard" className={navItemClass('/portal/dashboard', isMobile)} title="My Overview & Schedule Hub" onClick={onLinkClick}>
                        <LayoutDashboard className="w-4 h-4 flex-shrink-0 text-indigo-500 dark:text-indigo-400" />
                        {showLabels && <span className="truncate">My Overview</span>}
                    </Link>
                    <Link href="/portal/attendance" className={navItemClass('/portal/attendance', isMobile)} title="My Attendance & Punch Records" onClick={onLinkClick}>
                        <CalendarCheck className="w-4 h-4 flex-shrink-0 text-indigo-500 dark:text-indigo-400" />
                        {showLabels && <span className="truncate">My Attendance</span>}
                    </Link>
                    <Link href="/portal/leaves" className={navItemClass('/portal/leaves', isMobile)} title="My Leaves & Time-Off" onClick={onLinkClick}>
                        <Palmtree className="w-4 h-4 flex-shrink-0 text-teal-500 dark:text-teal-400" />
                        {showLabels && <span className="truncate">My Leaves & Absence</span>}
                    </Link>
                    <Link href="/portal/payslips" className={navItemClass('/portal/payslips', isMobile)} title="My Confidential Payslips" onClick={onLinkClick}>
                        <Receipt className="w-4 h-4 flex-shrink-0 text-emerald-500 dark:text-emerald-400" />
                        {showLabels && <span className="truncate">My Payslips</span>}
                    </Link>
                    {hasPerm('evaluation.view_own') && (
                        <Link href="/portal/evaluations" className={navItemClass('/portal/evaluations', isMobile)} title="My Performance Appraisals" onClick={onLinkClick}>
                            <Award className="w-4 h-4 flex-shrink-0 text-amber-500 dark:text-amber-400" />
                            {showLabels && <span className="truncate">My Appraisals</span>}
                        </Link>
                    )}
                </div>

                {/* Group 2: Team Approvals (HODs / Supervisors) */}
                {isHod && (
                    <div className="space-y-0.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                        {showLabels && (
                            <p className="px-2.5 text-[0.625rem] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center justify-between mb-1">
                                <span>Team Approvals</span>
                                <span className="text-[0.5625rem] px-1.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono">HOD</span>
                            </p>
                        )}
                        {hasAnyPerm(['attendance.hod_approve_ot', 'attendance.hr_confirm_ot', 'attendance.correct', 'attendance.view', 'hr.bypass_all']) && (
                            <Link href="/attendance/anomalies" className={navItemClass('/attendance/anomalies', isMobile)} title="Exceptions & Overtime Approvals" onClick={onLinkClick}>
                                <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-500" />
                                {showLabels && <span className="truncate">Exceptions & OT Approvals</span>}
                            </Link>
                        )}
                        {hasAnyPerm(['attendance.hod_approve_regularization', 'attendance.hr_confirm_regularization', 'attendance.view', 'hr.bypass_all']) && (
                            <Link href="/attendance/regularizations" className={navItemClass('/attendance/regularizations', isMobile)} title="Attendance Regularization Requests" onClick={onLinkClick}>
                                <CalendarRange className="w-4 h-4 flex-shrink-0 text-cyan-500 dark:text-cyan-400" />
                                {showLabels && <span className="truncate">Regularization Claims</span>}
                            </Link>
                        )}
                        {hasAnyPerm(['leave.approve', 'leave.manage-types', 'hr.bypass_all']) && (
                            <Link href="/leave/requests" className={navItemClass('/leave/requests', isMobile)} title="Leave Applications Review" onClick={onLinkClick}>
                                <Palmtree className="w-4 h-4 flex-shrink-0 text-teal-500 dark:text-teal-400" />
                                {showLabels && <span className="truncate">Leave Approvals</span>}
                            </Link>
                        )}
                        {hasAnyPerm(['shift_swap.view', 'shift_swap.approve_department', 'shift_swap.approve_all']) && (
                            <Link href="/roster/shift-swaps" className={navItemClass('/roster/shift-swaps', isMobile)} title="Shift Swap Review" onClick={onLinkClick}>
                                <ArrowLeftRight className="w-4 h-4 flex-shrink-0 text-indigo-500 dark:text-indigo-400" />
                                {showLabels && <span className="truncate">Shift Swap Reviews</span>}
                            </Link>
                        )}
                        {hasAnyPerm(['evaluation.view', 'evaluation.hod_submit', 'evaluation.hr_review']) && (
                            <Link href="/evaluations" className={navItemClass('/evaluations', isMobile)} title="Performance & KPI Appraisals" onClick={onLinkClick}>
                                <Award className="w-4 h-4 flex-shrink-0 text-amber-500" />
                                {showLabels && <span className="truncate">Team Appraisals</span>}
                            </Link>
                        )}
                    </div>
                )}

                {/* Group 3: Management Modules */}
                {canManage && (
                    <>
                        {canAccessWorkforceSection && (
                            <div className="space-y-0.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                                {showLabels && (
                                    <p className="px-2.5 text-[0.625rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                                        Workforce & Org
                                    </p>
                                )}
                                {hasPerm('employee.view') && (
                                    <Link href="/employees" className={navItemClass('/employees', isMobile)} title="Employees Master" onClick={onLinkClick}>
                                        <Users className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Employees Master</span>}
                                    </Link>
                                )}
                                {hasPerm('department.view') && (
                                    <Link href="/departments" className={navItemClass('/departments', isMobile)} title="Departments & HODs" onClick={onLinkClick}>
                                        <FolderTree className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Departments & HODs</span>}
                                    </Link>
                                )}
                                {hasAnyPerm(['company.update', 'company.view', 'user.view', 'employee.create']) && (
                                    <Link href="/company/profile" className={navItemClass('/company/profile', isMobile)} title="Company Profile" onClick={onLinkClick}>
                                        <Building2 className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Company Profile</span>}
                                    </Link>
                                )}
                                {hasAnyPerm(['user.view', 'user.manage']) && (
                                    <Link href="/users" className={navItemClass('/users', isMobile)} title="User Accounts" onClick={onLinkClick}>
                                        <UserCheck className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">User Accounts</span>}
                                    </Link>
                                )}
                                {hasAnyPerm(['access-control.view', 'access-control.manage']) && (
                                    <Link href="/access-control" className={navItemClass('/access-control', isMobile)} title="Roles & Permissions" onClick={onLinkClick}>
                                        <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Roles & Permissions</span>}
                                    </Link>
                                )}
                            </div>
                        )}

                        {canAccessAmsSection && (
                            <div className="space-y-0.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                                {showLabels && (
                                    <p className="px-2.5 text-[0.625rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                                        Time & Attendance
                                    </p>
                                )}
                                {hasPerm('shift.view') && (
                                    <Link href="/shifts" className={navItemClass('/shifts', isMobile)} title="Shift Definitions & Master Timings" onClick={onLinkClick}>
                                        <Clock className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Shift Master</span>}
                                    </Link>
                                )}
                                {hasPerm('roster.view') && (
                                    <>
                                        <Link href="/roster/patterns" className={navItemClass('/roster/patterns', isMobile)} title="Shift Groups & Rotation Templates" onClick={onLinkClick}>
                                            <Sparkles className="w-4 h-4 flex-shrink-0" />
                                            {showLabels && <span className="truncate">Shift Groups & Patterns</span>}
                                        </Link>
                                        <Link href="/roster" className={navItemClass('/roster', isMobile)} title="Monthly Duty Roster Calendar" onClick={onLinkClick}>
                                            <CalendarRange className="w-4 h-4 flex-shrink-0" />
                                            {showLabels && <span className="truncate">Duty Roster</span>}
                                        </Link>
                                    </>
                                )}
                                {hasPerm('attendance.view') && (
                                    <>
                                        <Link href="/attendance/daily" className={navItemClass('/attendance/daily', isMobile)} title="Daily Attendance Ledger" onClick={onLinkClick}>
                                            <CalendarCheck className="w-4 h-4 flex-shrink-0" />
                                            {showLabels && <span className="truncate">Daily Attendance</span>}
                                        </Link>
                                        <Link href="/attendance/timesheet" className={navItemClass('/attendance/timesheet', isMobile)} title="Monthly Timesheets & Reconciliation" onClick={onLinkClick}>
                                            <Calendar className="w-4 h-4 flex-shrink-0" />
                                            {showLabels && <span className="truncate">Monthly Timesheet</span>}
                                        </Link>
                                        <Link href="/attendance/logs" className={navItemClass('/attendance/logs', isMobile)} title="Biometric Raw Punch Logs" onClick={onLinkClick}>
                                            <Fingerprint className="w-4 h-4 flex-shrink-0" />
                                            {showLabels && <span className="truncate">Attendance Logs</span>}
                                        </Link>
                                    </>
                                )}
                                {hasPerm('attendance.import') && (
                                    <Link href="/attendance/import" className={navItemClass('/attendance/import', isMobile)} title="Biometric Ingestion" onClick={onLinkClick}>
                                        <FileSpreadsheet className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Biometric Import</span>}
                                    </Link>
                                )}
                                {hasPerm('work-calendar.view') && (
                                    <Link href="/work-calendar" className={navItemClass('/work-calendar', isMobile)} title="Work Calendar & Holidays" onClick={onLinkClick}>
                                        <CalendarDays className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Work Calendar & Holidays</span>}
                                    </Link>
                                )}
                            </div>
                        )}

                        {canAccessPayrollSection && (
                            <div className="space-y-0.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                                {showLabels && (
                                    <p className="px-2.5 text-[0.625rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                                        Payroll & Finance
                                    </p>
                                )}
                                <Link href="/payroll" className={navItemClass('/payroll', isMobile)} title="Payroll Runs & Disbursal" onClick={onLinkClick}>
                                    <DollarSign className="w-4 h-4 flex-shrink-0" />
                                    {showLabels && <span className="truncate">Payroll Runs</span>}
                                </Link>
                                <Link href="/payroll/pay-items" className={navItemClass('/payroll/pay-items', isMobile)} title="Pay Items Master & Formulas" onClick={onLinkClick}>
                                    <Receipt className="w-4 h-4 flex-shrink-0" />
                                    {showLabels && <span className="truncate">Pay Items Master</span>}
                                </Link>
                                <Link href="/payroll/loans" className={navItemClass('/payroll/loans', isMobile)} title="Staff Loans & Advances Ledger" onClick={onLinkClick}>
                                    <CreditCard className="w-4 h-4 flex-shrink-0" />
                                    {showLabels && <span className="truncate">Loans & Advances</span>}
                                </Link>
                                <Link href="/payroll/variable-inputs" className={navItemClass('/payroll/variable-inputs', isMobile)} title="Monthly Variable Inputs & Adjustments" onClick={onLinkClick}>
                                    <Percent className="w-4 h-4 flex-shrink-0" />
                                    {showLabels && <span className="truncate">Variable Inputs</span>}
                                </Link>
                            </div>
                        )}

                        {canAccessReportsSection && (
                            <div className="space-y-0.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                                {showLabels && (
                                    <p className="px-2.5 text-[0.625rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                                        Intelligence & Reports
                                    </p>
                                )}
                                <Link href="/reports/custom" className={navItemClass('/reports/custom', isMobile)} title="Custom HR Report Builder" onClick={onLinkClick}>
                                    <FileText className="w-4 h-4 flex-shrink-0" />
                                    {showLabels && <span className="truncate">Custom HR Builder</span>}
                                </Link>
                            </div>
                        )}

                        {canAccessSettings && (
                            <div className="space-y-0.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                                {showLabels && (
                                    <p className="px-2.5 text-[0.625rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                                        Settings
                                    </p>
                                )}
                                {canAccessBiometricSettings && (
                                    <Link href="/settings/biometric" className={navItemClass('/settings/biometric', isMobile)} title="Biometric Device Configuration" onClick={onLinkClick}>
                                        <Cpu className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Biometric Config</span>}
                                    </Link>
                                )}
                                {canAccessAttendanceSettings && (
                                    <Link href="/settings/attendance" className={navItemClass('/settings/attendance', isMobile)} title="Attendance Policy & Engine Settings" onClick={onLinkClick}>
                                        <SlidersHorizontal className="w-4 h-4 flex-shrink-0" />
                                        {showLabels && <span className="truncate">Attendance Settings</span>}
                                    </Link>
                                )}
                            </div>
                        )}
                    </>
                )}

                {auth?.user?.is_super_admin && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1">
                        {showLabels && (
                            <p className="px-2.5 text-[0.625rem] font-semibold text-amber-600 dark:text-amber-400/80 uppercase tracking-wider">
                                Platform Hub
                            </p>
                        )}
                        <Link
                            href="/admin/dashboard"
                            className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-amber-300 dark:border-amber-500/20 transition ${!showLabels ? 'justify-center' : ''}`}
                            onClick={onLinkClick}
                            title="Super Admin Panel"
                        >
                            <ShieldAlert className="w-4 h-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                            {showLabels && <span className="truncate">Super Admin Panel</span>}
                        </Link>
                        <Link
                            href="/admin/access-control"
                            className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-indigo-300 dark:border-indigo-500/20 transition ${!showLabels ? 'justify-center' : ''}`}
                            onClick={onLinkClick}
                            title="Global Access Control"
                        >
                            <ShieldCheck className="w-4 h-4 flex-shrink-0 text-indigo-600 dark:text-indigo-400" />
                            {showLabels && <span className="truncate">Global Access Control</span>}
                        </Link>
                    </div>
                )}
            </>
        );
    };

    const hasFlash = Boolean(flash?.success || flash?.error);

    return (
        <div className="h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col selection:bg-orange-500/25 selection:text-orange-950 dark:selection:bg-orange-500/35 dark:selection:text-orange-100 transition-colors duration-200">
            <Head title={cleanTitle} />

            {/* Impersonation Banner for Super Admin */}
            {auth?.is_impersonating && (
                <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 text-amber-950 px-4 py-1.5 text-xs font-bold flex items-center justify-between shadow-md z-50 shrink-0">
                    <div className="flex items-center gap-2 w-full justify-between">
                        <div className="flex items-center gap-2 truncate">
                            <ShieldAlert className="w-4 h-4 text-amber-950 animate-pulse shrink-0" />
                            <span className="truncate">
                                Super Admin Mode: Acting as Company Admin for <span className="underline">{auth.tenant?.name}</span> ({auth.tenant?.slug})
                            </span>
                        </div>
                        <button
                            onClick={handleExitImpersonation}
                            className="bg-slate-950 text-amber-300 hover:bg-slate-900 px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition shadow shrink-0"
                        >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            Exit to Super Admin
                        </button>
                    </div>
                </div>
            )}

            <div className="flex-1 flex min-h-0 overflow-hidden">
                {/* Desktop Sidebar */}
                <aside
                    className={`hidden lg:flex flex-col shrink-0 h-full overflow-hidden border-r border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/90 backdrop-blur-md transition-all duration-300 z-30 ${
                        collapsed ? 'w-16' : 'w-56 xl:w-60'
                    }`}
                >
                    {/* Brand / Company Header */}
                    <div className="h-12 shrink-0 border-b border-slate-200 dark:border-slate-800/80 px-3 flex items-center justify-between">
                        <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-sky-500 flex-shrink-0 flex items-center justify-center shadow-md shadow-indigo-500/20 text-white">
                                <Building2 className="w-4 h-4" />
                            </div>
                            {!collapsed && (
                                <div className="truncate">
                                    <h1 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight truncate">
                                        {auth?.tenant?.name ?? 'EMS Enterprise'}
                                    </h1>
                                    <span className="block text-[0.625rem] text-indigo-600 dark:text-indigo-400 uppercase tracking-wider font-semibold leading-tight">
                                        {auth?.user?.is_super_admin ? 'Super Admin' : (auth?.user?.roles?.[0] ?? 'Company Admin')}
                                    </span>
                                </div>
                            )}
                        </Link>
                        <button
                            onClick={toggleCollapsed}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition shrink-0"
                            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                        >
                            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                        </button>
                    </div>

                    {/* Navigation Menu Links (Scroll Persisted) */}
                    <nav
                        ref={desktopNavRef}
                        onScroll={handleNavScroll}
                        className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2.5 space-y-2.5"
                    >
                        {renderNavSections(false)}
                    </nav>

                    {/* Footer User Info */}
                    <div className="p-2 border-t border-slate-200 dark:border-slate-800/80 shrink-0">
                        <div className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                            <div className="flex items-center gap-2 overflow-hidden">
                                <div className="w-7 h-7 rounded-md bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 font-bold text-xs flex-shrink-0">
                                    {auth?.user?.name ? auth.user.name.charAt(0).toUpperCase() : 'U'}
                                </div>
                                {!collapsed && (
                                    <div className="truncate">
                                        <p className="text-[0.6875rem] font-semibold text-slate-800 dark:text-slate-200 truncate">
                                            {auth?.user?.name}
                                        </p>
                                        <p className="text-[0.625rem] text-slate-500 dark:text-slate-400 truncate">
                                            {auth?.user?.email}
                                        </p>
                                    </div>
                                )}
                            </div>
                            {!collapsed && (
                                <button
                                    onClick={handleLogout}
                                    title="Sign Out"
                                    className="p-1 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition shrink-0"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    </div>
                </aside>

                {/* Mobile Drawer Backdrop */}
                {mobileOpen && (
                    <div
                        onClick={() => setMobileOpen(false)}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
                    />
                )}

                {/* Mobile Off-Canvas Sidebar */}
                <aside
                    className={`fixed inset-y-0 left-0 w-72 bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 z-50 transform transition-transform duration-300 lg:hidden flex flex-col ${
                        mobileOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
                >
                    <div className="h-12 shrink-0 border-b border-slate-200 dark:border-slate-800 px-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-2.5 truncate">
                            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0">
                                <Building2 className="w-4 h-4" />
                            </div>
                            <div className="truncate">
                                <h1 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {auth?.tenant?.name ?? 'EMS Enterprise'}
                                </h1>
                                <span className="text-[0.625rem] text-indigo-600 dark:text-indigo-400">
                                    {auth?.user?.roles?.[0] ?? 'Company Admin'}
                                </span>
                            </div>
                        </div>
                        <button onClick={() => setMobileOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <nav
                        ref={mobileNavRef}
                        className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-2.5"
                    >
                        {renderNavSections(true)}
                    </nav>

                    <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
                        <button
                            onClick={handleLogout}
                            className="w-full py-2 px-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/40 text-red-600 dark:text-red-300 text-xs font-semibold flex items-center justify-center gap-2"
                        >
                            <LogOut className="w-4 h-4" />
                            Sign Out
                        </button>
                    </div>
                </aside>

                {/* Main Content Area (Bounded to viewport, independent scroll) */}
                <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
                    {/* Top Navigation Bar */}
                    <header className="min-h-11 fhd:min-h-12 shrink-0 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md z-20 px-3 sm:px-4 lg:px-5 py-1 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <button
                                onClick={() => setMobileOpen(true)}
                                className="lg:hidden p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900 transition shrink-0"
                                title="Open navigation menu"
                            >
                                <Menu className="w-5 h-5" />
                            </button>

                            {shouldShowBack && (
                                <button
                                    onClick={handleBack}
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-semibold transition shadow-sm active:scale-95 group shrink-0"
                                    title="Go back to previous page"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 group-hover:-translate-x-0.5 transition-transform" />
                                    <span className="hidden xs:inline">Back</span>
                                </button>
                            )}

                            {title && (
                                <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800/80 min-w-0">
                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-tight truncate">
                                        {title}
                                    </span>
                                </div>
                            )}

                            <div className="hidden md:flex items-center gap-1.5 shrink-0">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                                <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate max-w-[180px]">
                                    {auth?.tenant?.name ?? (auth?.user?.is_super_admin ? 'Super Admin System' : 'EMS Enterprise')}
                                </span>
                                <span className="text-[0.625rem] font-mono px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20">
                                    {auth?.tenant?.slug ?? 'system'}
                                </span>
                            </div>
                        </div>

                        {/* Top Bar Right: Font Size, Theme Toggle & Profile Dropdown */}
                        <div className="flex items-center gap-2 shrink-0">
                            <FontSizeToggle />
                            <ThemeToggle />

                            <div className="relative">
                                <button
                                    onClick={() => setProfileOpen(!profileOpen)}
                                    className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition"
                                >
                                    <div className="w-7 h-7 rounded-md bg-indigo-100 dark:bg-indigo-600/20 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center font-bold text-xs">
                                        {auth?.user?.name ? auth.user.name.charAt(0).toUpperCase() : 'U'}
                                    </div>
                                    <div className="hidden sm:block text-left leading-tight">
                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{auth?.user?.name}</p>
                                        <p className="text-[0.625rem] text-slate-500 dark:text-slate-400">{auth?.user?.roles?.[0] ?? (auth?.user?.is_super_admin ? 'Super Admin' : 'Staff')}</p>
                                    </div>
                                </button>

                                {profileOpen && (
                                    <div
                                        onMouseLeave={() => setProfileOpen(false)}
                                        className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl py-1.5 z-50 text-xs"
                                    >
                                        <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                                            <p className="font-semibold text-slate-900 dark:text-white">{auth?.user?.name}</p>
                                            <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 truncate">{auth?.user?.email}</p>
                                            <div className="mt-1">
                                                <span className="inline-block text-[0.625rem] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                                                    {auth?.user?.roles?.[0] ?? (auth?.user?.is_super_admin ? 'Super Admin' : 'Staff')}
                                                </span>
                                            </div>
                                        </div>

                                        {auth?.user?.is_super_admin && (
                                            <Link
                                                href="/admin/dashboard"
                                                className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 dark:text-amber-300 flex items-center gap-2"
                                                onClick={() => setProfileOpen(false)}
                                            >
                                                <ShieldAlert className="w-3.5 h-3.5" />
                                                Super Admin Panel
                                            </Link>
                                        )}

                                        <button
                                            onClick={handleLogout}
                                            className="w-full text-left px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-red-600 dark:text-red-400 flex items-center gap-2"
                                        >
                                            <LogOut className="w-3.5 h-3.5" />
                                            Sign Out
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </header>

                    {/* Global Flash Alerts (Only rendered when present to save vertical space) */}
                    {hasFlash && (
                        <div className="px-3 sm:px-4 lg:px-5 pt-2 shrink-0 space-y-2">
                            {flash?.success && (
                                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 shadow-sm">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                                    <span>{flash.success}</span>
                                </div>
                            )}
                            {flash?.error && (
                                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300 text-xs flex items-center gap-2 shadow-sm">
                                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0" />
                                    <span>{flash.error}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Main Child Content */}
                    <main
                        className={`flex-1 min-h-0 px-3 sm:px-4 lg:px-5 ${
                            fullHeight
                                ? 'py-1.5 fhd:py-2 flex flex-col overflow-hidden'
                                : 'py-2 fhd:py-3 overflow-y-auto overflow-x-hidden'
                        }`}
                    >
                        {children}
                    </main>
                </div>
            </div>
        </div>
    );
}
