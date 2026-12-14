'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { apiClient, errorMessage, type ModerationTarget } from '@/lib/api';
import {
  Modal,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  dangerButtonClass,
} from '@/components/Modal';

/** What each target means for the marketplace, shown before the admin confirms. */
const EFFECTS: Record<ModerationTarget, { disable: string; enable: string; noun: string }> = {
  categories: {
    noun: 'category',
    disable:
      'The category disappears from the mobile app. Its services can no longer be found or ordered, and providers cannot post new services in it.',
    enable: 'The category and its approved services become visible in the mobile app again.',
  },
  services: {
    noun: 'service',
    disable:
      'The service is hidden from customers and cannot be ordered. The provider sees it as disabled, with your reason, and gets a notification.',
    enable: 'The service becomes visible to customers again (if it is approved and its category is enabled).',
  },
  providers: {
    noun: 'provider',
    disable:
      'All of this provider’s services are hidden, and they cannot accept new requests or post services. They can still sign in, finish jobs already accepted, and use the app as a customer. They get a notification with your reason.',
    enable: 'The provider can receive and accept new requests again, and their approved services are visible.',
  },
  customers: {
    noun: 'customer',
    disable:
      'The account is suspended: the customer is signed out and cannot sign in. The login screen shows your reason. If the account also works as a provider, that is suspended too.',
    enable: 'The customer can sign in and use ProLink again.',
  },
};

/**
 * Confirms enabling or disabling a category, service, provider or customer.
 * A reason is required to disable; it is shown to the affected user and saved in the audit log.
 */
export function StatusToggleModal({
  target,
  id,
  name,
  currentlyEnabled,
  onClose,
  onDone,
}: {
  target: ModerationTarget;
  id: number;
  name: string;
  currentlyEnabled: boolean;
  onClose: () => void;
  onDone: (enabled: boolean, reason: string | null) => void;
}) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const disabling = currentlyEnabled;
  const effects = EFFECTS[target];

  const submit = async () => {
    if (disabling && !reason.trim()) {
      toast.error('Please give a reason for disabling.');
      return;
    }
    setSaving(true);
    try {
      const result = await apiClient.setStatus(target, id, !disabling, disabling ? reason.trim() : undefined);
      toast.success(`${capitalize(effects.noun)} ${result.enabled ? 'enabled' : 'disabled'}`);
      onDone(result.enabled, result.reason);
    } catch (e) {
      toast.error(errorMessage(e, `Could not update the ${effects.noun}`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`${disabling ? 'Disable' : 'Enable'} ${effects.noun}`}
      subtitle={name}
      onClose={onClose}
      size="md"
      tone={disabling ? 'danger' : 'brand'}
      footer={
        <>
          <button className={secondaryButtonClass} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className={disabling ? dangerButtonClass : primaryButtonClass} onClick={submit} disabled={saving}>
            {saving ? 'Saving…' : disabling ? `Disable ${effects.noun}` : `Enable ${effects.noun}`}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 dark:text-slate-300">{disabling ? effects.disable : effects.enable}</p>
      {disabling && (
        <div className="mt-5">
          <label className={labelClass} htmlFor="status-reason">
            Reason <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="status-reason"
            className={inputClass}
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Repeated customer complaints about no-shows"
            autoFocus
          />
          <p className="text-xs text-slate-400 mt-1">{reason.length}/500 · saved in the audit log</p>
        </div>
      )}
    </Modal>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Small "Enabled / Disabled" pill used in tables. */
export function StatusPill({ enabled, label }: { enabled: boolean; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
        enabled
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
          : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-rose-500'}`} />
      {label ?? (enabled ? 'Enabled' : 'Disabled')}
    </span>
  );
}
