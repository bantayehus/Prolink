'use client';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function AccessDenied() {
  const { homeRoute, user } = useAuth();
  return (
    <div className="flex flex-col items-center justify-center py-32 px-6 text-center gap-4">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-500/10 flex items-center justify-center">
        <ShieldAlert className="w-8 h-8 text-rose-500" />
      </div>
      <h1 className="text-xl font-bold text-slate-900 dark:text-white">Access denied</h1>
      <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">
        Your role{user?.roles?.length ? ` (${user.roles.map((r) => r.name).join(', ')})` : ''} does not include
        permission to open this page. Contact a Super Admin if you need access.
      </p>
      <Link
        href={homeRoute}
        className="mt-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-sm font-semibold transition"
      >
        Go to my home page
      </Link>
    </div>
  );
}
