import type { AccessRole, AppSettings } from '../types/loan';
import type { ActiveRoute } from '../components/HomeDashboard';

export const SHARED_ALLOWED_ROUTES: ActiveRoute[] = [
  'HOME',
  'BTN1',
  'BTN2',
  'BTN3',
  'BTN6',
  'BTN7',
  'BTN8',
  'BTN9',
];

export const OWNER_ONLY_ROUTES: ActiveRoute[] = ['BTN4', 'BTN5'];

export const VIEWER_ALLOWED_ROUTES: ActiveRoute[] = [
  'HOME',
  'BTN1',
  'BTN4',
  'BTN6',
  'BTN7',
  'BTN8',
  'BTN9',
];

export function normalizeAccessRole(role?: string | null): AccessRole {
  if (role === 'OWNER') return 'OWNER';
  if (role === 'VIEWER') return 'VIEWER';
  return 'SHARED';
}

export function isOwnerLockedRoute(role: AccessRole, route: ActiveRoute): boolean {
  return role === 'SHARED' && OWNER_ONLY_ROUTES.includes(route);
}

export function isRouteAllowedForRole(role: AccessRole, route: ActiveRoute): boolean {
  if (role === 'OWNER') return true;
  if (role === 'VIEWER') return VIEWER_ALLOWED_ROUTES.includes(route);
  return SHARED_ALLOWED_ROUTES.includes(route);
}

/**
 * Bảo toàn quyền cho thiết bị cũ của Chủ sở hữu / Lãnh đạo khi nâng cấp phiên bản,
 * đồng thời đặt mặc định 'SHARED' cho mọi thiết bị mới mở link chia sẻ.
 */
export function resolveInitialRoleForMigration(
  storedSettings: Partial<AppSettings> | undefined,
  hasLegacyOwnerData: boolean
): AccessRole {
  if (!storedSettings) {
    return hasLegacyOwnerData ? 'OWNER' : 'SHARED';
  }
  if (storedSettings.accessRole === 'VIEWER') return 'VIEWER';
  if (storedSettings.accessRole === 'SHARED') return 'SHARED';
  if (storedSettings.accessRole === 'OWNER') return 'OWNER';
  // Phiên bản rất cũ chưa lưu accessRole
  if ((storedSettings.gasUrl && storedSettings.gasUrl.trim()) || hasLegacyOwnerData) {
    return 'OWNER';
  }
  return 'SHARED';
}
