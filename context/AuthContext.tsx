// 'use client';
// import { createContext, useContext, useState, useEffect } from 'react';
// import { useRouter, usePathname } from 'next/navigation';
// import { apiClient, LoginResponse } from '@/lib/api';

// interface AuthContextType {
//   isAuthenticated: boolean;
//   user: any | null;
//   login: (phone: string, password: string) => Promise<boolean>;
//   logout: () => void;
//   loading: boolean;
// }

// const AuthContext = createContext<AuthContextType>({
//   isAuthenticated: false,
//   user: null,
//   login: async () => false,
//   logout: () => {},
//   loading: true,
// });

// export function AuthProvider({ children }: { children: React.ReactNode }) {
//   const [isAuthenticated, setIsAuthenticated] = useState(false);
//   const [user, setUser] = useState<any>(null);
//   const [loading, setLoading] = useState(true);

//   const router = useRouter();
//   const pathname = usePathname();

//   // Initial auth check
//   useEffect(() => {
//     const token = localStorage.getItem('adminToken');
//     if (token) {
//       apiClient.setToken(token);
//       setIsAuthenticated(true);
//       // You can also fetch user profile here if needed
//     }
//     setLoading(false);
//   }, []);

//   // Token expired listener
//   useEffect(() => {
//     const handleExpired = () => {
//       setIsAuthenticated(false);
//       setUser(null);
//       router.push('/login');
//     };

//     window.addEventListener('token-expired', handleExpired);
//     return () => window.removeEventListener('token-expired', handleExpired);
//   }, [router]);

//   // Protected routing logic
//   useEffect(() => {
//     if (loading) return;

//     if (!isAuthenticated && pathname !== '/login') {
//       router.replace('/login');        // Use replace instead of push
//     } else if (isAuthenticated && pathname === '/login') {
//       router.replace('/');
//     }
//   }, [isAuthenticated, pathname, router, loading]);

//   const login = async (phone: string, password: string): Promise<boolean> => {
//     try {
//       const response: LoginResponse = await apiClient.login(phone, password);

//       if (response.token) {
//         apiClient.setToken(response.token);
//         setIsAuthenticated(true);
//         setUser({
//           fullName: response.fullName || 'Admin User',
//           phone,
//           roles: '',
//         });
//         router.replace('/'); // Use replace
//         return true;
//       }
//       return false;
//     } catch (error) {
//       console.error('Login failed:', error);
//       return false;
//     }
//   };

//   const logout = () => {
//     apiClient.clearToken();
//     setIsAuthenticated(false);
//     setUser(null);
//     router.replace('/login');
//   };

//   return (
//     <AuthContext.Provider value={{ isAuthenticated, user, login, logout, loading }}>
//       {children}
//     </AuthContext.Provider>
//   );
// }

// export const useAuth = () => useContext(AuthContext);

'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { apiClient, CurrentUser, LoginResponse } from '@/lib/api';
import { Permission, firstAccessibleRoute } from '@/lib/permissions';

export const CHANGE_PASSWORD_ROUTE = '/account/password';

interface AuthContextType {
  isAuthenticated: boolean;
  user: CurrentUser | null;
  login: (phone: string, password: string) => Promise<boolean>;
  logout: () => void;
  /** Re-reads roles and permissions from the backend (e.g. after editing your own role). */
  refreshUser: () => Promise<CurrentUser | null>;
  loading: boolean;
  hasPermission: (permission: Permission | string) => boolean;
  /** True when the user holds at least one of the permissions (an empty list means "no requirement"). */
  hasAnyPermission: (permissions: (Permission | string)[]) => boolean;
  /** Where to send the user after login: the first page they are allowed to open. */
  homeRoute: string;
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  user: null,
  login: async () => false,
  logout: () => {},
  refreshUser: async () => null,
  loading: true,
  hasPermission: () => false,
  hasAnyPermission: () => false,
  homeRoute: '/',
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  const router = useRouter();
  const pathname = usePathname();
  const isAuthenticated = !!user;

  const permissionSet = useMemo(() => new Set(user?.permissions ?? []), [user]);
  const hasPermission = useCallback((p: Permission | string) => permissionSet.has(p), [permissionSet]);
  const hasAnyPermission = useCallback(
    (ps: (Permission | string)[]) => ps.length === 0 || ps.some((p) => permissionSet.has(p)),
    [permissionSet]
  );
  const homeRoute = useMemo(
    () => (user?.mustChangePassword ? CHANGE_PASSWORD_ROUTE : firstAccessibleRoute(hasAnyPermission) ?? CHANGE_PASSWORD_ROUTE),
    [user, hasAnyPermission]
  );

  const clearSession = useCallback(() => {
    apiClient.clearToken();
    setUser(null);
  }, []);

  /** Loads the signed-in user; only accounts with back-office access (ROLE_ADMIN) are accepted. */
  const loadCurrentUser = useCallback(async (): Promise<CurrentUser> => {
    const me = await apiClient.getMe();
    if (!me.admin) {
      clearSession();
      throw new Error('This account is not authorized to access the admin portal.');
    }
    setUser(me);
    return me;
  }, [clearSession]);

  // Initial auth check: validate a stored token against the backend instead of trusting it
  useEffect(() => {
    const check = apiClient.getToken()
      ? // eslint-disable-next-line react-hooks/set-state-in-effect -- async: state is only set after the request resolves
        loadCurrentUser().catch(() => clearSession())
      : Promise.resolve();
    check.finally(() => setLoading(false));
  }, [loadCurrentUser, clearSession]);

  // Token expired / revoked (401) and forced password change (403) signals from the API client
  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      router.replace('/login');
    };
    const handlePasswordChange = () => {
      setUser((u) => (u ? { ...u, mustChangePassword: true } : u));
    };
    window.addEventListener('token-expired', handleExpired);
    window.addEventListener('password-change-required', handlePasswordChange);
    return () => {
      window.removeEventListener('token-expired', handleExpired);
      window.removeEventListener('password-change-required', handlePasswordChange);
    };
  }, [router]);

  // Protected routing logic
  useEffect(() => {
    if (loading) return;
    const isLoginPage = pathname === '/login';

    if (!isAuthenticated && !isLoginPage) {
      router.replace('/login');
    } else if (isAuthenticated && isLoginPage) {
      router.replace(homeRoute);
    } else if (isAuthenticated && user?.mustChangePassword && pathname !== CHANGE_PASSWORD_ROUTE) {
      router.replace(CHANGE_PASSWORD_ROUTE);
    }
  }, [isAuthenticated, pathname, router, loading, user, homeRoute]);

  const login = async (phone: string, password: string): Promise<boolean> => {
    try {
      const response: LoginResponse = await apiClient.login(phone, password);
      if (!response.token) return false;

      apiClient.setToken(response.token);
      await loadCurrentUser(); // redirect happens in the routing effect once the user is known
      return true;
    } catch (error: unknown) {
      console.error('Login failed:', error);
      clearSession();
      // Rethrow so the login page can display the message
      throw error;
    }
  };

  const refreshUser = useCallback(async () => {
    try {
      return await loadCurrentUser();
    } catch {
      return null;
    }
  }, [loadCurrentUser]);

  const logout = () => {
    clearSession();
    router.replace('/login');
  };

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, user, login, logout, refreshUser, loading, hasPermission, hasAnyPermission, homeRoute }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
