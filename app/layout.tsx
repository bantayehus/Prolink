'use client';
import { usePathname } from 'next/navigation';
import { AuthProvider, useAuth, CHANGE_PASSWORD_ROUTE } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { AccessDenied } from "@/components/AccessDenied";
import { requiredPermissionsFor } from "@/lib/permissions";
import "./globals.css";

function AppContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { loading, isAuthenticated, user, hasAnyPermission } = useAuth();

  const isLoginPage = pathname === '/login';

  // 1. Still determining auth status
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-[#0B1024]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-500 dark:text-slate-400 text-sm">Checking authentication...</p>
        </div>
      </div>
    );
  }

  // 2. Not logged in → ONLY show login page
  if (!isAuthenticated) {
    if (isLoginPage) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#0B1024]">
          <AnimatedBackground />
          <div className="relative z-10">{children}</div>
        </div>
      );
    }
    // Force redirect (extra safety)
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-[#0B1024]">
        <div className="text-slate-500 dark:text-slate-400">Redirecting to login...</div>
      </div>
    );
  }

  // 3. Temporary password → only the change-password page is available
  if (user?.mustChangePassword) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B1024]">
        <AnimatedBackground />
        <div className="relative z-10">
          {pathname === CHANGE_PASSWORD_ROUTE ? (
            children
          ) : (
            <div className="flex h-screen items-center justify-center text-slate-500 dark:text-slate-400">
              Redirecting...
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4. Logged in → show app, guarding pages by permission
  const required = requiredPermissionsFor(pathname);
  const allowed = !required || hasAnyPermission(required);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-[#0B1024]">
      <AnimatedBackground />
      {!isLoginPage && <Sidebar />}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {!isLoginPage && <TopBar />}
        <main className="flex-1 overflow-auto bg-slate-50/80 dark:bg-[#0B1024]/80 backdrop-blur-sm">
          {allowed ? children : <AccessDenied />}
        </main>
      </div>
    </div>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider>
          <AuthProvider>
            <AppContent>{children}</AppContent>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}