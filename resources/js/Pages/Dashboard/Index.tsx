import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '../../Layouts/AuthenticatedLayout';
import {
    Users,
    UserPlus,
    Building2,
    CalendarCheck,
    Clock,
    Palmtree,
    DollarSign,
    FileSpreadsheet,
    CalendarDays,
    ArrowRight,
    AlertCircle,
    CheckCircle2,
    ShieldCheck,
    Sparkles,
} from 'lucide-react';

interface MetricData {
    master: {
        total_employees: number;
        active_employees: number;
        departments_count: number;
        branches_count: number;
        company_name: string;
        epf_enabled: boolean;
    };
    ams: {
        present_count: number;
        late_count: number;
        absent_count: number;
        on_leave_count: number;
        pending_leaves_count: number;
        recent_pending_leaves: Array<{
            id: string;
            employee_name: string;
            emp_no: string;
            leave_type: string;
            start_date: string;
            end_date: string;
            total_days: number;
        }>;
        upcoming_holidays: Array<{
            id: string;
            name: string;
            holiday_date: string;
            holiday_type: string;
        }>;
    } | null;
    payroll: {
        current_period: string;
        is_ready: boolean;
        statutory_compliant: boolean;
    } | null;
}

interface Props {
    metrics: MetricData;
}

export default function DashboardIndex({ metrics }: Props) {
    const { auth } = usePage<{ auth: any }>().props;
    const { master, ams, payroll } = metrics;

    const todayDate = new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    }).format(new Date());

    return (
        <AuthenticatedLayout title="Dashboard">
            <div className="space-y-2.5 fhd:space-y-4">
                {/* Greeting & Header Banner */}
                <div className="px-3.5 py-2.5 fhd:p-5 rounded-xl fhd:rounded-2xl bg-gradient-to-r from-indigo-50 via-white to-sky-50 dark:from-slate-900 dark:via-indigo-950/40 dark:to-slate-900 border border-slate-200 dark:border-slate-800/90 relative overflow-hidden shadow-sm dark:shadow-2xl">
                    <div className="absolute -right-16 -top-16 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 fhd:gap-4 relative z-10">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-lg fhd:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                                    Welcome back, {auth?.user?.name?.split(' ')[0] ?? 'Admin'}!
                                </h1>
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 fhd:px-3 fhd:py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[0.6875rem] fhd:text-xs font-semibold">
                                    <Sparkles className="w-3 h-3 fhd:w-3.5 fhd:h-3.5" />
                                    <span>{master.company_name} Workspace</span>
                                </div>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 fhd:mt-1">
                                Today is {todayDate} &bull; All organization systems operational
                            </p>
                        </div>

                        {/* Quick Actions */}
                        <div className="flex flex-wrap items-center gap-2 fhd:gap-3">
                            <Link
                                href="/employees/create"
                                className="px-3 py-1.5 fhd:px-4 fhd:py-2.5 rounded-lg fhd:rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 fhd:gap-2 shadow-md fhd:shadow-lg shadow-indigo-600/30 transition"
                            >
                                <UserPlus className="w-3.5 h-3.5 fhd:w-4 fhd:h-4" />
                                Add Employee
                            </Link>

                            {ams && (
                                <Link
                                    href="/attendance/import"
                                    className="px-3 py-1.5 fhd:px-4 fhd:py-2.5 rounded-lg fhd:rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 fhd:gap-2 transition"
                                >
                                    <FileSpreadsheet className="w-3.5 h-3.5 fhd:w-4 fhd:h-4 text-sky-400" />
                                    Import Attendance
                                </Link>
                            )}
                        </div>
                    </div>
                </div>

                {/* Primary Metrics Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 fhd:gap-5">
                    {/* Headcount Card */}
                    <div className="px-3.5 py-2 fhd:p-6 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80 fhd:space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5 text-indigo-400 fhd:hidden" />
                                Total Staff
                            </span>
                            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white fhd:hidden font-mono">{master.total_employees}</h3>
                            <div className="hidden fhd:flex w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 items-center justify-center">
                                <Users className="w-4 h-4" />
                            </div>
                        </div>
                        <h3 className="hidden fhd:block text-3xl font-extrabold text-slate-900 dark:text-white">{master.total_employees}</h3>
                        <p className="text-[0.6875rem] fhd:text-xs text-emerald-400 flex items-center gap-1.5 font-medium mt-0.5 fhd:mt-0">
                            <span className="w-1.5 h-1.5 fhd:w-2 fhd:h-2 rounded-full bg-emerald-400 inline-block" />
                            {master.active_employees} active headcount
                        </p>
                    </div>

                    {/* Departments & Hierarchy */}
                    <div className="px-3.5 py-2 fhd:p-6 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80 fhd:space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5 truncate">
                                <Building2 className="w-3.5 h-3.5 text-purple-400 fhd:hidden shrink-0" />
                                <span className="truncate">Departments & Branches</span>
                            </span>
                            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white fhd:hidden font-mono">{master.departments_count}</h3>
                            <div className="hidden fhd:flex w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 items-center justify-center">
                                <Building2 className="w-4 h-4" />
                            </div>
                        </div>
                        <h3 className="hidden fhd:block text-3xl font-extrabold text-slate-900 dark:text-white">{master.departments_count}</h3>
                        <p className="text-[0.6875rem] fhd:text-xs text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5 fhd:mt-0">
                            Across {master.branches_count} operational branch locations
                        </p>
                    </div>

                    {/* Attendance Today (AMS) */}
                    {ams ? (
                        <div className="px-3.5 py-2 fhd:p-6 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80 fhd:space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                                    <CalendarCheck className="w-3.5 h-3.5 text-sky-400 fhd:hidden" />
                                    Present Today
                                </span>
                                <h3 className="text-lg font-extrabold text-sky-400 fhd:hidden font-mono">{ams.present_count}</h3>
                                <div className="hidden fhd:flex w-8 h-8 rounded-xl bg-sky-500/10 text-sky-400 items-center justify-center">
                                    <CalendarCheck className="w-4 h-4" />
                                </div>
                            </div>
                            <h3 className="hidden fhd:block text-3xl font-extrabold text-sky-400">{ams.present_count}</h3>
                            <div className="flex items-center gap-3 text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5 fhd:mt-0">
                                <span>Late: <strong className="text-amber-400">{ams.late_count}</strong></span>
                                <span>Absent: <strong className="text-red-400">{ams.absent_count}</strong></span>
                                <span>Leave: <strong className="text-indigo-400">{ams.on_leave_count}</strong></span>
                            </div>
                        </div>
                    ) : (
                        <div className="px-3.5 py-2 fhd:p-6 rounded-xl fhd:rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/60 fhd:space-y-2 opacity-60">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-slate-500 font-medium">Attendance System</span>
                                <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 fhd:hidden">AMS Disabled</h3>
                            </div>
                            <h3 className="hidden fhd:block text-xl font-bold text-slate-500 dark:text-slate-400">AMS Disabled</h3>
                            <p className="text-[0.6875rem] fhd:text-xs text-slate-500 mt-0.5 fhd:mt-0">Enable in Super Admin settings</p>
                        </div>
                    )}

                    {/* Pending Leave Requests */}
                    {ams ? (
                        <div className="px-3.5 py-2 fhd:p-6 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80 fhd:space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                                    <Palmtree className="w-3.5 h-3.5 text-amber-400 fhd:hidden" />
                                    Pending Leaves
                                </span>
                                <h3 className="text-lg font-extrabold text-amber-400 fhd:hidden font-mono">{ams.pending_leaves_count}</h3>
                                <div className="hidden fhd:flex w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 items-center justify-center">
                                    <Palmtree className="w-4 h-4" />
                                </div>
                            </div>
                            <h3 className="hidden fhd:block text-3xl font-extrabold text-amber-400">{ams.pending_leaves_count}</h3>
                            <p className="text-[0.6875rem] fhd:text-xs text-slate-500 dark:text-slate-400 mt-0.5 fhd:mt-0">
                                <Link href="/leave/requests" className="text-indigo-400 hover:text-indigo-300 font-semibold underline">
                                    Review approvals →
                                </Link>
                            </p>
                        </div>
                    ) : (
                        <div className="px-3.5 py-2 fhd:p-6 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80 fhd:space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                                    <DollarSign className="w-3.5 h-3.5 text-emerald-400 fhd:hidden" />
                                    Payroll Engine
                                </span>
                                <h3 className="text-base font-bold text-emerald-400 fhd:hidden">{payroll?.current_period ?? 'Upcoming'}</h3>
                                <div className="hidden fhd:flex w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 items-center justify-center">
                                    <DollarSign className="w-4 h-4" />
                                </div>
                            </div>
                            <h3 className="hidden fhd:block text-2xl font-bold text-emerald-400">{payroll?.current_period ?? 'Upcoming'}</h3>
                            <p className="text-[0.6875rem] fhd:text-xs text-slate-500 dark:text-slate-400 mt-0.5 fhd:mt-0">Statutory APIT & EPF/ETF Compliant</p>
                        </div>
                    )}
                </div>

                {/* Main Dashboard Grid: Pending Approvals & Upcoming Holidays */}
                {ams && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Pending Leave Approvals Widget */}
                        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80 space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Recent Leave Requests</h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Awaiting management approval</p>
                                </div>
                                <Link
                                    href="/leave/requests"
                                    className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                                >
                                    <span>View All</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>

                            <div className="overflow-x-auto max-h-[60vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800/80">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 uppercase text-[0.625rem]">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">Employee</th>
                                            <th className="px-4 py-3 font-semibold">Type</th>
                                            <th className="px-4 py-3 font-semibold">Dates</th>
                                            <th className="px-4 py-3 font-semibold text-center">Days</th>
                                            <th className="px-4 py-3 font-semibold text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 bg-white dark:bg-slate-900/30">
                                        {ams.recent_pending_leaves.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                                                    No pending leave requests at this time.
                                                </td>
                                            </tr>
                                        ) : (
                                            ams.recent_pending_leaves.map((item) => (
                                                <tr key={item.id} className="hover:bg-slate-100/60 dark:hover:bg-slate-800/30 transition">
                                                    <td className="px-4 py-3">
                                                        <p className="font-semibold text-slate-900 dark:text-white">{item.employee_name}</p>
                                                        <p className="text-[0.625rem] text-slate-500 dark:text-slate-400 font-mono">{item.emp_no}</p>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="px-2 py-0.5 rounded text-[0.625rem] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                                            {item.leave_type}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                                                        {item.start_date} → {item.end_date}
                                                    </td>
                                                    <td className="px-4 py-3 text-center font-bold text-slate-900 dark:text-white">
                                                        {item.total_days}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <Link
                                                            href="/leave/requests"
                                                            className="px-2.5 py-1 rounded-lg bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600/30 font-semibold text-[0.6875rem] border border-indigo-500/30 transition"
                                                        >
                                                            Review
                                                        </Link>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Public Holidays Widget */}
                        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80 space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Sri Lankan Holidays</h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Upcoming calendar events</p>
                                </div>
                                <Link
                                    href="/work-calendar"
                                    className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
                                >
                                    Calendar →
                                </Link>
                            </div>

                            <div className="space-y-3">
                                {ams.upcoming_holidays.length === 0 ? (
                                    <p className="text-xs text-slate-500 italic py-4 text-center">
                                        No upcoming holidays registered.
                                    </p>
                                ) : (
                                    ams.upcoming_holidays.map((h) => (
                                        <div
                                            key={h.id}
                                            className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center font-bold text-xs">
                                                    <CalendarDays className="w-4 h-4" />
                                                </div>
                                                <div>
                                                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{h.name}</p>
                                                    <p className="text-[0.625rem] text-slate-500 dark:text-slate-400">{h.holiday_date}</p>
                                                </div>
                                            </div>
                                            <span className="text-[0.625rem] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                                                {h.holiday_type}
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>

                            {/* Compliance Box */}
                            <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-3">
                                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                                <div>
                                    <p className="font-semibold text-emerald-900 dark:text-emerald-200">Statutory Compliant</p>
                                    <p className="text-[0.6875rem] text-emerald-700 dark:text-emerald-400/80">
                                        Shop & Office Act &bull; EPF/ETF Enforced
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
