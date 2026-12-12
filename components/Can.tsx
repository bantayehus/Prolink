'use client';
import { useAuth } from '@/context/AuthContext';
import { Permission } from '@/lib/permissions';

/**
 * Renders children only when the signed-in admin has the permission (or any of the permissions).
 * UI convenience only: the backend enforces every permission independently.
 *
 *   <Can permission={PERMISSIONS.CATEGORY_CREATE}><button>Add</button></Can>
 *   <Can anyOf={[PERMISSIONS.ADMIN_USER_UPDATE, PERMISSIONS.ADMIN_USER_DELETE]}>...</Can>
 */
export function Can({
  permission,
  anyOf,
  fallback = null,
  children,
}: {
  permission?: Permission;
  anyOf?: Permission[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { hasPermission, hasAnyPermission } = useAuth();
  const allowed = permission ? hasPermission(permission) : anyOf ? hasAnyPermission(anyOf) : true;
  return <>{allowed ? children : fallback}</>;
}
