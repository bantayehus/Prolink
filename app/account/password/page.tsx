'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, KeyRound, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { apiClient, errorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { inputClass, labelClass, primaryButtonClass } from '@/components/Modal';
import { firstAccessibleRoute } from '@/lib/permissions';

export default function ChangePasswordPage() {
  const { user, refreshUser, logout } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const forced = !!user?.mustChangePassword;
  const rules = [
    { ok: form.newPassword.length >= 8, label: 'At least 8 characters' },
    { ok: /[A-Za-z]/.test(form.newPassword) && /\d/.test(form.newPassword), label: 'Contains letters and digits' },
    { ok: !!form.newPassword && form.newPassword === form.confirmPassword, label: 'Both entries match' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (rules.some((r) => !r.ok)) {
      setError('Please meet all password requirements.');
      return;
    }
    setSaving(true);
    try {
      await apiClient.changeOwnPassword(form.currentPassword, form.newPassword, form.confirmPassword);
      const me = await refreshUser();
      toast.success('Password changed successfully');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      if (forced && me) {
        const home = firstAccessibleRoute((required) => required.some((p) => me.permissions.includes(p)));
        if (home) router.replace(home);
      }
    } catch (err: unknown) {
      setError(errorMessage(err, 'Failed to change password'));
    } finally {
      setSaving(false);
    }
  };

  const field = (key: keyof typeof form, label: string, autoComplete: string) => (
    <div>
      <label className={labelClass}>{label}</label>
      <input
        type={show ? 'text' : 'password'}
        value={form[key]}
        autoComplete={autoComplete}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        required
        disabled={saving}
        className={inputClass}
      />
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <Toaster position="top-right" />
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-8 py-7 text-white">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center mb-3">
            <KeyRound />
          </div>
          <h1 className="text-xl font-bold">{forced ? 'Set your new password' : 'Change password'}</h1>
          <p className="text-indigo-100 text-sm mt-1">
            {forced
              ? 'Your account uses a temporary password. Choose a personal password to continue.'
              : 'Changing your password signs you out on other devices.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm">
              {error}
            </div>
          )}
          {field('currentPassword', forced ? 'Temporary password' : 'Current password', 'current-password')}
          {field('newPassword', 'New password', 'new-password')}
          {field('confirmPassword', 'Confirm new password', 'new-password')}

          <ul className="space-y-1 text-xs">
            {rules.map((r) => (
              <li key={r.label} className={r.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                {r.ok ? '✓' : '•'} {r.label}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            {show ? <EyeOff size={14} /> : <Eye size={14} />} {show ? 'Hide' : 'Show'} passwords
          </button>

          <button type="submit" disabled={saving} className={`w-full ${primaryButtonClass}`}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Update password'}
          </button>

          {forced && (
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 text-sm text-slate-500 hover:text-rose-600 transition"
            >
              <LogOut size={14} /> Sign out
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
