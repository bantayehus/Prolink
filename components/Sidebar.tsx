'use client';
import { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  MessageSquare,
  UserCog,
  ShieldCheck,
  ScrollText,
  Wallet,
  Megaphone,
  Languages,
  ClipboardCheck,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ROUTE_PERMISSIONS } from '@/lib/permissions';

const menuSections = [
  {
    title: 'Marketplace',
    items: [
      { name: 'Dashboard', icon: LayoutDashboard, href: '/' },
      { name: 'Providers', icon: UserCheck, href: '/providers' },
      { name: 'Customers', icon: Users, href: '/customers' },
      { name: 'Categories', icon: Package, href: '/categories' },
      { name: 'Services', icon: Briefcase, href: '/services' },
      { name: 'Orders', icon: ShoppingCart, href: '/orders' },
      { name: 'Commissions', icon: Wallet, href: '/commissions' },
      { name: 'Advertisements', icon: Megaphone, href: '/advertisements' },
      { name: 'App Translations', icon: Languages, href: '/translations' },
      { name: 'Consultancy & Audit', icon: ClipboardCheck, href: '/consultancy' },
      { name: 'Feedbacks', icon: MessageSquare, href: '/feedbacks' },
    ],
  },
  {
    title: 'Access Control',
    items: [
      { name: 'Admin Users', icon: UserCog, href: '/admin-users' },
      { name: 'Roles & Permissions', icon: ShieldCheck, href: '/roles' },
      { name: 'Audit Log', icon: ScrollText, href: '/audit-logs' },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { hasAnyPermission } = useAuth();

  // Only show the pages the signed-in admin's roles allow
  const sections = menuSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => hasAnyPermission(ROUTE_PERMISSIONS[item.href] ?? [])),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <aside
      className={`relative z-10 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 h-screen flex flex-col transition-all duration-300 ease-in-out ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Logo Area */}
      <div className="h-16 flex items-center gap-3 px-4 border-b border-slate-200 dark:border-slate-800">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold text-lg">P</span>
        </div>

        {!collapsed && (
          <div className="min-w-0 flex-1">
            <h1 className="text-slate-900 dark:text-white font-semibold text-sm leading-tight truncate">
              Prolink Admin
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-500 truncate">Management Portal</p>
          </div>
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="ml-auto p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white transition"
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.title} className="space-y-1.5">
            {!collapsed && (
              <p className="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {section.title}
              </p>
            )}
            {section.items.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/'));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-50 dark:bg-indigo-600/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && <span className="truncate">{item.name}</span>}
            </Link>
          );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Section */}
      {/* <div className="p-3 border-t border-slate-200 dark:border-slate-800">
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-slate-800 hover:text-red-600 dark:hover:text-red-400 transition"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div> */}
    </aside>
  );
}