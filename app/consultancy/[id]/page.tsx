'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, Building2, FileText, Handshake, Users, FileCheck2, MessageSquare, Ban, CircleHelp, CircleX,
  Wallet, Crown, CheckCircle2, Clock, EyeOff, Send,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { apiClient, Consultant, ConsultancyDetail, ConsultancyDocument, errorMessage } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { Can } from '@/components/Can';
import {
  Modal, inputClass, labelClass, primaryButtonClass, secondaryButtonClass, dangerButtonClass,
} from '@/components/Modal';
import { CONSULTANCY_STATUS_LABEL, CONSULTANCY_STATUS_STYLE, etb, when } from '@/lib/consultancy';

type Dialog =
  | null
  | 'requestInfo'
  | 'reject'
  | 'offer'
  | 'acceptCounter'
  | 'payment'
  | 'assign'
  | 'approveReport'
  | 'returnReport'
  | 'cancel';

const PARTY_STYLE: Record<string, string> = {
  ORGANIZATION: 'bg-sky-500',
  MINISTRY: 'bg-indigo-500',
  CONSULTANT: 'bg-violet-500',
  SYSTEM: 'bg-slate-400',
};

export default function ConsultancyRequestPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [r, setR] = useState<ConsultancyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    return apiClient
      .getConsultancyRequest(id)
      .then(setR)
      .catch((e: unknown) => toast.error(errorMessage(e, 'Failed to load the request')))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  /** Runs an action; on success shows the new state and closes the dialog. */
  const run = async (action: () => Promise<ConsultancyDetail>, success: string) => {
    setBusy(true);
    try {
      setR(await action());
      toast.success(success);
      setDialog(null);
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'The action failed'));
    } finally {
      setBusy(false);
    }
  };

  const openDocument = async (d: ConsultancyDocument) => {
    const file = await apiClient.getConsultancyDocument(id, d.id);
    if (!file) {
      toast.error('Could not open the document');
      return;
    }
    window.open(file.url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(file.url), 60_000);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
        <p className="text-slate-500 dark:text-slate-400">Loading request...</p>
      </div>
    );
  }
  if (!r) {
    return (
      <div className="p-8">
        <Toaster position="top-right" />
        <Link href="/consultancy" className={secondaryButtonClass}><ArrowLeft size={15} /> Back to requests</Link>
        <p className="mt-6 text-slate-500">This request could not be loaded.</p>
      </div>
    );
  }

  const a = r.actions;
  const pendingOffer = r.offers.find((o) => o.status === 'PENDING');
  const report = [...r.documents].reverse().find((d) => d.kind === 'REPORT');

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <Link href="/consultancy" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600 mb-3">
          <ArrowLeft size={14} /> All requests
        </Link>
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{r.organizationName}</h1>
              <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${CONSULTANCY_STATUS_STYLE[r.status]}`}>
                {CONSULTANCY_STATUS_LABEL[r.status]}
              </span>
            </div>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              <span className="font-mono">{r.referenceCode}</span> · {r.requestTypeName} · submitted {when(r.submittedAt)}
              {r.category && <> · {r.category.name}</>}
            </p>
            {r.statusNote && (
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-2 max-w-2xl">
                {r.statusNote}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Can permission={PERMISSIONS.CONSULTANCY_MANAGE}>
              {a.requestInfo && (
                <button onClick={() => setDialog('requestInfo')} className={secondaryButtonClass}>
                  <CircleHelp size={15} /> Ask for information
                </button>
              )}
              {a.reject && (
                <button onClick={() => setDialog('reject')} className={secondaryButtonClass}>
                  <CircleX size={15} /> Reject
                </button>
              )}
              {a.cancel && !a.reject && (
                <button onClick={() => setDialog('cancel')} className={secondaryButtonClass}>
                  <Ban size={15} /> Cancel request
                </button>
              )}
            </Can>
          </div>
        </div>
      </div>

      <div className="p-6 lg:p-8 grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left: request content */}
        <div className="xl:col-span-2 space-y-6">
          <NextStep r={r} onAction={setDialog} />

          <Card icon={<Building2 size={18} />} title="Organization">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              <Field label="Legal name" value={r.organization.legalName} />
              <Field label="Sector" value={r.organization.sector} />
              <Field label="TIN" value={r.organization.tinNumber} mono />
              <Field label="Business licence" value={r.organization.licenseNumber} mono />
              <Field label="Location" value={[r.organization.city, r.organization.region].filter(Boolean).join(', ')} />
              <Field label="Address" value={r.organization.address} />
              <Field label="Contact person" value={r.organization.contactPerson} />
              <Field label="Contact phone" value={r.organization.contactPhone} mono />
              <Field label="Contact email" value={r.organization.contactEmail} />
              <Field label="App account" value={`${r.requestedBy.fullName} · ${r.requestedBy.phone}`} />
            </div>
          </Card>

          <Card icon={<FileText size={18} />} title="Request details">
            {r.description && <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line mb-4">{r.description}</p>}
            <dl className="divide-y divide-slate-100 dark:divide-slate-800">
              {r.answers.map((ans, i) => (
                <div key={i} className="py-3 grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <dt className="sm:col-span-2 text-sm text-slate-500 dark:text-slate-400">{ans.question}</dt>
                  <dd className="sm:col-span-3 text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-pre-line">
                    {formatAnswer(ans.type, ans.value)}
                  </dd>
                </div>
              ))}
            </dl>
            {r.documents.length > 0 && (
              <div className="mt-4">
                <p className={labelClass}>Documents</p>
                <div className="flex flex-wrap gap-2">
                  {r.documents.map((d) => (
                    <button key={d.id} onClick={() => openDocument(d)} className={secondaryButtonClass}>
                      <FileText size={14} />
                      {d.kind === 'REPORT' ? 'Report: ' : ''}{d.fileName}
                      <span className="text-xs text-slate-400">{Math.max(1, Math.round(d.sizeBytes / 1024))} KB</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {(r.reportSummary || r.status === 'REPORT_SUBMITTED') && (
            <Card icon={<FileCheck2 size={18} />} title="Consultant's report">
              <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line">{r.reportSummary}</p>
              <p className="text-xs text-slate-400 mt-2">Submitted {when(r.reportSubmittedAt)}</p>
              {r.reportReviewNote && (
                <p className="mt-3 text-sm bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-2">
                  <span className="font-medium">Ministry note:</span> {r.reportReviewNote}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {report && (
                  <button onClick={() => openDocument(report)} className={secondaryButtonClass}>
                    <FileText size={14} /> Open report file
                  </button>
                )}
                {a.reviewReport && (
                  <Can permission={PERMISSIONS.CONSULTANCY_REPORT_REVIEW}>
                    <button onClick={() => setDialog('returnReport')} className={secondaryButtonClass}>Return for changes</button>
                    <button onClick={() => setDialog('approveReport')} className={primaryButtonClass}>
                      <CheckCircle2 size={15} /> Approve & send to organization
                    </button>
                  </Can>
                )}
              </div>
            </Card>
          )}

          <Timeline r={r} />
        </div>

        {/* Right: fee and team */}
        <div className="space-y-6">
          <Card icon={<Handshake size={18} />} title="Fee">
            {r.agreedFee != null ? (
              <div>
                <p className="text-xs text-slate-500">Agreed fee</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{etb(r.agreedFee)}</p>
                <p className={`text-sm mt-1 ${r.feePaid ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {r.feePaid ? `Paid · ref ${r.paymentReference} · ${when(r.paidAt)}` : 'Payment not recorded yet'}
                </p>
              </div>
            ) : pendingOffer ? (
              <div>
                <p className="text-xs text-slate-500">
                  {pendingOffer.offeredBy === 'ORGANIZATION' ? 'The organization proposes' : 'Your offer, awaiting their reply'}
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{etb(pendingOffer.amount)}</p>
                {pendingOffer.note && <p className="text-sm text-slate-500 mt-1">“{pendingOffer.note}”</p>}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No fee offered yet.</p>
            )}

            <Can permission={PERMISSIONS.CONSULTANCY_MANAGE}>
              <div className="mt-4 flex flex-wrap gap-2">
                {a.acceptCounterOffer && (
                  <button onClick={() => setDialog('acceptCounter')} className={primaryButtonClass}>Accept their amount</button>
                )}
                {a.offerFee && (
                  <button onClick={() => setDialog('offer')} className={a.acceptCounterOffer ? secondaryButtonClass : primaryButtonClass}>
                    {r.offers.length ? 'Make a new offer' : 'Offer a fee'}
                  </button>
                )}
                {a.recordPayment && (
                  <button onClick={() => setDialog('payment')} className={secondaryButtonClass}>
                    <Wallet size={15} /> {r.feePaid ? 'Change payment' : 'Record payment'}
                  </button>
                )}
              </div>
            </Can>

            {r.offers.length > 0 && (
              <div className="mt-5">
                <p className={labelClass}>Negotiation history</p>
                <ol className="space-y-2">
                  {r.offers.map((o) => (
                    <li key={o.id} className="text-sm flex items-start justify-between gap-3 border-l-2 pl-3 border-slate-200 dark:border-slate-700">
                      <div>
                        <p className="font-medium text-slate-800 dark:text-slate-100">
                          {etb(o.amount)} <span className="text-xs font-normal text-slate-400">by {o.offeredBy === 'MINISTRY' ? 'Ministry' : 'organization'}</span>
                        </p>
                        {o.note && <p className="text-xs text-slate-500">{o.note}</p>}
                        {o.responseNote && <p className="text-xs text-slate-500">Reply: {o.responseNote}</p>}
                        <p className="text-xs text-slate-400">{when(o.createdAt)}</p>
                      </div>
                      <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">{o.status.toLowerCase()}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Card>

          <Card icon={<Users size={18} />} title="Consultants">
            {r.dueDate && <p className="text-sm text-slate-500 mb-3">Due {when(r.dueDate, 'MMM d, yyyy')}</p>}
            {r.visitAt && <p className="text-sm text-slate-500 mb-3">Visit {when(r.visitAt)}</p>}
            {r.assignments.length === 0 ? (
              <p className="text-sm text-slate-500">
                {a.assign ? 'No consultants assigned yet.' : 'Consultants are assigned once the fee is agreed.'}
              </p>
            ) : (
              <ul className="space-y-3">
                {r.assignments.map((x) => (
                  <li key={x.id} className={`text-sm ${x.status === 'REMOVED' || x.status === 'DECLINED' ? 'opacity-60' : ''}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        {x.lead && <Crown size={13} className="text-amber-500" />}
                        {x.consultantName}
                      </p>
                      <AssignmentBadge status={x.status} />
                    </div>
                    <p className="text-xs text-slate-400">
                      {x.profession ?? 'Consultant'} · {x.consultantPhone}
                      {x.noConflictDeclared && ' · no conflict declared'}
                    </p>
                    {x.responseNote && <p className="text-xs text-slate-500 mt-0.5">“{x.responseNote}”</p>}
                  </li>
                ))}
              </ul>
            )}
            {a.assign && (
              <Can permission={PERMISSIONS.CONSULTANCY_ASSIGN}>
                <button onClick={() => setDialog('assign')} className={`${primaryButtonClass} mt-4`}>
                  <Users size={15} /> {r.assignments.some((x) => x.status === 'PENDING' || x.status === 'ACCEPTED') ? 'Change team' : 'Assign consultants'}
                </button>
              </Can>
            )}
          </Card>

          <Can permission={PERMISSIONS.CONSULTANCY_MANAGE}>
            <NoteBox
              onSend={(message, visible) =>
                run(() => apiClient.addConsultancyNote(id, message, visible), visible ? 'Message sent to the organization' : 'Internal note saved')
              }
              busy={busy}
            />
          </Can>
        </div>
      </div>

      {/* Dialogs */}
      {dialog === 'requestInfo' && (
        <TextDialog
          title="Ask the organization for information"
          subtitle="The request goes back to them; they update their answers and send it again."
          label="What do you need?"
          placeholder="e.g. Please list your branches and attach your trade licence."
          confirm="Send request"
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(text) => run(() => apiClient.requestConsultancyInfo(id, text), 'The organization was asked for more information')}
        />
      )}
      {dialog === 'reject' && (
        <TextDialog
          danger
          title="Reject this request"
          subtitle="The organization sees the reason. This cannot be undone."
          label="Reason"
          confirm="Reject request"
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(text) => run(() => apiClient.rejectConsultancyRequest(id, text), 'Request rejected')}
        />
      )}
      {dialog === 'cancel' && (
        <TextDialog
          danger
          title="Cancel this request"
          subtitle="Assigned consultants are released and the organization is notified."
          label="Reason"
          confirm="Cancel request"
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(text) => run(() => apiClient.cancelConsultancyRequest(id, text), 'Request cancelled')}
        />
      )}
      {dialog === 'returnReport' && (
        <TextDialog
          title="Return the report for changes"
          subtitle="Only the lead consultant sees this; the organization keeps waiting."
          label="What needs to change?"
          confirm="Return to consultant"
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(text) => run(() => apiClient.reviewConsultancyReport(id, false, text), 'Report returned to the consultant')}
        />
      )}
      {dialog === 'approveReport' && (
        <TextDialog
          optional
          title="Approve the report"
          subtitle="The organization can then read the summary and download the report. The request is completed."
          label="Note to the organization (optional)"
          confirm="Approve & complete"
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(text) => run(() => apiClient.reviewConsultancyReport(id, true, text), 'Report approved; the organization was notified')}
        />
      )}
      {dialog === 'acceptCounter' && pendingOffer && (
        <TextDialog
          optional
          title={`Accept ${etb(pendingOffer.amount)}`}
          subtitle="This becomes the agreed fee and you can then assign consultants."
          label="Note (optional)"
          confirm="Accept amount"
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={(text) => run(() => apiClient.acceptConsultancyCounterOffer(id, text), 'Fee agreed')}
        />
      )}
      {dialog === 'offer' && <OfferDialog busy={busy} onClose={() => setDialog(null)} suggested={pendingOffer?.amount}
        onConfirm={(amount, note) => run(() => apiClient.offerConsultancyFee(id, amount, note), 'Fee offer sent to the organization')} />}
      {dialog === 'payment' && <PaymentDialog r={r} busy={busy} onClose={() => setDialog(null)}
        onConfirm={(paid, ref) => run(() => apiClient.recordConsultancyPayment(id, paid, ref), paid ? 'Payment recorded' : 'Payment record removed')} />}
      {dialog === 'assign' && <AssignDialog r={r} busy={busy} onClose={() => setDialog(null)}
        onConfirm={(body) => run(() => apiClient.assignConsultants(id, body), 'Consultants assigned and notified')} />}
    </div>
  );
}

// ─── Pieces ──────────────────────────────────────────────────────────────

function NextStep({ r, onAction }: { r: ConsultancyDetail; onAction: (d: Dialog) => void }) {
  const pending = r.offers.find((o) => o.status === 'PENDING');
  const steps: Partial<Record<ConsultancyDetail['status'], { text: string; action?: { label: string; dialog: Dialog; permission: keyof typeof PERMISSIONS } }>> = {
    SUBMITTED: { text: 'Review the request. If it is complete, offer the fee; otherwise ask the organization for information.', action: { label: 'Offer a fee', dialog: 'offer', permission: 'CONSULTANCY_MANAGE' } },
    INFO_REQUESTED: { text: 'Waiting for the organization to update the request.' },
    FEE_NEGOTIATION: pending?.offeredBy === 'ORGANIZATION'
      ? { text: `The organization proposes ${etb(pending.amount)}. Accept it or make a new offer.`, action: { label: 'Accept their amount', dialog: 'acceptCounter', permission: 'CONSULTANCY_MANAGE' } }
      : pending
        ? { text: `Waiting for the organization to answer your offer of ${etb(pending.amount)}.` }
        : { text: 'The organization declined your last offer. Make a new offer, or reject the request.', action: { label: 'Make a new offer', dialog: 'offer', permission: 'CONSULTANCY_MANAGE' } },
    FEE_AGREED: { text: 'The fee is agreed. Choose the consultants and the lead consultant.', action: { label: 'Assign consultants', dialog: 'assign', permission: 'CONSULTANCY_ASSIGN' } },
    ASSIGNED: { text: 'Waiting for the lead consultant to accept the assignment.' },
    IN_PROGRESS: { text: 'The consultants are working. The lead consultant submits the report when done.' },
    REPORT_SUBMITTED: { text: 'Review the consultant’s report. Approve it to send it to the organization, or return it for changes.', action: { label: 'Approve report', dialog: 'approveReport', permission: 'CONSULTANCY_REPORT_REVIEW' } },
  };
  const step = steps[r.status];
  if (!step) return null;
  return (
    <div className="rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <Clock size={18} className="text-indigo-600 mt-0.5 flex-shrink-0" />
        <p className="text-sm text-indigo-900 dark:text-indigo-100"><span className="font-semibold">Next step: </span>{step.text}</p>
      </div>
      {step.action && (
        <Can permission={PERMISSIONS[step.action.permission]}>
          <button onClick={() => onAction(step.action!.dialog)} className={primaryButtonClass}>{step.action.label}</button>
        </Can>
      )}
    </div>
  );
}

function Timeline({ r }: { r: ConsultancyDetail }) {
  return (
    <Card icon={<MessageSquare size={18} />} title="Timeline">
      <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-1.5 space-y-5">
        {[...r.timeline].reverse().map((e) => (
          <li key={e.id} className="pl-5 relative">
            <span className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ${PARTY_STYLE[e.actorParty] ?? 'bg-slate-400'}`} />
            <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-line">{e.message}</p>
            <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
              {e.actorName ? `${e.actorName} · ` : ''}
              {e.actorParty.toLowerCase()} · {when(e.createdAt)}
              {!e.visibleToOrganization && (
                <span className="inline-flex items-center gap-1 text-amber-600"><EyeOff size={11} /> internal</span>
              )}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function NoteBox({ onSend, busy }: { onSend: (message: string, visible: boolean) => Promise<void>; busy: boolean }) {
  const [text, setText] = useState('');
  const [visible, setVisible] = useState(false);
  return (
    <Card icon={<Send size={18} />} title="Note or message">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000}
        placeholder={visible ? 'Message to the organization...' : 'Internal note for the Ministry team...'} className={inputClass} />
      <label className="mt-2 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        Send to the organization (otherwise only staff see it)
      </label>
      <button disabled={busy || !text.trim()} className={`${secondaryButtonClass} mt-3`}
        onClick={() => onSend(text.trim(), visible).then(() => setText(''))}>
        {visible ? 'Send message' : 'Save note'}
      </button>
    </Card>
  );
}

function TextDialog({
  title, subtitle, label, placeholder, confirm, busy, danger, optional, onClose, onConfirm,
}: {
  title: string; subtitle?: string; label: string; placeholder?: string; confirm: string; busy: boolean;
  danger?: boolean; optional?: boolean; onClose: () => void; onConfirm: (text: string) => void;
}) {
  const [text, setText] = useState('');
  const disabled = busy || (!optional && !text.trim());
  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose} tone={danger ? 'danger' : 'brand'}
      footer={
        <>
          <button onClick={onClose} className={secondaryButtonClass}>Close</button>
          <button disabled={disabled} onClick={() => onConfirm(text.trim())} className={danger ? dangerButtonClass : primaryButtonClass}>
            {busy ? 'Saving...' : confirm}
          </button>
        </>
      }>
      <label className={labelClass}>{label}</label>
      <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={1000}
        placeholder={placeholder} className={inputClass} />
    </Modal>
  );
}

function OfferDialog({ busy, suggested, onClose, onConfirm }: {
  busy: boolean; suggested?: number; onClose: () => void; onConfirm: (amount: string, note: string) => void;
}) {
  const [amount, setAmount] = useState(suggested != null ? String(suggested) : '');
  const [note, setNote] = useState('');
  const valid = /^\d+(\.\d{1,2})?$/.test(amount.trim());
  return (
    <Modal title="Offer a fee" subtitle="The organization can accept it, propose another amount, or decline." onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={secondaryButtonClass}>Close</button>
          <button disabled={busy || !valid} onClick={() => onConfirm(amount.trim(), note.trim())} className={primaryButtonClass}>
            {busy ? 'Sending...' : 'Send offer'}
          </button>
        </>
      }>
      <label className={labelClass}>Amount (ETB)</label>
      <input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
        placeholder="e.g. 45000" className={inputClass} />
      <p className="text-xs text-slate-400 mt-1">Use 0 for a free (government-funded) audit.</p>
      <label className={`${labelClass} mt-4`}>What the fee covers (optional)</label>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000}
        placeholder="e.g. Three sites, five working days, final report" className={inputClass} />
    </Modal>
  );
}

function PaymentDialog({ r, busy, onClose, onConfirm }: {
  r: ConsultancyDetail; busy: boolean; onClose: () => void; onConfirm: (paid: boolean, reference: string) => void;
}) {
  const [reference, setReference] = useState(r.paymentReference ?? '');
  return (
    <Modal title={`Payment of ${etb(r.agreedFee)}`} subtitle="Record the payment once you see it on the Ministry's account." onClose={onClose}
      footer={
        <>
          {r.feePaid && (
            <button disabled={busy} onClick={() => onConfirm(false, '')} className={dangerButtonClass}>Remove payment</button>
          )}
          <button onClick={onClose} className={secondaryButtonClass}>Close</button>
          <button disabled={busy || !reference.trim()} onClick={() => onConfirm(true, reference.trim())} className={primaryButtonClass}>
            {busy ? 'Saving...' : 'Mark as paid'}
          </button>
        </>
      }>
      <label className={labelClass}>Payment reference / receipt number</label>
      <input autoFocus value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100}
        placeholder="e.g. FT2612345678" className={inputClass} />
    </Modal>
  );
}

function AssignDialog({ r, busy, onClose, onConfirm }: {
  r: ConsultancyDetail; busy: boolean; onClose: () => void;
  onConfirm: (body: { consultantIds: number[]; leadConsultantId: number; dueDate?: string; note?: string }) => void;
}) {
  const current = r.assignments.filter((x) => x.status === 'PENDING' || x.status === 'ACCEPTED');
  const [consultants, setConsultants] = useState<Consultant[] | null>(null);
  const [selected, setSelected] = useState<number[]>(current.map((x) => x.consultantId));
  const [lead, setLead] = useState<number | null>(current.find((x) => x.lead)?.consultantId ?? null);
  const [dueDate, setDueDate] = useState(r.dueDate ?? '');
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const declined = useMemo(() => new Set(r.assignments.filter((x) => x.status === 'DECLINED').map((x) => x.consultantId)), [r]);

  useEffect(() => {
    apiClient.getConsultants().then(setConsultants).catch((e: unknown) => {
      toast.error(errorMessage(e, 'Failed to load consultants'));
      setConsultants([]);
    });
  }, []);

  const toggle = (id: number) => {
    setSelected((s) => {
      const next = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
      if (!next.includes(lead ?? -1)) setLead(next[0] ?? null);
      else if (lead == null) setLead(id);
      return next;
    });
  };
  const visible = (consultants ?? []).filter((c) =>
    [c.fullName, c.profession, c.phone, ...c.services.map((s) => s.title)].some((v) => String(v ?? '').toLowerCase().includes(search.trim().toLowerCase()))
  );
  const effectiveLead = lead ?? selected[0] ?? null;

  return (
    <Modal title="Assign consultants" subtitle="Each consultant is notified in the app and must accept, declaring no conflict of interest." size="3xl" onClose={onClose}
      footer={
        <>
          <span className="text-sm text-slate-500 mr-auto">{selected.length} selected</span>
          <button onClick={onClose} className={secondaryButtonClass}>Close</button>
          <button disabled={busy || selected.length === 0 || effectiveLead == null}
            onClick={() => onConfirm({ consultantIds: selected, leadConsultantId: effectiveLead!, dueDate: dueDate || undefined, note: note.trim() || undefined })}
            className={primaryButtonClass}>
            {busy ? 'Assigning...' : 'Assign'}
          </button>
        </>
      }>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search consultants..." className={inputClass} />
      <div className="mt-3 max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
        {consultants == null ? (
          <p className="p-4 text-sm text-slate-500">Loading consultants...</p>
        ) : visible.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">
            No consultants found. Consultants are verified providers with an approved service in a consultancy category.
          </p>
        ) : (
          visible.map((c) => {
            const on = selected.includes(c.id);
            return (
              <div key={c.id} className={`flex items-center gap-3 px-4 py-3 ${on ? 'bg-indigo-50/60 dark:bg-indigo-500/10' : ''}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(c.id)} aria-label={`Select ${c.fullName}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {c.fullName}
                    {declined.has(c.id) && <span className="ml-2 text-xs text-rose-500">declined this request</span>}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {c.services.map((s) => s.title).join(', ')} · {c.phone}
                  </p>
                </div>
                <span className="text-xs text-slate-500 whitespace-nowrap">{c.openAssignments} open</span>
                <label className={`text-xs flex items-center gap-1 whitespace-nowrap ${on ? '' : 'invisible'}`}>
                  <input type="radio" name="lead" checked={effectiveLead === c.id} onChange={() => setLead(c.id)} /> Lead
                </label>
              </div>
            );
          })
        )}
      </div>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Due date (optional)</label>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Instructions (optional)</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="e.g. Start with the head office" className={inputClass} />
        </div>
      </div>
    </Modal>
  );
}

function AssignmentBadge({ status }: { status: string }) {
  const style: Record<string, string> = {
    PENDING: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
    ACCEPTED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
    DECLINED: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
    REMOVED: 'bg-slate-100 text-slate-500 dark:bg-slate-700/40 dark:text-slate-400',
  };
  const label: Record<string, string> = { PENDING: 'Not answered', ACCEPTED: 'Accepted', DECLINED: 'Declined', REMOVED: 'Removed' };
  return <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${style[status]}`}>{label[status] ?? status}</span>;
}

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white mb-4">
        <span className="text-indigo-600 dark:text-indigo-400">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({ label, value, mono }: { label: string; value: string | null | undefined; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`text-sm text-slate-800 dark:text-slate-100 ${mono ? 'font-mono' : ''}`}>{value || '—'}</p>
    </div>
  );
}

function formatAnswer(type: string, value: string) {
  if (type === 'MONEY') return etb(value);
  if (type === 'NUMBER') return Number(value).toLocaleString('en-US');
  if (type === 'YES_NO') return value === 'YES' ? 'Yes' : 'No';
  if (type === 'DATE') return when(value, 'MMM d, yyyy');
  if (type === 'MULTI_SELECT') return value.split('\n').join(' · ');
  return value;
}
