'use client';
import { useState, useEffect, useCallback } from 'react';
import {
  Download,
  Search,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Users,
  UserCheck,
  UserX,
  Power,
  Briefcase,
} from 'lucide-react';
import { apiClient } from '@/lib/api';
import { Can } from '@/components/Can';
import { PERMISSIONS } from '@/lib/permissions';
import { useAuth } from '@/context/AuthContext';
import { StatusToggleModal } from '@/components/StatusToggleModal';

const ITEMS_PER_PAGE = 10;

interface Customer {
  id: number;
  fullName: string;
  email: string | null;
  phone: string;
  address: string | null;
  gender: string | null;
  status: string;
  joinedDate: string | null;
  enabled: boolean;
  disabledReason: string | null;
  disabledAt: string | null;
  /** Also works as a provider (same account). */
  provider: boolean;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [statusTarget, setStatusTarget] = useState<Customer | null>(null);
  const { hasPermission } = useAuth();
  const canManageStatus = hasPermission(PERMISSIONS.CUSTOMER_STATUS_MANAGE);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiClient.getCustomers();
      setCustomers(Array.isArray(data) ? data : []);
      setCurrentPage(1);
    } catch (error) {
      console.error('Error fetching customers:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleExport = () => {
    const headers = ['Full Name', 'Email', 'Phone', 'Address', 'Gender', 'Status', 'Suspension reason', 'Also provider'];
    const rows = customers.map((c) => [
      c.fullName,
      c.email,
      c.phone,
      c.address,
      c.gender,
      c.enabled ? 'Active' : 'Suspended',
      c.disabledReason ?? '',
      c.provider ? 'Yes' : 'No',
    ]);
    // Quote every cell so commas in names or reasons do not break the columns
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csvContent = [headers, ...rows].map((e) => e.map(cell).join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'customers_list.csv';
    a.click();
  };

  const filteredCustomers = customers
    .filter(
      (c) =>
        c.fullName?.toLowerCase().includes(search.toLowerCase()) ||
        c.email?.toLowerCase().includes(search.toLowerCase()) ||
        c.phone?.includes(search)
    )
    // Pending/Inactive items always on top
    .sort((a, b) => {
      const aPending = a.enabled ? 1 : 0;
      const bPending = b.enabled ? 1 : 0;
      return aPending - bPending;
    });

  const totalPages = Math.ceil(filteredCustomers.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedCustomers = filteredCustomers.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE
  );

  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  const activeCount = customers.filter((c) => c.enabled).length;
  const inactiveCount = customers.length - activeCount;

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1024]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          <p className="text-slate-500 dark:text-slate-400 text-sm">Loading customers...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent">
      {/* Page Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Customer Management</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              {customers.length} total customers
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={fetchCustomers}
              className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl text-sm font-medium transition"
            >
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.REPORT_EXPORT}>
              <button
                onClick={handleExport}
                className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-sm font-medium transition shadow-lg shadow-indigo-500/20"
              >
                <Download size={15} /> Export CSV
              </button>
            </Can>
          </div>
        </div>
      </div>

      <div className="p-6 lg:p-8 space-y-6">
        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[
            {
              label: 'Total Customers',
              value: customers.length,
              icon: Users,
              gradient: 'from-indigo-600 to-purple-600',
            },
            {
              label: 'Active',
              value: activeCount,
              icon: UserCheck,
              gradient: 'from-emerald-600 to-teal-600',
            },
            {
              label: 'Suspended',
              value: inactiveCount,
              icon: UserX,
              gradient: 'from-rose-600 to-red-600',
            },
          ].map((s, i) => (
            <div
              key={i}
              className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm dark:shadow-lg"
            >
              <div className={`absolute inset-0 opacity-10 dark:opacity-15 bg-gradient-to-br ${s.gradient}`} />
              <div className="relative flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {s.label}
                  </p>
                  <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{s.value}</p>
                </div>
                <div className={`p-3 rounded-xl bg-gradient-to-br ${s.gradient}`}>
                  <s.icon size={22} className="text-white" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative max-w-xs">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          />
          <input
            type="text"
            placeholder="Search name, email or phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm dark:shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-xs tracking-wide">
                <tr>
                  {['Name', 'Email', 'Phone', 'Address', 'Gender', 'Status', ...(canManageStatus ? ['Actions'] : [])].map((h) => (
                    <th key={h} className={`px-6 py-4 font-medium ${h === 'Actions' ? 'text-center' : 'text-left'}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={canManageStatus ? 7 : 6} className="px-6 py-16 text-center text-slate-400 dark:text-slate-500">
                      No customers found
                    </td>
                  </tr>
                ) : (
                  paginatedCustomers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                            {c.fullName?.[0] ?? '?'}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white">{c.fullName}</span>
                            {c.provider && (
                              <span className="mt-0.5 flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400">
                                <Briefcase size={11} /> Also a provider
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400">{c.email}</td>
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-mono">{c.phone}</td>
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400">{c.address}</td>
                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400 capitalize">{c.gender}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                            c.enabled
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                              : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30'
                          }`}
                        >
                          {c.enabled ? 'Active' : 'Suspended'}
                        </span>
                        {!c.enabled && c.disabledReason && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-[220px] truncate" title={c.disabledReason}>
                            {c.disabledReason}
                          </p>
                        )}
                      </td>
                      {canManageStatus && (
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => setStatusTarget(c)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition ${
                              c.enabled
                                ? 'border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                                : 'border-emerald-200 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                            }`}
                          >
                            <Power size={13} /> {c.enabled ? 'Suspend' : 'Reactivate'}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3 sm:mb-0">
                Showing {startIndex + 1} to{' '}
                {Math.min(startIndex + ITEMS_PER_PAGE, filteredCustomers.length)} of{' '}
                {filteredCustomers.length} customers
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  <ChevronLeft size={18} />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => goToPage(page)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                      currentPage === page
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {statusTarget && (
        <StatusToggleModal
          target="customers"
          id={statusTarget.id}
          name={`${statusTarget.fullName} · ${statusTarget.phone}`}
          currentlyEnabled={statusTarget.enabled}
          onClose={() => setStatusTarget(null)}
          onDone={(enabled, reason) => {
            setCustomers((all) =>
              all.map((c) =>
                c.id === statusTarget.id
                  ? { ...c, enabled, status: enabled ? 'Active' : 'Disabled', disabledReason: reason }
                  : c
              )
            );
            setStatusTarget(null);
          }}
        />
      )}
    </div>
  );
}