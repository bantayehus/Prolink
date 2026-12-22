import { format } from 'date-fns';
import type { ConsultancyStatus } from '@/lib/api';

/** Order and wording of the request life cycle, shared by the inbox and the detail page. */
export const CONSULTANCY_STATUSES: ConsultancyStatus[] = [
  'SUBMITTED', 'INFO_REQUESTED', 'FEE_NEGOTIATION', 'FEE_AGREED', 'ASSIGNED', 'IN_PROGRESS',
  'REPORT_SUBMITTED', 'COMPLETED', 'REJECTED', 'CANCELLED',
];

export const CONSULTANCY_STATUS_LABEL: Record<ConsultancyStatus, string> = {
  SUBMITTED: 'New — needs review',
  INFO_REQUESTED: 'Waiting for organization',
  FEE_NEGOTIATION: 'Fee negotiation',
  FEE_AGREED: 'Fee agreed — assign consultants',
  ASSIGNED: 'Waiting for consultant',
  IN_PROGRESS: 'In progress',
  REPORT_SUBMITTED: 'Report to review',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

export const CONSULTANCY_STATUS_STYLE: Record<ConsultancyStatus, string> = {
  SUBMITTED: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  INFO_REQUESTED: 'bg-slate-100 text-slate-600 dark:bg-slate-700/40 dark:text-slate-300',
  FEE_NEGOTIATION: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  FEE_AGREED: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  ASSIGNED: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300',
  REPORT_SUBMITTED: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  COMPLETED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  REJECTED: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
  CANCELLED: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
};

/** Statuses where the Ministry has the next move. */
export const NEEDS_MINISTRY: ConsultancyStatus[] = ['SUBMITTED', 'FEE_AGREED', 'REPORT_SUBMITTED'];

export function etb(value: unknown) {
  const n = Number(value ?? 0);
  return `ETB ${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function when(value: string | null | undefined, pattern = 'MMM d, yyyy HH:mm') {
  if (!value) return '—';
  try {
    return format(new Date(value), pattern);
  } catch {
    return value;
  }
}

export const QUESTION_TYPE_LABEL: Record<string, string> = {
  TEXT: 'Short text',
  LONG_TEXT: 'Paragraph',
  NUMBER: 'Number',
  MONEY: 'Amount (ETB)',
  DATE: 'Date',
  YES_NO: 'Yes / No',
  SELECT: 'One choice',
  MULTI_SELECT: 'Several choices',
};
