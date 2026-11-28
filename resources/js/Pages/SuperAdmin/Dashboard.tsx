import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import {
    Building2,
    Users,
    ShieldAlert,
    Plus,
    Search,
    KeyRound,
    ArrowRight,
    CheckCircle2,
    XCircle,
    Sliders,
    Power,
    X,
    Eye,
    EyeOff,
    Check,
    LogOut,
    Sparkles,
} from 'lucide-react';

interface TenantItem {
    id: string;
    name: string;
    slug: string;
    is_active: boolean;
    is_ams_enabled: boolean;
    is_payroll_enabled: boolean;
    users_count: number;
    owner: {
        id: number;
        name: string;
        email: string;
    } | null;
    users?: Array<{
        id: number;
        name: string;
        email: string;
        is_owner: boolean;
    }>;
    created_at: string;
}

interface Metrics {
    total_companies: number;
    active_companies: number;
    total_users: number;
    ams_enabled_count: number;
    payroll_enabled_count: number;
}

interface Props {
    tenants: TenantItem[];
    metrics: Metrics;
    filters: {
        search?: string;
    };
}

export default function SuperAdminDashboard({ tenants, metrics, filters }: Props) {
    const { flash } = usePage<{ flash: { success?: string; error?: string } }>().props;
    const [search, setSearch] = useState(filters.search || '');
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [resetModalTenant, setResetModalTenant] = useState<TenantItem | null>(null);
    const [viewUsersTenant, setViewUsersTenant] = useState<TenantItem | null>(null);
    const [resetTargetUser, setResetTargetUser] = useState<{ id: number; name: string; email: string; companyName?: string } | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    // Create Company Form
    const createForm = useForm({
        name: '',
        slug: '',
        owner_name: '',
        owner_email: '',
        owner_password: '',
        is_ams_enabled: true,
        is_payroll_enabled: true,
    });

    // Reset Password Form
    const resetForm = useForm({
        password: '',
    });

    const generateRandomPassword = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
        let res = '';
        for (let i = 0; i < 12; i++) {
            res += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return res;
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/dashboard', { search: search || undefined }, { preserveState: true, replace: true });
    };

    const handleNameChange = (val: string) => {
        createForm.setData((prev) => ({
            ...prev,
            name: val,
            slug: val
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9\s-]/g, '')
                .replace(/\s+/g, '-'),
        }));
    };

    const handleCreateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/admin/companies', {
            onSuccess: () => {
                setCreateModalOpen(false);
                createForm.reset();
            },
        });
    };

    const handleResetSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!resetModalTenant) return;
        resetForm.post(`/admin/companies/${resetModalTenant.id}/reset-admin-password`, {
            onSuccess: () => {
                setResetModalTenant(null);
                resetForm.reset();
            },
        });
    };

    const handleUserResetSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!resetTargetUser) return;
        resetForm.post(`/admin/users/${resetTargetUser.id}/reset-password`, {
            onSuccess: () => {
                setResetTargetUser(null);
                resetForm.reset();
            },
        });
    };

    const toggleCompanyStatus = (tenant: TenantItem) => {
        router.post(`/admin/companies/${tenant.id}/toggle-status`, {}, { preserveScroll: true });
    };

    const toggleModule = (tenant: TenantItem, module: 'ams' | 'payroll') => {
        router.post(`/admin/companies/${tenant.id}/toggle-module/${module}`, {}, { preserveScroll: true });
    };

    const handleImpersonate = (tenant: TenantItem) => {
        router.post(`/admin/companies/${tenant.id}/impersonate`);
    };

    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <AuthenticatedLayout title="Super Admin Platform Hub" showBackButton={false}>
            <div className="w-full space-y-2.5 fhd:space-y-4">
                {/* Header Subnavigation Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 fhd:gap-4 pb-1.5 fhd:pb-2 border-b border-slate-200 dark:border-slate-800/80">
                    <div className="flex items-center gap-2.5 fhd:gap-3">
                        <div className="w-8 h-8 fhd:w-10 fhd:h-10 rounded-lg fhd:rounded-xl bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center shadow-md fhd:shadow-lg shadow-amber-500/20 shrink-0">
                            <ShieldAlert className="w-4 h-4 fhd:w-5 fhd:h-5 text-slate-900 dark:text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-base sm:text-lg fhd:text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                                    EMS Super Admin Hub
                                </h1>
                                <span className="text-[0.625rem] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                    Platform Root
                                </span>
                            </div>
                            <p className="text-[0.6875rem] fhd:text-xs text-slate-500 dark:text-slate-400 leading-tight">
                                Multi-Company Architecture, Tenant Provisioning & Platform Governance
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 fhd:gap-3">
                        <button
                            onClick={() => {
                                createForm.reset();
                                setCreateModalOpen(true);
                            }}
                            className="px-3 py-1.5 fhd:px-4 fhd:py-2.5 rounded-lg fhd:rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center gap-1.5 fhd:gap-2 shadow-md fhd:shadow-lg shadow-indigo-600/30 transition active:scale-95"
                        >
                            <Plus className="w-3.5 h-3.5 fhd:w-4 fhd:h-4" />
                            <span>Provision New Company</span>
                        </button>
                    </div>
                </div>
                {/* Flash Messages */}
                {flash?.success && (
                    <div className="px-3 py-2 fhd:p-4 rounded-xl fhd:rounded-2xl bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 text-xs flex items-center gap-2.5 shadow-sm fhd:shadow-lg">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="px-3 py-2 fhd:p-4 rounded-xl fhd:rounded-2xl bg-red-950/60 border border-red-800/60 text-red-300 text-xs flex items-center gap-2.5 shadow-sm fhd:shadow-lg">
                        <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {/* KPI Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 fhd:gap-4">
                    <div className="px-3 py-2 fhd:p-5 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">Total Companies</span>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white font-mono fhd:hidden shrink-0">{metrics.total_companies}</h3>
                        </div>
                        <h3 className="hidden fhd:block text-2xl font-bold text-slate-900 dark:text-white mt-1">{metrics.total_companies}</h3>
                        <p className="text-[0.6875rem] text-slate-500 mt-0.5 fhd:mt-1 truncate">Managed Workspaces</p>
                    </div>

                    <div className="px-3 py-2 fhd:p-5 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">Active Tenants</span>
                            <h3 className="text-base font-bold text-emerald-400 font-mono fhd:hidden shrink-0">{metrics.active_companies}</h3>
                        </div>
                        <h3 className="hidden fhd:block text-2xl font-bold text-emerald-400 mt-1">{metrics.active_companies}</h3>
                        <p className="text-[0.6875rem] text-emerald-500/70 mt-0.5 fhd:mt-1 truncate">Live Operational</p>
                    </div>

                    <div className="px-3 py-2 fhd:p-5 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">Platform Users</span>
                            <h3 className="text-base font-bold text-indigo-400 font-mono fhd:hidden shrink-0">{metrics.total_users}</h3>
                        </div>
                        <h3 className="hidden fhd:block text-2xl font-bold text-indigo-400 mt-1">{metrics.total_users}</h3>
                        <p className="text-[0.6875rem] text-slate-500 mt-0.5 fhd:mt-1 truncate">Admins & Staff Accounts</p>
                    </div>

                    <div className="px-3 py-2 fhd:p-5 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">AMS Enabled</span>
                            <h3 className="text-base font-bold text-sky-400 font-mono fhd:hidden shrink-0">{metrics.ams_enabled_count}</h3>
                        </div>
                        <h3 className="hidden fhd:block text-2xl font-bold text-sky-400 mt-1">{metrics.ams_enabled_count}</h3>
                        <p className="text-[0.6875rem] text-sky-500/70 mt-0.5 fhd:mt-1 truncate">Biometric Attendance</p>
                    </div>

                    <div className="px-3 py-2 fhd:p-5 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">Payroll Enabled</span>
                            <h3 className="text-base font-bold text-purple-400 font-mono fhd:hidden shrink-0">{metrics.payroll_enabled_count}</h3>
                        </div>
                        <h3 className="hidden fhd:block text-2xl font-bold text-purple-400 mt-1">{metrics.payroll_enabled_count}</h3>
                        <p className="text-[0.6875rem] text-purple-500/70 mt-0.5 fhd:mt-1 truncate">Statutory Engine</p>
                    </div>
                </div>

                {/* Companies Section */}
                <div className="p-3.5 fhd:p-6 rounded-xl fhd:rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800/80 space-y-3 fhd:space-y-4">
                    {/* Header & Controls */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Registered Companies</h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Provision companies, configure active modules, and access tenant environments.
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <form onSubmit={handleSearch} className="relative">
                                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search company or slug..."
                                    className="pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-600 w-56 transition"
                                />
                            </form>

                            <button
                                onClick={() => setCreateModalOpen(true)}
                                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition"
                            >
                                <Plus className="w-4 h-4" />
                                New Company
                            </button>
                        </div>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto max-h-[60vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800/80">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[0.625rem]">
                                <tr>
                                    <th className="px-5 py-3.5 font-semibold">Company / Slug</th>
                                    <th className="px-5 py-3.5 font-semibold">Company Owner</th>
                                    <th className="px-5 py-3.5 font-semibold text-center">Status</th>
                                    <th className="px-5 py-3.5 font-semibold text-center">Modules</th>
                                    <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 bg-white dark:bg-slate-900/30">
                                {tenants.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-5 py-8 text-center text-slate-500 text-xs">
                                            No companies found. Create your first company above.
                                        </td>
                                    </tr>
                                ) : (
                                    tenants.map((t) => (
                                        <tr key={t.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition">
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/20 flex items-center justify-center font-bold text-xs">
                                                        <Building2 className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-slate-900 dark:text-white">{t.name}</p>
                                                        <p className="text-[0.6875rem] font-mono text-indigo-400">{t.slug}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-5 py-4">
                                                {t.owner ? (
                                                    <div>
                                                        <p className="font-medium text-slate-800 dark:text-slate-200">{t.owner.name}</p>
                                                        <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">{t.owner.email}</p>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-500 italic">No owner assigned</span>
                                                )}
                                            </td>

                                            <td className="px-5 py-4 text-center">
                                                <button
                                                    onClick={() => toggleCompanyStatus(t)}
                                                    className={`px-2.5 py-1 rounded-full text-[0.6875rem] font-semibold border transition ${
                                                        t.is_active
                                                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                                                            : 'bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20'
                                                    }`}
                                                >
                                                    {t.is_active ? 'Active' : 'Inactive'}
                                                </button>
                                            </td>

                                            <td className="px-5 py-4">
                                                <div className="flex items-center justify-center gap-2">
                                                    <span className="px-2 py-0.5 rounded text-[0.625rem] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                                                        M01 Master
                                                    </span>

                                                    <button
                                                        onClick={() => toggleModule(t, 'ams')}
                                                        className={`px-2 py-0.5 rounded text-[0.625rem] font-medium border transition ${
                                                            t.is_ams_enabled
                                                                ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                                                                : 'bg-slate-800/40 text-slate-500 border-slate-800 line-through'
                                                        }`}
                                                        title="Click to toggle AMS module"
                                                    >
                                                        M02 AMS
                                                    </button>

                                                    <button
                                                        onClick={() => toggleModule(t, 'payroll')}
                                                        className={`px-2 py-0.5 rounded text-[0.625rem] font-medium border transition ${
                                                            t.is_payroll_enabled
                                                                ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                                                                : 'bg-slate-800/40 text-slate-500 border-slate-800 line-through'
                                                        }`}
                                                        title="Click to toggle Payroll module"
                                                    >
                                                        M03 Payroll
                                                    </button>
                                                </div>
                                            </td>

                                             <td className="px-5 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => setViewUsersTenant(t)}
                                                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs flex items-center gap-1.5 transition border border-slate-300 dark:border-slate-700"
                                                        title="Manage Company Admins & Users"
                                                    >
                                                        <Users className="w-3.5 h-3.5 text-indigo-400" />
                                                        <span>Admins ({t.users_count})</span>
                                                    </button>

                                                    <button
                                                        onClick={() => {
                                                            const target = t.owner || t.users?.[0];
                                                            if (target) {
                                                                setResetTargetUser({
                                                                    id: target.id,
                                                                    name: target.name,
                                                                    email: target.email,
                                                                    companyName: t.name,
                                                                });
                                                                setShowPassword(true);
                                                                resetForm.setData('password', generateRandomPassword());
                                                            } else {
                                                                setResetModalTenant(t);
                                                            }
                                                        }}
                                                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs flex items-center gap-1.5 transition border border-amber-500/20"
                                                        title="Reset Top Admin Password"
                                                    >
                                                        <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                                                        <span>Reset Pass</span>
                                                    </button>

                                                    <button
                                                        onClick={() => handleImpersonate(t)}
                                                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 transition shadow"
                                                        title="Manage company as Admin"
                                                    >
                                                        <span>Work as Admin</span>
                                                        <ArrowRight className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

            {/* Create Company Modal */}
            {createModalOpen && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg md:max-w-xl xl:max-w-2xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                                    <Plus className="w-4 h-4" />
                                </div>
                                <h3 className="font-bold text-slate-900 dark:text-white text-base">Provision New Company</h3>
                            </div>
                            <button onClick={() => setCreateModalOpen(false)} className="text-slate-500 hover:text-slate-700 dark:text-slate-300">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Company Legal Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={createForm.data.name}
                                        onChange={(e) => handleNameChange(e.target.value)}
                                        placeholder="e.g. Ceylon Logistics Ltd"
                                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 text-slate-900 dark:text-slate-100 text-xs"
                                    />
                                    {createForm.errors.name && <p className="text-red-400 mt-1">{createForm.errors.name}</p>}
                                </div>

                                <div>
                                    <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Workspace Slug</label>
                                    <input
                                        type="text"
                                        required
                                        value={createForm.data.slug}
                                        onChange={(e) => createForm.setData('slug', e.target.value)}
                                        placeholder="e.g. ceylon-logistics"
                                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 text-slate-900 dark:text-slate-100 text-xs font-mono"
                                    />
                                    {createForm.errors.slug && <p className="text-red-400 mt-1">{createForm.errors.slug}</p>}
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                                <p className="text-[0.6875rem] text-amber-400 uppercase font-semibold tracking-wider mb-2">Initial Company Owner Account</p>
                                <div className="space-y-3">
                                    <div>
                                        <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Owner Full Name</label>
                                        <input
                                            type="text"
                                            required
                                            value={createForm.data.owner_name}
                                            onChange={(e) => createForm.setData('owner_name', e.target.value)}
                                            placeholder="John Silva"
                                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 text-slate-900 dark:text-slate-100 text-xs"
                                        />
                                        {createForm.errors.owner_name && <p className="text-red-400 mt-1">{createForm.errors.owner_name}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Owner Email</label>
                                        <input
                                            type="email"
                                            required
                                            value={createForm.data.owner_email}
                                            onChange={(e) => createForm.setData('owner_email', e.target.value)}
                                            placeholder="admin@ceylonlogistics.com"
                                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 text-slate-900 dark:text-slate-100 text-xs"
                                        />
                                        {createForm.errors.owner_email && <p className="text-red-400 mt-1">{createForm.errors.owner_email}</p>}
                                    </div>

                                    <div>
                                        <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">Owner Password</label>
                                        <input
                                            type="password"
                                            required
                                            value={createForm.data.owner_password}
                                            onChange={(e) => createForm.setData('owner_password', e.target.value)}
                                            placeholder="Min. 8 characters"
                                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 text-slate-900 dark:text-slate-100 text-xs"
                                        />
                                        {createForm.errors.owner_password && <p className="text-red-400 mt-1">{createForm.errors.owner_password}</p>}
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                                <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wider mb-2">Module Access Toggles</p>
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={createForm.data.is_ams_enabled}
                                            onChange={(e) => createForm.setData('is_ams_enabled', e.target.checked)}
                                            className="rounded bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-indigo-600"
                                        />
                                        <span className="text-slate-700 dark:text-slate-300 font-medium">Enable M02 — Attendance Management System (AMS)</span>
                                    </label>

                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={createForm.data.is_payroll_enabled}
                                            onChange={(e) => createForm.setData('is_payroll_enabled', e.target.checked)}
                                            className="rounded bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-indigo-600"
                                        />
                                        <span className="text-slate-700 dark:text-slate-300 font-medium">Enable M03 — Payroll & Statutory Compliance</span>
                                    </label>
                                </div>
                            </div>

                            <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setCreateModalOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={createForm.processing}
                                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition"
                                >
                                    {createForm.processing ? 'Provisioning...' : 'Provision Company'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Reset Password Modal (Tenant Owner fallback) */}
            {resetModalTenant && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md md:max-w-lg p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                                    <KeyRound className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">Reset Owner Password</h3>
                                    <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">{resetModalTenant.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setResetModalTenant(null)} className="text-slate-500 hover:text-slate-700 dark:text-slate-300">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleResetSubmit} className="space-y-4 text-xs">
                            <div>
                                <p className="text-slate-500 dark:text-slate-400 mb-2">
                                    Set a new password for account: <strong className="text-slate-900 dark:text-white">{resetModalTenant.owner?.email ?? 'Company Owner'}</strong>
                                </p>
                                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">New Password</label>
                                <input
                                    type="text"
                                    required
                                    value={resetForm.data.password}
                                    onChange={(e) => resetForm.setData('password', e.target.value)}
                                    placeholder="Enter new password (min. 8 chars)"
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 text-slate-900 dark:text-slate-100 font-mono text-xs"
                                />
                                {resetForm.errors.password && <p className="text-red-400 mt-1">{resetForm.errors.password}</p>}
                            </div>

                            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setResetModalTenant(null)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={resetForm.processing}
                                    className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs transition"
                                >
                                    {resetForm.processing ? 'Updating...' : 'Update Password'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* View Company Admins & Users Modal */}
            {viewUsersTenant && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl xl:max-w-3xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                                    <Users className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">Company Admins & User Accounts</h3>
                                    <p className="text-[0.6875rem] text-indigo-400">{viewUsersTenant.name} ({viewUsersTenant.slug})</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setViewUsersTenant(null)}
                                className="text-slate-500 hover:text-slate-700 dark:text-slate-300 p-1"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                            {!viewUsersTenant.users || viewUsersTenant.users.length === 0 ? (
                                <p className="text-center py-6 text-slate-500 text-xs italic">
                                    No user accounts provisioned for this company yet.
                                </p>
                            ) : (
                                viewUsersTenant.users.map((u) => (
                                    <div
                                        key={u.id}
                                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-3 hover:border-slate-300 dark:border-slate-700 transition"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl bg-indigo-950/60 border border-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold text-xs">
                                                {u.name.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <p className="font-semibold text-slate-900 dark:text-white text-xs">{u.name}</p>
                                                    {u.is_owner && (
                                                        <span className="px-1.5 py-0.5 rounded text-[0.5625rem] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                                            Owner / Top Admin
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[0.6875rem] font-mono text-slate-500 dark:text-slate-400">{u.email}</p>
                                            </div>
                                        </div>

                                        <button
                                            onClick={() => {
                                                setResetTargetUser({
                                                    id: u.id,
                                                    name: u.name,
                                                    email: u.email,
                                                    companyName: viewUsersTenant.name,
                                                });
                                                setShowPassword(true);
                                                resetForm.setData('password', generateRandomPassword());
                                            }}
                                            className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-semibold flex items-center gap-1.5 border border-amber-500/20 transition active:scale-95"
                                        >
                                            <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                                            <span>Reset Pass</span>
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="pt-3 flex items-center justify-between border-t border-slate-200 dark:border-slate-800 text-xs">
                            <button
                                onClick={() => {
                                    handleImpersonate(viewUsersTenant);
                                }}
                                className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1.5 font-medium"
                            >
                                <ArrowRight className="w-3.5 h-3.5" />
                                <span>Open Full User Management in Tenant</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setViewUsersTenant(null)}
                                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Direct User / Company Admin Password Reset Modal */}
            {resetTargetUser && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md md:max-w-lg p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                                    <KeyRound className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">Reset Account Password</h3>
                                    <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">{resetTargetUser.companyName ?? 'Company Workspace'}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setResetTargetUser(null)}
                                className="text-slate-500 hover:text-slate-700 dark:text-slate-300 p-1"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center font-bold text-xs">
                                {resetTargetUser.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="truncate">
                                <p className="font-semibold text-slate-900 dark:text-white text-xs truncate">{resetTargetUser.name}</p>
                                <p className="text-[0.6875rem] font-mono text-slate-500 dark:text-slate-400 truncate">{resetTargetUser.email}</p>
                            </div>
                        </div>

                        <form onSubmit={handleUserResetSubmit} className="space-y-4 text-xs">
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="block text-slate-700 dark:text-slate-300 font-semibold">New Password</label>
                                    <button
                                        type="button"
                                        onClick={() => resetForm.setData('password', generateRandomPassword())}
                                        className="text-[0.625rem] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-semibold"
                                    >
                                        <Sparkles className="w-3 h-3" />
                                        Generate New
                                    </button>
                                </div>

                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={resetForm.data.password}
                                        onChange={(e) => resetForm.setData('password', e.target.value)}
                                        placeholder="Enter new password (min. 8 chars)"
                                        className="w-full px-3 py-2 pr-10 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-amber-500 text-slate-900 dark:text-slate-100 font-mono text-xs"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-300"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {resetForm.errors.password && (
                                    <p className="text-red-400 mt-1">{resetForm.errors.password}</p>
                                )}
                            </div>

                            <p className="text-[0.6875rem] text-slate-500 leading-relaxed">
                                As Platform Super Admin, setting this new password takes effect immediately for this company admin/user.
                            </p>

                            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setResetTargetUser(null)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={resetForm.processing}
                                    className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition flex items-center gap-1.5 shadow-lg shadow-amber-500/20"
                                >
                                    <KeyRound className="w-3.5 h-3.5" />
                                    {resetForm.processing ? 'Resetting...' : 'Reset Password'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            </div>
        </AuthenticatedLayout>
    );
}
