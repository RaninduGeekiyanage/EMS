<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class ResolveTenant
{
    /**
     * Handle an incoming request and resolve the active tenant.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, ?string $mode = null): Response
    {
        $tenant = $this->resolveTenant($request);

        if ($tenant !== null) {
            if (! $tenant->is_active) {
                abort(403, 'Tenant account is inactive.');
            }

            if ($request->user() !== null && $request->hasSession()) {
                session(['tenant_id' => $tenant->id, 'tenant_slug' => $tenant->slug]);
            }
            app()->instance('current_tenant', $tenant);
            app()->instance('current_tenant_id', $tenant->id);

            if (function_exists('setPermissionsTeamId')) {
                setPermissionsTeamId($tenant->id);
            }

            if ($user = $request->user()) {
                $user->unsetRelation('roles');
                $user->unsetRelation('permissions');
            }
        } elseif ($mode !== 'optional') {
            $user = $request->user();
            if ($user !== null && $user->isSuperAdmin()) {
                return redirect('/admin/dashboard');
            }

            abort(404, 'Tenant could not be resolved.');
        }

        return $next($request);
    }

    /**
     * Attempt to resolve tenant safely from impersonation, user binding, scoped headers, session, or host.
     */
    private function resolveTenant(Request $request): ?Tenant
    {
        $user = $request->user();

        // 1. Check Super Admin Impersonation Session
        if ($user !== null && $user->isSuperAdmin() && $request->hasSession() && session()->has('impersonated_tenant_id')) {
            $impersonatedId = session('impersonated_tenant_id');
            $tenant = Tenant::find($impersonatedId);
            if ($tenant !== null) {
                return $tenant;
            }
        }

        // 2. Check Authenticated User's Bound Tenant (strict lock: non-super-admins cannot spoof another tenant)
        if ($user !== null && $user->tenant_id !== null) {
            return $user->tenant;
        }

        // 3. Explicit header/query resolution ONLY for Super Admins or test harness accounts without tenant_id
        $canUseExplicitOverride = ($user !== null && $user->isSuperAdmin())
            || ($user !== null && $user->tenant_id === null && app()->runningUnitTests())
            || ($user === null && app()->runningUnitTests());

        if ($canUseExplicitOverride) {
            if ($user !== null && $user->isSuperAdmin()) {
                $tenantQuery = $request->query('tenant') ?? $request->query('tenant_id');
                if (! empty($tenantQuery)) {
                    $tenant = Tenant::where('slug', $tenantQuery)->orWhere('id', $tenantQuery)->first();
                    if ($tenant !== null) {
                        return $tenant;
                    }
                }
            }

            $tenantHeaderId = $request->header('X-Tenant-ID');
            if (! empty($tenantHeaderId)) {
                return Tenant::find($tenantHeaderId);
            }

            $tenantHeaderSlug = $request->header('X-Tenant-Slug') ?? $request->header('X-Tenant');
            if (! empty($tenantHeaderSlug)) {
                return Tenant::where('slug', $tenantHeaderSlug)->first();
            }
        }

        // 4. Check authenticated session (for users with null tenant_id such as Super Admin or unit-test actors)
        if ($user !== null && $request->hasSession()) {
            $sessionTenantId = session('tenant_id');
            if (! empty($sessionTenantId)) {
                $tenant = Tenant::find($sessionTenantId);
                if ($tenant !== null) {
                    return $tenant;
                }
            }

            $sessionTenantSlug = session('tenant_slug');
            if (! empty($sessionTenantSlug)) {
                $tenant = Tenant::where('slug', $sessionTenantSlug)->first();
                if ($tenant !== null) {
                    return $tenant;
                }
            }
        }

        // 5. Check subdomain from host (safe for unauthenticated tenant login branding too)
        $host = $request->getHost();
        $parts = explode('.', $host);

        // e.g. "tenant-slug.example.com" or "tenant-slug.localhost"
        if (count($parts) >= 2) {
            $subdomain = strtolower($parts[0]);
            if (! in_array($subdomain, ['www', 'admin', 'api', 'localhost', '127'], true)) {
                $tenant = Tenant::where('slug', $subdomain)->first();
                if ($tenant !== null) {
                    return $tenant;
                }
            }
        }

        return null;
    }
}
