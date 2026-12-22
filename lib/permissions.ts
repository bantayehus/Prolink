// Mirrors com.prolink.enumm.Permission on the backend.
// The backend is the source of truth and enforces every check; the portal uses these
// only to hide navigation and actions the signed-in admin is not allowed to use.

export const PERMISSIONS = {
  DASHBOARD_VIEW: 'DASHBOARD_VIEW',

  PROVIDER_VIEW: 'PROVIDER_VIEW',
  PROVIDER_VERIFY: 'PROVIDER_VERIFY',
  PROVIDER_UPDATE: 'PROVIDER_UPDATE',
  PROVIDER_DOCUMENT_VIEW: 'PROVIDER_DOCUMENT_VIEW',
  PROVIDER_STATUS_MANAGE: 'PROVIDER_STATUS_MANAGE',

  CUSTOMER_VIEW: 'CUSTOMER_VIEW',
  CUSTOMER_STATUS_MANAGE: 'CUSTOMER_STATUS_MANAGE',

  CATEGORY_VIEW: 'CATEGORY_VIEW',
  CATEGORY_CREATE: 'CATEGORY_CREATE',
  CATEGORY_UPDATE: 'CATEGORY_UPDATE',
  CATEGORY_DELETE: 'CATEGORY_DELETE',
  CATEGORY_STATUS_MANAGE: 'CATEGORY_STATUS_MANAGE',

  SERVICE_VIEW: 'SERVICE_VIEW',
  SERVICE_APPROVE: 'SERVICE_APPROVE',
  SERVICE_MANAGE: 'SERVICE_MANAGE',
  SERVICE_STATUS_MANAGE: 'SERVICE_STATUS_MANAGE',

  ORDER_VIEW: 'ORDER_VIEW',

  COMMISSION_VIEW: 'COMMISSION_VIEW',
  COMMISSION_APPROVE: 'COMMISSION_APPROVE',
  COMMISSION_SETTINGS_MANAGE: 'COMMISSION_SETTINGS_MANAGE',

  AD_VIEW: 'AD_VIEW',
  AD_MANAGE: 'AD_MANAGE',

  TRANSLATION_VIEW: 'TRANSLATION_VIEW',
  TRANSLATION_MANAGE: 'TRANSLATION_MANAGE',

  CONSULTANCY_VIEW: 'CONSULTANCY_VIEW',
  CONSULTANCY_MANAGE: 'CONSULTANCY_MANAGE',
  CONSULTANCY_ASSIGN: 'CONSULTANCY_ASSIGN',
  CONSULTANCY_REPORT_REVIEW: 'CONSULTANCY_REPORT_REVIEW',
  CONSULTANCY_SETUP: 'CONSULTANCY_SETUP',

  FEEDBACK_VIEW: 'FEEDBACK_VIEW',
  REPORT_EXPORT: 'REPORT_EXPORT',

  ADMIN_USER_VIEW: 'ADMIN_USER_VIEW',
  ADMIN_USER_CREATE: 'ADMIN_USER_CREATE',
  ADMIN_USER_UPDATE: 'ADMIN_USER_UPDATE',
  ADMIN_USER_DISABLE: 'ADMIN_USER_DISABLE',
  ADMIN_USER_RESET_PASSWORD: 'ADMIN_USER_RESET_PASSWORD',
  ADMIN_USER_DELETE: 'ADMIN_USER_DELETE',

  ADMIN_ROLE_VIEW: 'ADMIN_ROLE_VIEW',
  ADMIN_ROLE_CREATE: 'ADMIN_ROLE_CREATE',
  ADMIN_ROLE_UPDATE: 'ADMIN_ROLE_UPDATE',
  ADMIN_ROLE_DELETE: 'ADMIN_ROLE_DELETE',

  AUDIT_LOG_VIEW: 'AUDIT_LOG_VIEW',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Permission(s) required to open each page. When an array is given, any one of them is enough.
 * Pages not listed here (login, account) only require a signed-in admin.
 */
export const ROUTE_PERMISSIONS: Record<string, Permission[]> = {
  '/': [PERMISSIONS.DASHBOARD_VIEW],
  '/providers': [PERMISSIONS.PROVIDER_VIEW],
  '/customers': [PERMISSIONS.CUSTOMER_VIEW],
  '/categories': [PERMISSIONS.CATEGORY_VIEW],
  '/services': [PERMISSIONS.SERVICE_VIEW],
  '/orders': [PERMISSIONS.ORDER_VIEW],
  '/commissions': [PERMISSIONS.COMMISSION_VIEW],
  '/advertisements': [PERMISSIONS.AD_VIEW],
  '/translations': [PERMISSIONS.TRANSLATION_VIEW],
  '/consultancy': [PERMISSIONS.CONSULTANCY_VIEW],
  '/feedbacks': [PERMISSIONS.FEEDBACK_VIEW],
  '/admin-users': [PERMISSIONS.ADMIN_USER_VIEW],
  '/roles': [PERMISSIONS.ADMIN_ROLE_VIEW],
  '/audit-logs': [PERMISSIONS.AUDIT_LOG_VIEW],
};

export function requiredPermissionsFor(pathname: string): Permission[] | null {
  if (ROUTE_PERMISSIONS[pathname]) return ROUTE_PERMISSIONS[pathname];
  // Match nested routes such as /roles/12 against their section
  const section = '/' + (pathname.split('/')[1] ?? '');
  return section !== '/' && ROUTE_PERMISSIONS[section] ? ROUTE_PERMISSIONS[section] : null;
}

/** Human-readable label for a permission code, e.g. ADMIN_USER_VIEW -> "Admin User View". */
export function permissionLabel(code: string): string {
  return code
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** First page (in menu order) the user can open, or null when they have no page permission at all. */
export function firstAccessibleRoute(can: (required: Permission[]) => boolean): string | null {
  const entry = Object.entries(ROUTE_PERMISSIONS).find(([, required]) => can(required));
  return entry ? entry[0] : null;
}
