'use client';
import { useEffect, useState } from 'react';
import { Percent, Landmark, ShieldAlert, Pencil, Plus, Trash2, Layers, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, errorMessage, MarketplaceSettings, PaymentAccount } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { Can } from '@/components/Can';
import { CategoryCommissionCard } from '@/components/CategoryCommissionCard';
import {
  Modal,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/Modal';

const MAX_ACCOUNTS = 6;

/** Current commission rules, with an editor for admins who may change them. */
export function CommissionSettingsCard() {
  const [settings, setSettings] = useState<MarketplaceSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  // Bumped whenever the default rate or mode changes, so the category table reloads its rates
  const [categoryReloadKey, setCategoryReloadKey] = useState(0);

  useEffect(() => {
    apiClient
      .getMarketplaceSettings()
      .then(setSettings)
      .catch((e: unknown) => setError(errorMessage(e, 'Could not load the commission settings')));
  }, []);

  if (error) {
    return (
      <div className="mt-6 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
        {error}
      </div>
    );
  }
  if (!settings) {
    return <div className="mt-6 h-[132px] rounded-2xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />;
  }

  const rate = Number(settings.commissionPercent);
  const perCategory = settings.commissionMode === 'PER_CATEGORY';
  return (
    <>
    <div className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex flex-wrap items-stretch">
        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 text-white px-6 py-5 flex flex-col justify-center min-w-[180px]">
          <p className="text-xs uppercase tracking-wider text-white/70 font-semibold">
            {perCategory ? 'Default rate' : 'Commission rate'}
          </p>
          <p className="text-4xl font-extrabold mt-1">
            {formatPercent(rate)}
            <span className="text-2xl">%</span>
          </p>
          <p className="text-xs text-white/70 mt-1 max-w-[180px]">
            {perCategory ? 'for categories without their own rate' : 'of each accepted job, in every category'}
          </p>
        </div>

        <div className="flex-1 grid sm:grid-cols-3 gap-4 p-5 min-w-[280px]">
          <Rule icon={<Layers size={16} />} label="Pay after">
            {settings.unpaidOrderLimit} unpaid job{settings.unpaidOrderLimit === 1 ? '' : 's'}
          </Rule>
          <Rule icon={<ShieldAlert size={16} />} label="Rejections in a row">
            Warn at {settings.rejectionWarningAfter}, block at {settings.rejectionBlockAfter}
          </Rule>
          <Rule icon={<Landmark size={16} />} label="Pay-in accounts">
            {settings.accounts.length === 0
              ? 'None yet'
              : settings.accounts.map((a) => a.bank).join(', ')}
          </Rule>
        </div>

        <div className="flex items-center px-5 py-4">
          <Can permission={PERMISSIONS.COMMISSION_SETTINGS_MANAGE}>
            <button onClick={() => setEditing(true)} className={secondaryButtonClass}>
              <Pencil size={15} /> Edit rules
            </button>
          </Can>
        </div>
      </div>
      {settings.updatedAt && (
        <p className="px-6 py-2 text-xs text-slate-400 border-t border-slate-100 dark:border-slate-800">
          Last changed {new Date(settings.updatedAt).toLocaleString()}
          {settings.updatedBy ? ` by ${settings.updatedBy}` : ''}
        </p>
      )}

      {editing && (
        <SettingsEditor
          initial={settings}
          onClose={() => setEditing(false)}
          onSaved={(s) => {
            setSettings(s);
            setEditing(false);
            setCategoryReloadKey((k) => k + 1);
          }}
        />
      )}
    </div>

    <CategoryCommissionCard
      mode={settings.commissionMode ?? 'ALL_CATEGORIES'}
      defaultPercent={rate}
      reloadKey={categoryReloadKey}
      onModeChanged={(s) => {
        setSettings(s);
        setCategoryReloadKey((k) => k + 1);
      }}
    />
    </>
  );
}

function SettingsEditor({
  initial,
  onClose,
  onSaved,
}: {
  initial: MarketplaceSettings;
  onClose: () => void;
  onSaved: (s: MarketplaceSettings) => void;
}) {
  const [percent, setPercent] = useState(formatPercent(Number(initial.commissionPercent)));
  const [limit, setLimit] = useState(String(initial.unpaidOrderLimit));
  const [warnAfter, setWarnAfter] = useState(String(initial.rejectionWarningAfter));
  const [blockAfter, setBlockAfter] = useState(String(initial.rejectionBlockAfter));
  const [accounts, setAccounts] = useState<PaymentAccount[]>(
    initial.accounts.length ? initial.accounts.map((a) => ({ ...a })) : [{ bank: '', accountName: '', accountNumber: '' }]
  );
  const [saving, setSaving] = useState(false);
  const max = Number(initial.maxCommissionPercent ?? 30);

  const percentNum = Number(percent);
  const percentValid = percent.trim() !== '' && !Number.isNaN(percentNum) && percentNum >= 0 && percentNum <= max;
  const rateChanged = percentValid && percentNum !== Number(initial.commissionPercent);

  const setAccount = (i: number, field: keyof PaymentAccount, value: string) =>
    setAccounts((list) => list.map((a, idx) => (idx === i ? { ...a, [field]: value } : a)));

  const save = async () => {
    if (!percentValid) {
      toast.error(`Commission rate must be between 0 and ${max}%.`);
      return;
    }
    if (Number(blockAfter) <= Number(warnAfter)) {
      toast.error('"Block at" must be more rejections than "Warn at".');
      return;
    }
    const cleaned = accounts
      .map((a) => ({ bank: a.bank.trim(), accountName: a.accountName.trim(), accountNumber: a.accountNumber.trim() }))
      .filter((a) => a.bank || a.accountName || a.accountNumber);
    if (cleaned.length === 0) {
      toast.error('Add at least one account providers can pay into.');
      return;
    }
    if (cleaned.some((a) => !a.bank || !a.accountName || !a.accountNumber)) {
      toast.error('Fill in bank, account name and number for every account.');
      return;
    }
    setSaving(true);
    try {
      const saved = await apiClient.updateMarketplaceSettings({
        commissionPercent: percentNum,
        unpaidOrderLimit: Number(limit),
        rejectionWarningAfter: Number(warnAfter),
        rejectionBlockAfter: Number(blockAfter),
        accounts: cleaned,
      });
      toast.success('Commission rules saved');
      onSaved(saved);
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not save the settings'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Commission rules"
      subtitle={
        initial.commissionMode === 'PER_CATEGORY'
          ? 'The rate here is the default for categories without their own rate'
          : 'Applies to every provider and every category'
      }
      onClose={onClose}
      size="xl"
      footer={
        <>
          <button onClick={onClose} className={secondaryButtonClass} disabled={saving}>
            Cancel
          </button>
          <button onClick={save} className={primaryButtonClass} disabled={saving}>
            {saving ? 'Saving…' : 'Save rules'}
          </button>
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>
              {initial.commissionMode === 'PER_CATEGORY' ? 'Default commission rate' : 'Commission rate'}
            </label>
            <div className="relative">
              <input
                className={`${inputClass} pr-10`}
                inputMode="decimal"
                value={percent}
                onChange={(e) => setPercent(e.target.value.replace(/[^0-9.]/g, ''))}
                placeholder="5"
              />
              <Percent size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
            <div className="flex gap-1.5 mt-2">
              {[3, 5, 7, 10].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPercent(String(p))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                    percentNum === p
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelClass}>Must pay after (unpaid jobs)</label>
            <input
              className={inputClass}
              type="number"
              min={1}
              max={20}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
            <p className="text-xs text-slate-400 mt-2">Provider mode locks until the commission is paid.</p>
          </div>
        </div>

        {rateChanged && (
          <div className="flex gap-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 p-3.5 text-sm text-indigo-800 dark:text-indigo-200">
            <Info size={16} className="flex-shrink-0 mt-0.5" />
            <span>
              {formatPercent(percentNum)}% applies to jobs accepted from now on. Jobs already accepted keep the
              {' '}{formatPercent(Number(initial.commissionPercent))}% they were accepted at.
              {' '}Example: a 1,000 ETB job pays {(10 * percentNum).toLocaleString(undefined, { maximumFractionDigits: 2 })} ETB.
            </span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Warn at (rejections in a row)</label>
            <input className={inputClass} type="number" min={1} max={20} value={warnAfter} onChange={(e) => setWarnAfter(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Block at (rejections in a row)</label>
            <input className={inputClass} type="number" min={2} max={50} value={blockAfter} onChange={(e) => setBlockAfter(e.target.value)} />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className={`${labelClass} mb-0`}>Accounts providers pay into</label>
            {accounts.length < MAX_ACCOUNTS && (
              <button
                type="button"
                onClick={() => setAccounts((l) => [...l, { bank: '', accountName: '', accountNumber: '' }])}
                className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:underline"
              >
                <Plus size={15} /> Add account
              </button>
            )}
          </div>
          <div className="space-y-3">
            {accounts.map((a, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-center p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
              >
                <input className={inputClass} placeholder="Bank / wallet" value={a.bank} onChange={(e) => setAccount(i, 'bank', e.target.value)} />
                <input className={inputClass} placeholder="Account name" value={a.accountName} onChange={(e) => setAccount(i, 'accountName', e.target.value)} />
                <input className={inputClass} placeholder="Account number" value={a.accountNumber} onChange={(e) => setAccount(i, 'accountNumber', e.target.value)} />
                <button
                  type="button"
                  onClick={() => setAccounts((l) => l.filter((_, idx) => idx !== i))}
                  disabled={accounts.length === 1}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-30 disabled:hover:bg-transparent"
                  aria-label="Remove account"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Rule({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 min-w-0">
      <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300 flex items-center justify-center flex-shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">{children}</p>
      </div>
    </div>
  );
}

function formatPercent(n: number): string {
  return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : '';
}
