'use client';
import { useEffect, useState } from 'react';
import { Pencil, RotateCcw, Tags, Check, X, Layers, LayoutGrid, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  apiClient,
  errorMessage,
  type CategoryCommission,
  type CommissionMode,
  type MarketplaceSettings,
} from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { useAuth } from '@/context/AuthContext';
import { StatusPill } from '@/components/StatusToggleModal';

const MAX_PERCENT = 30;

const MODES: { value: CommissionMode; title: string; description: string; icon: React.ReactNode }[] = [
  {
    value: 'ALL_CATEGORIES',
    title: 'Same rate for all categories',
    description: 'Every job is charged the commission rate above.',
    icon: <Layers size={18} />,
  },
  {
    value: 'PER_CATEGORY',
    title: 'Separate rate per category',
    description: 'Each category is charged its own rate; categories without one use the default.',
    icon: <LayoutGrid size={18} />,
  },
];

/**
 * How commission is set: one rate for all categories, or a separate rate per category, plus the
 * per-category rates. The rate in force is locked onto each job when the provider accepts it, so
 * changes only affect jobs accepted afterwards.
 */
export function CategoryCommissionCard({
  mode,
  defaultPercent,
  reloadKey,
  onModeChanged,
}: {
  mode: CommissionMode;
  defaultPercent: number;
  reloadKey: number;
  onModeChanged: (settings: MarketplaceSettings) => void;
}) {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission(PERMISSIONS.COMMISSION_SETTINGS_MANAGE);
  const [rows, setRows] = useState<CategoryCommission[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [switching, setSwitching] = useState(false);
  const perCategory = mode === 'PER_CATEGORY';

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getCategoryCommissions()
      .then((data) => !cancelled && setRows(data.categories))
      .catch((e: unknown) => !cancelled && setError(errorMessage(e, 'Could not load category commissions')));
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const switchMode = async (next: CommissionMode) => {
    if (next === mode || switching) return;
    setSwitching(true);
    try {
      const saved = await apiClient.updateCommissionMode(next);
      toast.success(
        next === 'PER_CATEGORY'
          ? 'Each category now uses its own rate'
          : 'All categories now use the same rate'
      );
      onModeChanged(saved);
    } catch (e) {
      toast.error(errorMessage(e, 'Could not change how commission is set'));
    } finally {
      setSwitching(false);
    }
  };

  const save = async (row: CategoryCommission, percent: number | null) => {
    if (percent !== null) {
      if (!Number.isFinite(percent) || percent < 0 || percent > MAX_PERCENT) {
        toast.error(`Commission rate must be between 0 and ${MAX_PERCENT}%.`);
        return;
      }
      if (Math.round(percent * 100) !== percent * 100) {
        toast.error('Use at most 2 decimals, e.g. 4.75.');
        return;
      }
    }
    setSavingId(row.categoryId);
    try {
      const saved = await apiClient.updateCategoryCommission(row.categoryId, percent);
      setRows((all) => all?.map((r) => (r.categoryId === saved.categoryId ? saved : r)) ?? null);
      setEditingId(null);
      toast.success(
        percent === null
          ? `${row.name} rate cleared (uses the default)`
          : `${row.name} commission set to ${percent}%`
      );
    } catch (e) {
      toast.error(errorMessage(e, 'Could not save the commission rate'));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tags size={16} className="text-indigo-500" />
            <h2 className="font-semibold text-slate-900 dark:text-white">How commission is set</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Changes apply to jobs accepted from now on.</p>
        </div>
        <div role="radiogroup" aria-label="How commission is set" className="mt-3 grid sm:grid-cols-2 gap-3">
          {MODES.map((m) => {
            const selected = m.value === mode;
            return (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!canEdit || switching}
                onClick={() => switchMode(m.value)}
                className={`text-left flex gap-3 p-4 rounded-xl border-2 transition ${
                  selected
                    ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10'
                    : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-500/50'
                } ${!canEdit && !selected ? 'opacity-50' : ''} disabled:cursor-default`}
              >
                <span
                  className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    selected
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {m.icon}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">{m.title}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">{m.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        {!perCategory && (
          <p className="mt-3 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Info size={14} className="flex-shrink-0 mt-px" />
            Every category is charged {formatPercent(defaultPercent)}%. You can prepare category rates below; they are
            used only after switching to &ldquo;Separate rate per category&rdquo;.
          </p>
        )}
      </div>

      {error ? (
        <p className="p-5 text-sm text-rose-600 dark:text-rose-400">{error}</p>
      ) : !rows ? (
        <div className="p-5 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="p-5 text-sm text-slate-500 dark:text-slate-400">No categories yet.</p>
      ) : (
        <div className="overflow-x-auto max-h-[360px]">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase text-xs tracking-wide sticky top-0">
              <tr>
                <th className="px-5 py-3 text-left font-medium">Category</th>
                <th className="px-5 py-3 text-left font-medium">Status</th>
                <th className="px-5 py-3 text-left font-medium">Category rate</th>
                <th className="px-5 py-3 text-left font-medium">Charged now</th>
                {canEdit && <th className="px-5 py-3 text-right font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row) => {
                const editing = editingId === row.categoryId;
                const saving = savingId === row.categoryId;
                return (
                  <tr key={row.categoryId}>
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{row.name}</td>
                    <td className="px-5 py-3">
                      <StatusPill enabled={row.active} />
                    </td>
                    <td className="px-5 py-3">
                      {editing ? (
                        <div className="flex items-center gap-2">
                          <input
                            aria-label={`Commission rate for ${row.name}`}
                            type="number"
                            min={0}
                            max={MAX_PERCENT}
                            step="0.01"
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && draft.trim() !== '') save(row, Number(draft));
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="w-24 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            autoFocus
                          />
                          <span className="text-slate-500">%</span>
                        </div>
                      ) : row.commissionPercent != null ? (
                        <span
                          className={`font-semibold ${
                            perCategory ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {Number(row.commissionPercent)}%
                          {!perCategory && <span className="ml-2 text-xs font-medium">not in use</span>}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">Not set</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-slate-900 dark:text-white font-semibold">
                        {Number(row.effectivePercent)}%
                        <span
                          className={`ml-2 text-xs font-medium ${
                            row.usesDefault ? 'text-slate-400' : 'text-indigo-600 dark:text-indigo-400'
                          }`}
                        >
                          {row.usesDefault ? (perCategory ? 'default' : 'same for all') : 'category rate'}
                        </span>
                      </span>
                    </td>
                    {canEdit && (
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          {editing ? (
                            <>
                              <IconButton
                                label="Save"
                                disabled={saving || draft.trim() === ''}
                                onClick={() => save(row, Number(draft))}
                                tone="emerald"
                              >
                                <Check size={15} />
                              </IconButton>
                              <IconButton label="Cancel" disabled={saving} onClick={() => setEditingId(null)}>
                                <X size={15} />
                              </IconButton>
                            </>
                          ) : (
                            <>
                              <IconButton
                                label={`Set rate for ${row.name}`}
                                onClick={() => {
                                  setEditingId(row.categoryId);
                                  setDraft(String(Number(row.commissionPercent ?? row.effectivePercent)));
                                }}
                                tone="indigo"
                              >
                                <Pencil size={14} />
                              </IconButton>
                              {row.commissionPercent != null && (
                                <IconButton
                                  label={`Clear the rate for ${row.name}`}
                                  disabled={saving}
                                  onClick={() => save(row, null)}
                                >
                                  <RotateCcw size={14} />
                                </IconButton>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  tone = 'slate',
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'slate' | 'indigo' | 'emerald';
  children: React.ReactNode;
}) {
  const colors = {
    slate: 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800',
    indigo: 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10',
    emerald: 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10',
  }[tone];
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`p-2 rounded-lg transition disabled:opacity-50 ${colors}`}
    >
      {children}
    </button>
  );
}

function formatPercent(n: number): string {
  return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : '';
}
