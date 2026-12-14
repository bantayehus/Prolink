'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Wallet, RefreshCw, Search, Download, Receipt, CircleCheck, CircleX, Clock, Copy, FileText, ExternalLink,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { format } from 'date-fns';
import { apiClient, CommissionPayment, CommissionStatus, errorMessage } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { Can } from '@/components/Can';
import { CommissionSettingsCard } from '@/components/CommissionSettingsCard';
import { CategoryCommissionCard } from '@/components/CategoryCommissionCard';
import {
  Modal, inputClass, labelClass, primaryButtonClass, secondaryButtonClass, dangerButtonClass,
} from '@/components/Modal';
import { exportToCSV } from '@/lib/exportUtils';

const TABS: { value: CommissionStatus | ''; label: string }[] = [
  { value: 'PENDING_REVIEW', label: 'Waiting for review' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: '', label: 'All' },
];

const STATUS_STYLE: Record<CommissionStatus, string> = {
  PENDING_REVIEW: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  APPROVED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  REJECTED: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
};
const STATUS_LABEL: Record<CommissionStatus, string> = {
  PENDING_REVIEW: 'Waiting for review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

function etb(value: unknown) {
  const n = Number(value ?? 0);
  return `ETB ${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

function when(value: string | null | undefined) {
  if (!value) return '—';
  try {
    return format(new Date(value), 'MMM d, yyyy HH:mm');
  } catch {
    return value;
  }
}

export default function CommissionsPage() {
  const [payments, setPayments] = useState<CommissionPayment[]>([]);
  const [allPayments, setAllPayments] = useState<CommissionPayment[]>([]);
  const [tab, setTab] = useState<CommissionStatus | ''>('PENDING_REVIEW');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [reload, setReload] = useState(0);

  const [selected, setSelected] = useState<CommissionPayment | null>(null);
  const [receipt, setReceipt] = useState<{ url: string; type: string } | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'view' | 'reject'>('view');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([apiClient.getCommissionPayments(tab), apiClient.getCommissionPayments('')])
      .then(([list, all]) => {
        if (cancelled) return;
        setPayments(list);
        setAllPayments(all);
      })
      .catch((e: unknown) => !cancelled && toast.error(errorMessage(e, 'Failed to load commission payments')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [tab, reload]);

  const refresh = () => {
    setLoading(true);
    setReload((k) => k + 1);
  };

  const stats = useMemo(() => {
    const sum = (s: CommissionStatus) =>
      allPayments.filter((p) => p.status === s).reduce((t, p) => t + Number(p.amount ?? 0), 0);
    const count = (s: CommissionStatus) => allPayments.filter((p) => p.status === s).length;
    return {
      pendingCount: count('PENDING_REVIEW'),
      pendingAmount: sum('PENDING_REVIEW'),
      collected: sum('APPROVED'),
      approvedCount: count('APPROVED'),
      rejectedCount: count('REJECTED'),
    };
  }, [allPayments]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter((p) =>
      [p.providerName, p.providerPhone, p.transactionId, p.paymentChannel]
        .some((v) => String(v ?? '').toLowerCase().includes(q))
    );
  }, [payments, search]);

  const openPayment = async (p: CommissionPayment) => {
    setSelected(p);
    setMode('view');
    setNote('');
    setReceipt(null);
    setReceiptLoading(true);
    try {
      const [detail, file] = await Promise.all([
        apiClient.getCommissionPayment(p.id),
        apiClient.getCommissionReceipt(p.id),
      ]);
      setSelected(detail);
      setReceipt(file);
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Failed to load payment'));
    } finally {
      setReceiptLoading(false);
    }
  };

  const closeModal = () => {
    if (receipt) URL.revokeObjectURL(receipt.url);
    setReceipt(null);
    setSelected(null);
  };

  const approve = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await apiClient.approveCommissionPayment(selected.id, note.trim());
      toast.success(`Approved ${etb(selected.amount)} from ${selected.providerName}. The provider can accept new work.`);
      closeModal();
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Approval failed'));
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!selected) return;
    if (!note.trim()) {
      toast.error('Write the reason so the provider knows what to fix.');
      return;
    }
    setBusy(true);
    try {
      await apiClient.rejectCommissionPayment(selected.id, note.trim());
      toast.success('Payment rejected. The provider was notified and must pay again.');
      closeModal();
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Rejection failed'));
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    exportToCSV(
      visible.map((p) => ({
        Submitted: when(p.submittedAt),
        Provider: p.providerName ?? '',
        Phone: p.providerPhone ?? '',
        'Transaction ID': p.transactionId,
        Channel: p.paymentChannel ?? '',
        'Jobs total (ETB)': p.ordersTotal,
        'Commission (ETB)': p.amount,
        Status: STATUS_LABEL[p.status],
        'Reviewed by': p.reviewedByName ?? '',
        'Reviewed at': when(p.reviewedAt),
        Note: p.reviewNote ?? '',
      })),
      'commission-payments'
    );
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success('Copied'));
  };

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />

      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Commission Payments</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              Check each receipt against your bank / Telebirr statement, then approve so the provider can accept new jobs.
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={refresh} className={secondaryButtonClass}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.REPORT_EXPORT}>
              <button onClick={handleExport} className={secondaryButtonClass}>
                <Download size={15} /> Export CSV
              </button>
            </Can>
          </div>
        </div>

        <CommissionSettingsCard />
        <CategoryCommissionCard />

        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat icon={<Clock size={18} />} tone="amber" label="Waiting for review" value={String(stats.pendingCount)} />
          <Stat icon={<Receipt size={18} />} tone="indigo" label="Amount under review" value={etb(stats.pendingAmount)} />
          <Stat icon={<Wallet size={18} />} tone="emerald" label={`Collected (${stats.approvedCount} approved)`} value={etb(stats.collected)} />
          <Stat icon={<CircleX size={18} />} tone="rose" label="Rejected receipts" value={String(stats.rejectedCount)} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
            {TABS.map((t) => (
              <button
                key={t.label}
                onClick={() => {
                  setLoading(true);
                  setTab(t.value);
                }}
                className={`px-4 py-2 text-sm font-medium transition ${
                  tab === t.value
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {t.label}
                {t.value === 'PENDING_REVIEW' && stats.pendingCount > 0 && (
                  <span className="ml-2 px-1.5 py-0.5 rounded-full text-[11px] bg-amber-400 text-amber-950">{stats.pendingCount}</span>
                )}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search provider, phone or transaction ID..."
              className={`${inputClass} pl-10 bg-white dark:bg-slate-900`}
            />
          </div>
        </div>
      </div>

      <div className="p-6 lg:p-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
              <p className="text-slate-500 dark:text-slate-400">Loading payments...</p>
            </div>
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <Wallet size={44} className="text-slate-300 dark:text-slate-600" />
              <p className="text-slate-500 dark:text-slate-400 font-medium">
                {tab === 'PENDING_REVIEW' ? 'No receipts waiting for review' : 'No payments found'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">Submitted</th>
                    <th className="text-left px-5 py-3 font-semibold">Provider</th>
                    <th className="text-left px-5 py-3 font-semibold">Transaction</th>
                    <th className="text-right px-5 py-3 font-semibold">Jobs</th>
                    <th className="text-right px-5 py-3 font-semibold">Commission</th>
                    <th className="text-left px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visible.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 whitespace-nowrap text-slate-500 dark:text-slate-400">{when(p.submittedAt)}</td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-800 dark:text-slate-100">{p.providerName}</p>
                        <p className="text-xs font-mono text-slate-400">{p.providerPhone}</p>
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-mono text-slate-700 dark:text-slate-200">{p.transactionId}</p>
                        <p className="text-xs text-slate-400">{p.paymentChannel ?? '—'}</p>
                      </td>
                      <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-300">
                        {etb(p.ordersTotal)}
                        <p className="text-xs text-slate-400">{p.orders?.length ?? p.orderCount ?? 0} job(s)</p>
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900 dark:text-white">{etb(p.amount)}</td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[p.status]}`}>
                          {STATUS_LABEL[p.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button onClick={() => openPayment(p)} className={secondaryButtonClass}>
                          {p.status === 'PENDING_REVIEW' ? 'Review' : 'View'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {selected && (
        <Modal
          title={`${etb(selected.amount)} from ${selected.providerName ?? 'provider'}`}
          subtitle={`Submitted ${when(selected.submittedAt)} · ${STATUS_LABEL[selected.status]}`}
          onClose={closeModal}
          size="3xl"
          tone={mode === 'reject' ? 'danger' : 'brand'}
          footer={
            selected.status === 'PENDING_REVIEW' ? (
              <Can permission={PERMISSIONS.COMMISSION_APPROVE} fallback={<span className="text-sm text-slate-400">You can view this payment but not review it.</span>}>
                {mode === 'view' ? (
                  <>
                    <button onClick={() => setMode('reject')} className={secondaryButtonClass} disabled={busy}>
                      <CircleX size={16} /> Reject
                    </button>
                    <button onClick={approve} className={primaryButtonClass} disabled={busy}>
                      <CircleCheck size={16} /> {busy ? 'Approving...' : 'Approve payment'}
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setMode('view')} className={secondaryButtonClass} disabled={busy}>
                      Back
                    </button>
                    <button onClick={reject} className={dangerButtonClass} disabled={busy}>
                      {busy ? 'Rejecting...' : 'Reject payment'}
                    </button>
                  </>
                )}
              </Can>
            ) : (
              <button onClick={closeModal} className={secondaryButtonClass}>Close</button>
            )
          }
        >
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <Detail label="Provider" value={`${selected.providerName ?? ''} · ${selected.providerPhone ?? ''}`} />
              <div>
                <p className={labelClass}>Transaction ID</p>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg font-semibold text-slate-900 dark:text-white">{selected.transactionId}</span>
                  <button onClick={() => copy(selected.transactionId)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Copy transaction ID">
                    <Copy size={15} className="text-slate-400" />
                  </button>
                </div>
              </div>
              <Detail label="Paid through" value={selected.paymentChannel ?? 'Not specified'} />
              <div className="grid grid-cols-2 gap-4">
                <Detail label="Jobs total" value={etb(selected.ordersTotal)} />
                <Detail label={`Commission (${Math.round(Number(selected.commissionRate ?? 0) * 10000) / 100}%)`} value={etb(selected.amount)} strong />
              </div>

              <div>
                <p className={labelClass}>Jobs this payment covers</p>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {(selected.orders ?? []).map((o) => (
                    <div key={o.orderId} className="px-4 py-2.5 flex justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 dark:text-slate-100 truncate">#{o.orderId} · {o.serviceName}</p>
                        <p className="text-xs text-slate-400">{o.customerName} · {o.status}</p>
                      </div>
                      <div className="text-right whitespace-nowrap">
                        <p className="text-slate-600 dark:text-slate-300">{etb(o.price)}</p>
                        <p className="text-xs text-indigo-600 dark:text-indigo-300">{etb(o.commission)}</p>
                      </div>
                    </div>
                  ))}
                  {(selected.orders ?? []).length === 0 && <p className="px-4 py-3 text-sm text-slate-400">No jobs linked.</p>}
                </div>
              </div>

              {selected.status !== 'PENDING_REVIEW' && (
                <Detail
                  label={`Reviewed ${when(selected.reviewedAt)}${selected.reviewedByName ? ' by ' + selected.reviewedByName : ''}`}
                  value={selected.reviewNote || 'No note'}
                />
              )}

              {selected.status === 'PENDING_REVIEW' && (
                <Can permission={PERMISSIONS.COMMISSION_APPROVE}>
                  <div>
                    <label className={labelClass} htmlFor="review-note">
                      {mode === 'reject' ? 'Reason for rejecting (sent to the provider)' : 'Note (optional)'}
                    </label>
                    <textarea
                      id="review-note"
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={mode === 'reject' ? 'e.g. The amount on the receipt does not match / transaction not found' : 'e.g. Checked against CBE statement'}
                      className={inputClass}
                    />
                  </div>
                </Can>
              )}
            </div>

            <div>
              <p className={labelClass}>Receipt</p>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 min-h-[320px] flex items-center justify-center overflow-hidden">
                {receiptLoading ? (
                  <div className="animate-spin w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
                ) : !receipt ? (
                  <p className="text-sm text-slate-400">Receipt could not be loaded.</p>
                ) : receipt.type === 'application/pdf' ? (
                  <iframe src={receipt.url} title="Receipt" className="w-full h-[460px]" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={receipt.url} alt="Payment receipt" className="max-h-[460px] w-auto object-contain" />
                )}
              </div>
              {receipt && (
                <a href={receipt.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm text-indigo-600 dark:text-indigo-300 hover:underline">
                  {receipt.type === 'application/pdf' ? <FileText size={14} /> : <ExternalLink size={14} />} Open full size
                </a>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: 'amber' | 'indigo' | 'emerald' | 'rose' }) {
  const tones = {
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300',
  };
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tones[tone]}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{label}</p>
        <p className="text-lg font-bold text-slate-900 dark:text-white truncate">{value}</p>
      </div>
    </div>
  );
}

function Detail({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <p className={labelClass}>{label}</p>
      <p className={strong ? 'text-lg font-bold text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-200'}>{value}</p>
    </div>
  );
}
