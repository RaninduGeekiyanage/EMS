<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\Tenant;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        // Ensure tenant and Spatie team context are resolved before evaluating user roles/permissions
        $tenant = app()->bound('current_tenant') ? app('current_tenant') : null;
        if ($tenant === null) {
            if ($request->hasSession() && session()->has('impersonated_tenant_id')) {
                $tenant = Tenant::find(session('impersonated_tenant_id'));
            } elseif ($request->hasSession() && session()->has('tenant_id')) {
                $tenant = Tenant::find(session('tenant_id'));
            } elseif ($user !== null && $user->tenant_id !== null) {
                $tenant = $user->tenant;
            }

            if ($tenant !== null) {
                app()->instance('current_tenant', $tenant);
                app()->instance('current_tenant_id', $tenant->id);
            }
        }

        if ($tenant !== null && function_exists('setPermissionsTeamId')) {
            setPermissionsTeamId($tenant->id);
            if ($user !== null) {
                $user->unsetRelation('roles');
                $user->unsetRelation('permissions');
            }
        }

        $isHod = false;
        $canManage = false;

        if ($user !== null && $tenant !== null) {
            $isAdministrative = $user->isSuperAdmin()
                || $user->isCompanyOwner()
                || $user->hasRole(['Company Admin', 'HR Manager', 'HR Executive']);

            $isHod = $isAdministrative
                || $user->hasAnyPermission([
                    'attendance.hod_approve_regularization',
                    'attendance.hod_approve_ot',
                    'shift_swap.approve_department',
                    'leave.approve',
                    'evaluation.hod_submit',
                    'attendance.period_freeze',
                ])
                || \App\Models\DepartmentHead::where('tenant_id', $tenant->id)
                    ->where(function ($q) use ($user) {
                        if ($user->employee_id) {
                            $q->where('employee_id', $user->employee_id);
                        }
                        if ($user->email) {
                            $q->orWhereHas('employee', fn ($eq) => $eq->where('email', $user->email));
                        }
                    })
                    ->exists();

            $canManage = $isAdministrative
                || (! $user->hasRole('Staff') && $user->hasAnyPermission([
                    'employee.create',
                    'employee.update',
                    'department.create',
                    'department.update',
                    'shift.create',
                    'shift.update',
                    'roster.create',
                    'roster.update',
                    'attendance.view',
                    'payroll.view',
                    'access-control.view',
                    'user.view',
                ]));
        }

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user !== null ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'tenant_id' => $user->tenant_id,
                    'is_super_admin' => $user->isSuperAdmin(),
                    'is_company_owner' => $user->isCompanyOwner(),
                    'roles' => $user->getRoleNames(),
                    'permissions' => $user->getAllPermissions()->pluck('name')->toArray(),
                    'is_hod' => $isHod,
                    'can_manage' => $canManage,
                ] : null,
                'tenant' => $tenant !== null ? [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'slug' => $tenant->slug,
                    'is_active' => (bool) $tenant->is_active,
                    'is_ams_enabled' => (bool) $tenant->is_ams_enabled,
                    'is_payroll_enabled' => (bool) $tenant->is_payroll_enabled,
                ] : null,
                'is_impersonating' => $request->hasSession() && session()->has('impersonated_tenant_id'),
            ],
            'flash' => [
                'status' => session('status'),
                'success' => session('success'),
                'error' => session('error'),
            ],
        ];
    }
}
