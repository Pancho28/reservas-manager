import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { IUserProfile, StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';
import { getDefaultRouteForUser, isFloorStaffRole } from '@/lib/role-utils';

const SUPERADMIN_ONLY_ROUTES = ['/admin/restaurantes', '/admin/ciudades', '/admin/metricas'];
const RESTAURANT_ADMIN_ONLY_ROUTES = ['/admin/mi-restaurante', '/admin/pacing'];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname.startsWith(prefix));
}

function parseProfileCookie(raw?: string): IUserProfile | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as IUserProfile;
  } catch {
    return null;
  }
}

function resolveAdminRedirect(
  pathname: string,
  systemRole?: SystemRoleEnum,
  activeStaffRole?: StaffRoleEnum
): string | null {
  const isSuperadmin = systemRole === SystemRoleEnum.SUPERADMIN;
  const isRestaurantAdmin = activeStaffRole === StaffRoleEnum.RESTAURANT_ADMIN;
  const isFloorStaff = isFloorStaffRole(activeStaffRole);

  if (!isSuperadmin && !isRestaurantAdmin && !isFloorStaff) return '/';
  if (isFloorStaff && !pathname.startsWith('/admin/reservas')) return '/hostess/sala';

  if (matchesPrefix(pathname, SUPERADMIN_ONLY_ROUTES) && !isSuperadmin) {
    return getDefaultRouteForUser(systemRole, activeStaffRole);
  }
  if (matchesPrefix(pathname, RESTAURANT_ADMIN_ONLY_ROUTES) && !isRestaurantAdmin) {
    return getDefaultRouteForUser(systemRole, activeStaffRole);
  }

  return null;
}

function resolveAuthenticatedRedirect(
  pathname: string,
  profile: IUserProfile,
  activeStaffRole?: StaffRoleEnum
): string | null {
  if (pathname.startsWith('/admin')) {
    return resolveAdminRedirect(pathname, profile.systemRole, activeStaffRole);
  }

  const canAccessHostess =
    profile.systemRole === SystemRoleEnum.SUPERADMIN ||
    activeStaffRole === StaffRoleEnum.RESTAURANT_ADMIN ||
    isFloorStaffRole(activeStaffRole);

  if (pathname.startsWith('/hostess') && !canAccessHostess) {
    return '/';
  }

  return null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get('session_token')?.value;
  const profile = parseProfileCookie(request.cookies.get('user_profile')?.value);

  const isProtectedRoute =
    pathname.startsWith('/hostess') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/mis-reservas') ||
    pathname.startsWith('/profile');

  if (isProtectedRoute && !sessionToken) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('returnUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const activeStaffRole =
    profile?.staffAssignments?.find((a) => a.isActive)?.staffRole ||
    profile?.staffAssignments?.[0]?.staffRole;

  if (pathname === '/login' && sessionToken) {
    const defaultUrl = getDefaultRouteForUser(profile?.systemRole, activeStaffRole);
    return NextResponse.redirect(new URL(defaultUrl, request.url));
  }

  if (sessionToken && profile) {
    const redirectPath = resolveAuthenticatedRedirect(pathname, profile, activeStaffRole);
    if (redirectPath) return NextResponse.redirect(new URL(redirectPath, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/hostess/:path*',
    '/admin/:path*',
    '/mis-reservas/:path*',
    '/profile/:path*',
    '/login',
  ],
};
