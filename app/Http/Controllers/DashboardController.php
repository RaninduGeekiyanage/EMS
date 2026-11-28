<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Tenant;
use App\Services\DashboardService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class DashboardController extends Controller
{
    /**
     * Display the Central Executive Tenant Dashboard.
     */
    public function index(Request $request, DashboardService $dashboardService): Response|RedirectResponse
    {
        $user = $request->user();
        if (
            $user !== null
            && ! $user->isSuperAdmin()
            && $user->hasRole('Staff')
            && ! $user->hasAnyRole(['Company Owner', 'Company Admin', 'HR Manager', 'HR Executive', 'Supervisor'])
            && ! $user->canAny(['attendance.view', 'payroll.view', 'leave.approve', 'user.view', 'access-control.view'])
        ) {
            return redirect()->route('portal.dashboard');
        }

        /** @var Tenant|null $tenant */
        $tenant = app()->bound('current_tenant') ? app('current_tenant') : null;

        $dashboardData = $dashboardService->getTenantDashboardData($tenant);

        return Inertia::render('Dashboard/Index', [
            'metrics' => $dashboardData,
        ]);
    }
}
