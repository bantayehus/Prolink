'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, RefreshCw, ScrollText, Search } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { format } from 'date-fns';
import { AuditLogEntry, apiClient, errorMessage } from '@/lib/api';
import { exportToCSV } from '@/lib/exportUtils';
import { PERMISSIONS } from '@/lib/permissions';
import { Can } from '@/components/Can';
import { filterSelectClass, inputClass, secondaryButtonClass } from '@/components/Modal';

const PAGE_SIZE = 20;

// Keep in sync with com.prolink.security.AuditAction
const ACTIONS: { value: string; label: string }[] = [
  { value: 'ADMIN_LOGIN', label: 'Admin sign-in' },
  { value: 'PASSWORD_CHANGED', label: 'Password changed' },
  { value: 'ADMIN_USER_CREATED', label: 'Admin user created' },
  { value: 'ADMIN_USER_UPDATED', label: 'Admin user updated' },
  { value: 'ADMIN_USER_ENABLED', label: 'Admin user activated' },
  { value: 'ADMIN_USER_DISABLED', label: 'Admin user deactivated' },
  { value: 'ADMIN_USER_PASSWORD_RESET', label: 'Password reset' },
  { value: 'ADMIN_USER_DELETED', label: 'Admin user deleted' },
  { value: 'ROLE_CREATED', label: 'Role created' },
  { value: 'ROLE_UPDATED', label: 'Role updated' },
  { value: 'ROLE_DELETED', label: 'Role deleted' },
  { value: 'PROVIDER_VERIFIED', label: 'Provider verified' },
  { value: 'PROVIDER_UNVERIFIED', label: 'Provider rejected' },
  { value: 'SERVICE_APPROVED', label: 'Service approved' },
  { value: 'SERVICE_REJECTED', label: 'Service rejected' },
  { value: 'CATEGORY_CREATED', label: 'Category created' },
  { value: 'CATEGORY_UPDATED', label: 'Category updated' },
  { value: 'CATEGORY_DELETED', label: 'Category deleted' },
  { value: 'CATEGORY_ENABLED', label: 'Category enabled' },
  { value: 'CATEGORY_DISABLED', label: 'Category disabled' },
  { value: 'CATEGORY_COMMISSION_UPDATED', label: 'Category commission changed' },
  { value: 'COMMISSION_MODE_UPDATED', label: 'Commission mode changed' },
  { value: 'SERVICE_ENABLED', label: 'Service enabled' },
  { value: 'SERVICE_DISABLED', label: 'Service disabled' },
  { value: 'PROVIDER_ENABLED', label: 'Provider enabled' },
  { value: 'PROVIDER_DISABLED', label: 'Provider disabled' },
  { value: 'CUSTOMER_ENABLED', label: 'Customer reactivated' },
  { value: 'CUSTOMER_DISABLED', label: 'Customer suspended' },
  { value: 'COMMISSION_APPROVED', label: 'Commission approved' },
  { value: 'COMMISSION_REJECTED', label: 'Commission rejected' },
  { value: 'PROVIDER_UNBLOCKED', label: 'Provider unblocked' },
  { value: 'AD_CREATED', label: 'Advertisement created' },
  { value: 'AD_UPDATED', label: 'Advertisement updated' },
  { value: 'AD_DELETED', label: 'Advertisement deleted' },
  { value: 'MARKETPLACE_SETTINGS_UPDATED', label: 'Commission settings changed' },
];
const ACTION_LABELS = Object.fromEntries(ACTIONS.map((a) => [a.value, a.label]));

function actionTone(action: string) {
  if (/DELETED|DISABLED|REJECTED|UNVERIFIED|BLOCKED$/.test(action) && !/UNBLOCKED/.test(action)) return 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300';
  if (/CREATED|ENABLED|APPROVED|VERIFIED|UNBLOCKED/.test(action)) return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300';
  if (/LOGIN/.test(action)) return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
  return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300';
}

function formatDate(value: string) {
  try {
    return format(new Date(value), 'MMM d, yyyy HH:mm:ss');
  } catch {
    return value;
  }
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [action, setAction] = useState('');

  const [reloadKey, setReloadKey] = useState(0);
  const fetchLogs = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getAuditLogs({ search: debouncedSearch, action, page, size: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return;
        setLogs(data.content);
        setTotalPages(data.totalPages);
        setTotalElements(data.totalElements);
      })
      .catch((error: unknown) => !cancelled && toast.error(errorMessage(error, 'Failed to load audit log')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, action, page, reloadKey]);

  const handleExport = () => {
    exportToCSV(
      logs.map((l) => ({
        Time: formatDate(l.createdAt),
        Actor: l.actorName ?? '',
        'Actor Phone': l.actorPhone ?? '',
        Action: ACTION_LABELS[l.action] ?? l.action,
        Target: [l.targetType, l.targetId].filter(Boolean).join(' #'),
        Details: l.details ?? '',
        IP: l.ipAddress ?? '',
      })),
      'audit-log'
    );
    toast.success('Exported current page');
  };

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />

      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Audit Log</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              Who did what and when in the admin portal · {totalElements} entries
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={fetchLogs} className={secondaryButtonClass}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.REPORT_EXPORT}>
              <button onClick={handleExport} className={secondaryButtonClass}>
                <Download size={15} /> Export CSV
              </button>
            </Can>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search actor, phone, details..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} pl-10 bg-white dark:bg-slate-900`}
            />
          </div>
          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(0);
            }}
            className={filterSelectClass}
            aria-label="Filter by action"
          >
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-6 lg:p-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
              <p className="text-slate-500 dark:text-slate-400">Loading audit log...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <ScrollText size={44} className="text-slate-300 dark:text-slate-600" />
              <p className="text-slate-500 dark:text-slate-400 font-medium">No entries found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">Time</th>
                    <th className="text-left px-5 py-3 font-semibold">Actor</th>
                    <th className="text-left px-5 py-3 font-semibold">Action</th>
                    <th className="text-left px-5 py-3 font-semibold">Details</th>
                    <th className="text-left px-5 py-3 font-semibold">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {logs.map((l) => (
                    <tr key={l.id} className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 whitespace-nowrap text-slate-500 dark:text-slate-400">{formatDate(l.createdAt)}</td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-800 dark:text-slate-100">{l.actorName ?? 'System'}</p>
                        {l.actorPhone && <p className="text-xs font-mono text-slate-400">{l.actorPhone}</p>}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${actionTone(l.action)}`}>
                          {ACTION_LABELS[l.action] ?? l.action}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300 max-w-xl break-words">{l.details}</td>
                      <td className="px-5 py-3 text-xs font-mono text-slate-400 whitespace-nowrap">{l.ipAddress ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-500">
              <span>
                Page {page + 1} of {totalPages}
              </span>
              <div className="flex gap-2">
                <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className={secondaryButtonClass} aria-label="Previous page">
                  <ChevronLeft size={16} />
                </button>
                <button
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className={secondaryButtonClass}
                  aria-label="Next page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
