'use client';
import { X } from 'lucide-react';

/** Modal in the portal's visual style (gradient header, rounded card). */
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = 'lg',
  tone = 'brand',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'md' | 'lg' | 'xl' | '3xl';
  tone?: 'brand' | 'danger';
}) {
  const width = { md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl', '3xl': 'max-w-3xl' }[size];
  const header =
    tone === 'danger' ? 'from-rose-600 to-rose-500' : 'from-indigo-600 to-purple-600';
  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full ${width} rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]`}
      >
        <div className={`bg-gradient-to-r ${header} px-7 py-5 text-white flex items-start justify-between gap-4 flex-shrink-0`}>
          <div>
            <h2 className="text-lg font-bold">{title}</h2>
            {subtitle && <p className="text-white/80 text-sm mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10 transition" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="p-7 overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-7 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export const inputClass =
  'w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:opacity-60';

/** Compact select for filter bars (inputClass without the full-width rule). */
export const filterSelectClass =
  'px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

export const labelClass = 'block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5';

export const primaryButtonClass =
  'flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-sm font-semibold transition shadow-lg shadow-indigo-500/20 disabled:opacity-60 disabled:cursor-not-allowed';

export const secondaryButtonClass =
  'flex items-center justify-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl text-sm font-medium transition disabled:opacity-60';

export const dangerButtonClass =
  'flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-sm font-semibold transition disabled:opacity-60';

/** Generates a random password that satisfies the backend policy (letters + digits, 12 chars). */
export function generatePassword(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = letters + digits;
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => all[b % all.length]);
  chars[0] = letters[bytes[0] % letters.length];
  chars[1] = digits[bytes[1] % digits.length];
  return chars.join('');
}
