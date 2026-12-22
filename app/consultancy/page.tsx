'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClipboardCheck, RefreshCw, Search, Settings2, Download, Inbox, Handshake, FileCheck2, Users } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { apiClient, ConsultancyInbox, errorMessage } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { Can } from '@/components/Can';
import { inputClass, secondaryButtonClass, primaryButtonClass } from '@/components/Modal';
import { exportToCSV } from '@/lib/exportUtils';
import {
  CONSULTANCY_STATUSES, CONSULTANCY_STATUS_LABEL, CONSULTANCY_STATUS_STYLE, NEEDS_MINISTRY, etb, when,
} from '@/lib/consultancy';

const TABS: { value: string; label: string }[] = [
  { value: 'OPEN', label: 'Open' },
  { value: 'SUBMITTED', label: 'New' },
  { value: 'FEE_NEGOTIATION', label: 'Negotiating' },
  { value: 'FEE_AGREED', label: 'To assign' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'REPORT_SUBMITTED', label: 'Report review' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ALL', label: 'All' },
];

export default function ConsultancyInboxPage() {
  const router = useRouter();
  const [data, setData] = useState<ConsultancyInbox | null>(null);
  const [tab, setTab] = useState('OPEN');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [reload, setReload] = useState(0);
  const key = `${tab}|${query}|${page}|${reload}`;
  const [loadedKey, setLoadedKey] = useState('');
  const loading = loadedKey !== key;

  // Search runs on the server, a moment after typing stops
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(0);
      setQuery(search.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getConsultancyRequests({ status: tab, search: query, page, size: 20 })
      .then((d) => !cancelled && setData(d))
      .catch((e: unknown) => !cancelled && toast.error(errorMessage(e, 'Failed to load requests')))
      .finally(() => !cancelled && setLoadedKey(key));
    return () => {
      cancelled = true;
    };
  }, [tab, query, page, key]);

  const counts = data?.counts;
  const count = (value: string) => {
    if (!counts) return 0;
    if (value === 'OPEN') return CONSULTANCY_STATUSES.filter((s) => !['COMPLETED', 'REJECTED', 'CANCELLED'].includes(s)).reduce((t, s) => t + (counts[s] ?? 0), 0);
    if (value === 'ALL') return Object.values(counts).reduce((t, n) => t + n, 0);
    if (value === 'IN_PROGRESS') return (counts.ASSIGNED ?? 0) + (counts.IN_PROGRESS ?? 0);
    return counts[value as keyof typeof counts] ?? 0;
  };
  const rows = data?.page.content ?? [];

  const handleExport = () => {
    exportToCSV(
      rows.map((r) => ({
        Reference: r.referenceCode,
        Organization: r.organizationName,
        Sector: r.sector ?? '',
        Type: r.requestTypeName,
        Status: CONSULTANCY_STATUS_LABEL[r.status],
        Submitted: when(r.submittedAt),
        'Agreed fee (ETB)': r.agreedFee ?? '',
        Paid: r.feePaid ? 'Yes' : 'No',
        'Due date': r.dueDate ?? '',
      })),
      'consultancy-requests'
    );
  };

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Consultancy & Audit</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              Organizations&apos; requests for Ministry consultancy and audits: review, agree the fee, assign consultants and approve reports.
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => setReload((k) => k + 1)} className={secondaryButtonClass}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.REPORT_EXPORT}>
              <button onClick={handleExport} className={secondaryButtonClass}>
                <Download size={15} /> Export CSV
              </button>
            </Can>
            <Link href="/consultancy/setup" className={primaryButtonClass}>
              <Settings2 size={15} /> Request form setup
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat icon={<Inbox size={18} />} tone="amber" label="New requests to review" value={counts?.SUBMITTED ?? 0} />
          <Stat icon={<Handshake size={18} />} tone="indigo" label="Fee negotiation" value={counts?.FEE_NEGOTIATION ?? 0} />
          <Stat icon={<Users size={18} />} tone="violet" label="Waiting for consultants" value={counts?.FEE_AGREED ?? 0} />
          <Stat icon={<FileCheck2 size={18} />} tone="emerald" label="Reports to review" value={counts?.REPORT_SUBMITTED ?? 0} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
            {TABS.map((t) => (
              <button
                key={t.value}
                onClick={() => {
                  setPage(0);
                  setTab(t.value);
                }}
                className={`px-4 py-2 text-sm font-medium transition ${
                  tab === t.value ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {t.label}
                <span className={`ml-2 px-1.5 py-0.5 rounded-full text-[11px] ${tab === t.value ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800'}`}>
                  {count(t.value)}
                </span>
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search organization, reference, sector or type..."
              className={`${inputClass} pl-10 bg-white dark:bg-slate-900`}
            />
          </div>
        </div>
      </div>

      <div className="p-6 lg:p-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {loading && !data ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
              <p className="text-slate-500 dark:text-slate-400">Loading requests...</p>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <ClipboardCheck size={44} className="text-slate-300 dark:text-slate-600" />
              <p className="text-slate-500 dark:text-slate-400 font-medium">No requests here</p>
              <p className="text-sm text-slate-400 max-w-md text-center">
                Organizations send requests from the app, under a category set up for consultancy.
              </p>
            </div>
          ) : (
            <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">Reference</th>
                    <th className="text-left px-5 py-3 font-semibold">Organization</th>
                    <th className="text-left px-5 py-3 font-semibold">Request</th>
                    <th className="text-right px-5 py-3 font-semibold">Fee</th>
                    <th className="text-left px-5 py-3 font-semibold">Status</th>
                    <th className="text-left px-5 py-3 font-semibold">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => router.push(`/consultancy/${r.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="px-5 py-3 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {NEEDS_MINISTRY.includes(r.status) && <span className="inline-block w-2 h-2 rounded-full bg-amber-400 mr-2" title="Needs your action" />}
                        {r.referenceCode}
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-800 dark:text-slate-100">{r.organizationName}</p>
                        <p className="text-xs text-slate-400">{r.sector ?? '—'}</p>
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{r.requestTypeName}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {r.agreedFee != null ? (
                          <>
                            <p className="font-semibold text-slate-900 dark:text-white">{etb(r.agreedFee)}</p>
                            <p className={`text-xs ${r.feePaid ? 'text-emerald-600' : 'text-slate-400'}`}>{r.feePaid ? 'Paid' : 'Not paid yet'}</p>
                          </>
                        ) : r.pendingOfferAmount != null ? (
                          <>
                            <p className="text-slate-700 dark:text-slate-200">{etb(r.pendingOfferAmount)}</p>
                            <p className="text-xs text-slate-400">
                              {r.pendingOfferBy === 'ORGANIZATION' ? 'Proposed by organization' : 'Offered, awaiting reply'}
                            </p>
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${CONSULTANCY_STATUS_STYLE[r.status]}`}>
                          {r.status === 'FEE_NEGOTIATION' && r.pendingOfferBy === 'ORGANIZATION' ? 'Counter-offer to answer' : CONSULTANCY_STATUS_LABEL[r.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap text-slate-500 dark:text-slate-400">{when(r.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && data.page.totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 dark:border-slate-800 text-sm">
              <span className="text-slate-500">
                Page {data.page.page + 1} of {data.page.totalPages} · {data.page.totalElements} requests
              </span>
              <div className="flex gap-2">
                <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className={secondaryButtonClass}>Previous</button>
                <button disabled={page + 1 >= data.page.totalPages} onClick={() => setPage((p) => p + 1)} className={secondaryButtonClass}>Next</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone: 'amber' | 'indigo' | 'emerald' | 'violet' }) {
  const tones = {
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    violet: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300',
  };
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tones[tone]}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{label}</p>
        <p className="text-lg font-bold text-slate-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}
