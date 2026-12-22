'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Pencil, Trash2, ListChecks, Layers, Tags, Languages, X } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import {
  apiClient, ConsultancyQuestion, ConsultancyQuestionInput, ConsultancyQuestionType, ConsultancyRequestType,
  ConsultancySetup, errorMessage,
} from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { useAuth } from '@/context/AuthContext';
import {
  Modal, inputClass, filterSelectClass, labelClass, primaryButtonClass, secondaryButtonClass, dangerButtonClass,
} from '@/components/Modal';
import { QUESTION_TYPE_LABEL } from '@/lib/consultancy';

export default function ConsultancySetupPage() {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission(PERMISSIONS.CONSULTANCY_SETUP);
  const canFlow = hasPermission(PERMISSIONS.CATEGORY_UPDATE);
  const [setup, setSetup] = useState<ConsultancySetup | null>(null);
  const [editingType, setEditingType] = useState<ConsultancyRequestType | 'new' | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<{ question: ConsultancyQuestion | null; typeId: number | null } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'type' | 'question'; id: number; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiClient.getConsultancySetup().then(setSetup).catch((e: unknown) => toast.error(errorMessage(e, 'Failed to load the setup')));
  }, []);
  useEffect(load, [load]);

  const setFlow = async (id: number, flow: 'BOOKING' | 'CONSULTANCY') => {
    try {
      await apiClient.setCategoryRequestFlow(id, flow);
      toast.success(flow === 'CONSULTANCY' ? 'Organizations now send consultancy requests in this category' : 'Customers book services in this category again');
      load();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not change the category'));
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      const res = confirmDelete.kind === 'type'
        ? await apiClient.deleteConsultancyType(confirmDelete.id)
        : await apiClient.deleteConsultancyQuestion(confirmDelete.id);
      toast.success(res.message);
      setConfirmDelete(null);
      load();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Delete failed'));
    } finally {
      setBusy(false);
    }
  };

  if (!setup) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <Toaster position="top-right" />
        <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const general = setup.questions.filter((q) => q.requestTypeId == null);

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <Link href="/consultancy" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600 mb-3">
          <ArrowLeft size={14} /> All requests
        </Link>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Request form setup</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm max-w-3xl">
          Choose what organizations can request and which questions they answer. Changes apply to new requests only:
          requests already sent keep the questions and answers they were sent with.
        </p>
      </div>

      <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
        {/* Categories */}
        <Section icon={<Tags size={18} />} title="Consultancy categories"
          hint="In a consultancy category, customers can't book a service. Organizations fill in the request form, and the providers registered in the category become the consultants you can assign.">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {setup.categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-4 py-2.5">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {c.name}
                    {!c.active && <span className="ml-2 text-xs text-slate-400">(disabled)</span>}
                  </p>
                </div>
                <select value={c.requestFlow} disabled={!canFlow} aria-label={`Request flow for ${c.name}`}
                  onChange={(e) => setFlow(c.id, e.target.value as 'BOOKING' | 'CONSULTANCY')}
                  className={`${filterSelectClass} w-64`}>
                  <option value="BOOKING">Booking (normal services)</option>
                  <option value="CONSULTANCY">Consultancy request form</option>
                </select>
              </div>
            ))}
          </div>
        </Section>

        {/* Request types */}
        <Section icon={<Layers size={18} />} title="Request types"
          hint="Organizations pick one of these first, e.g. a quality audit or a management consultancy."
          action={canEdit && <button onClick={() => setEditingType('new')} className={primaryButtonClass}><Plus size={15} /> Add type</button>}>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {setup.types.map((t) => (
              <div key={t.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {t.name}
                    {!t.active && <span className="ml-2 px-1.5 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-500">off</span>}
                  </p>
                  {t.description && <p className="text-xs text-slate-500 mt-0.5">{t.description}</p>}
                  <TranslationChips translations={t.nameTranslations} languages={setup.languages} />
                </div>
                {canEdit && (
                  <div className="flex gap-1 flex-shrink-0">
                    <IconButton label={`Edit ${t.name}`} onClick={() => setEditingType(t)}><Pencil size={15} /></IconButton>
                    <IconButton label={`Delete ${t.name}`} onClick={() => setConfirmDelete({ kind: 'type', id: t.id, name: t.name })}><Trash2 size={15} /></IconButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>

        {/* Questions */}
        <Section icon={<ListChecks size={18} />} title="Questions"
          hint="General questions are asked for every request type; add type-specific questions under each type.">
          <QuestionGroup title="General questions (every request)" questions={general} languages={setup.languages} canEdit={canEdit}
            onAdd={() => setEditingQuestion({ question: null, typeId: null })}
            onEdit={(q) => setEditingQuestion({ question: q, typeId: q.requestTypeId })}
            onDelete={(q) => setConfirmDelete({ kind: 'question', id: q.id, name: q.label })} />
          {setup.types.map((t) => (
            <QuestionGroup key={t.id} title={`Only for: ${t.name}`} languages={setup.languages} canEdit={canEdit}
              questions={setup.questions.filter((q) => q.requestTypeId === t.id)}
              onAdd={() => setEditingQuestion({ question: null, typeId: t.id })}
              onEdit={(q) => setEditingQuestion({ question: q, typeId: q.requestTypeId })}
              onDelete={(q) => setConfirmDelete({ kind: 'question', id: q.id, name: q.label })} />
          ))}
        </Section>
      </div>

      {editingType && (
        <TypeDialog type={editingType === 'new' ? null : editingType} languages={setup.languages}
          onClose={() => setEditingType(null)} onSaved={() => { setEditingType(null); load(); }} />
      )}
      {editingQuestion && (
        <QuestionDialog question={editingQuestion.question} typeId={editingQuestion.typeId} setup={setup}
          onClose={() => setEditingQuestion(null)} onSaved={() => { setEditingQuestion(null); load(); }} />
      )}
      {confirmDelete && (
        <Modal tone="danger" title={`Delete ${confirmDelete.kind === 'type' ? 'request type' : 'question'}?`}
          subtitle={confirmDelete.name} onClose={() => setConfirmDelete(null)}
          footer={
            <>
              <button onClick={() => setConfirmDelete(null)} className={secondaryButtonClass}>Keep it</button>
              <button disabled={busy} onClick={doDelete} className={dangerButtonClass}>Delete</button>
            </>
          }>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {confirmDelete.kind === 'type'
              ? 'Its own questions are deleted too. If requests already use this type, it is switched off instead, so their history stays intact.'
              : 'Requests already sent keep this question and its answer. New requests will not ask it. To pause it instead, edit it and switch it off.'}
          </p>
        </Modal>
      )}
    </div>
  );
}

function QuestionGroup({ title, questions, languages, canEdit, onAdd, onEdit, onDelete }: {
  title: string; questions: ConsultancyQuestion[]; languages: ConsultancySetup['languages']; canEdit: boolean;
  onAdd: () => void; onEdit: (q: ConsultancyQuestion) => void; onDelete: (q: ConsultancyQuestion) => void;
}) {
  return (
    <div className="mb-6 last:mb-0">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h3>
        {canEdit && <button onClick={onAdd} className={secondaryButtonClass}><Plus size={14} /> Add question</button>}
      </div>
      {questions.length === 0 ? (
        <p className="text-sm text-slate-400 py-2">No questions.</p>
      ) : (
        <ol className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {questions.map((q, i) => (
            <li key={q.id} className={`flex items-start justify-between gap-4 px-4 py-3 ${q.active ? '' : 'opacity-60'}`}>
              <div className="min-w-0">
                <p className="text-sm text-slate-800 dark:text-slate-100">
                  <span className="text-slate-400 mr-2">{i + 1}.</span>{q.label}
                  {q.required && <span className="text-rose-500 ml-1" title="Required">*</span>}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {QUESTION_TYPE_LABEL[q.type]}
                  {q.options.length > 0 && `: ${q.options.join(' · ')}`}
                  {!q.active && ' · switched off'}
                </p>
                <TranslationChips translations={q.labelTranslations} languages={languages} />
              </div>
              {canEdit && (
                <div className="flex gap-1 flex-shrink-0">
                  <IconButton label={`Edit question ${i + 1}`} onClick={() => onEdit(q)}><Pencil size={15} /></IconButton>
                  <IconButton label={`Delete question ${i + 1}`} onClick={() => onDelete(q)}><Trash2 size={15} /></IconButton>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function TypeDialog({ type, languages, onClose, onSaved }: {
  type: ConsultancyRequestType | null; languages: ConsultancySetup['languages']; onClose: () => void; onSaved: () => void;
}) {
  const [name, setName] = useState(type?.name ?? '');
  const [description, setDescription] = useState(type?.description ?? '');
  const [active, setActive] = useState(type?.active ?? true);
  const [displayOrder, setDisplayOrder] = useState(String(type?.displayOrder ?? 0));
  const [translations, setTranslations] = useState<Record<string, string>>(type?.nameTranslations ?? {});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await apiClient.saveConsultancyType(type?.id ?? null, {
        name: name.trim(), description: description.trim(), active, displayOrder: Number(displayOrder) || 0, nameTranslations: translations,
      });
      toast.success('Request type saved');
      onSaved();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={type ? 'Edit request type' : 'New request type'} onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={secondaryButtonClass}>Cancel</button>
          <button disabled={busy || !name.trim()} onClick={save} className={primaryButtonClass}>{busy ? 'Saving...' : 'Save'}</button>
        </>
      }>
      <label className={labelClass}>Name (English)</label>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={150} placeholder="e.g. Energy efficiency audit" className={inputClass} />
      <label className={`${labelClass} mt-4`}>Description</label>
      <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={2} className={inputClass} />
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Position in the list</label>
          <input type="number" value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} className={inputClass} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 mt-7">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Organizations can choose it
        </label>
      </div>
      <TranslationInputs languages={languages} values={translations} onChange={setTranslations} max={300} />
    </Modal>
  );
}

function QuestionDialog({ question, typeId, setup, onClose, onSaved }: {
  question: ConsultancyQuestion | null; typeId: number | null; setup: ConsultancySetup; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState<ConsultancyQuestionInput>({
    requestTypeId: question?.requestTypeId ?? typeId,
    label: question?.label ?? '',
    helpText: question?.helpText ?? '',
    type: question?.type ?? 'TEXT',
    required: question?.required ?? true,
    options: question?.options ?? [],
    labelTranslations: question?.labelTranslations ?? {},
    displayOrder: question?.displayOrder ?? setup.questions.length + 1,
    active: question?.active ?? true,
  });
  const [option, setOption] = useState('');
  const [busy, setBusy] = useState(false);
  const hasOptions = form.type === 'SELECT' || form.type === 'MULTI_SELECT';
  const set = <K extends keyof ConsultancyQuestionInput>(k: K, v: ConsultancyQuestionInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const addOption = () => {
    const v = option.trim();
    if (v && !form.options.includes(v)) set('options', [...form.options, v]);
    setOption('');
  };

  const save = async () => {
    setBusy(true);
    try {
      await apiClient.saveConsultancyQuestion(question?.id ?? null, { ...form, options: hasOptions ? form.options : [] });
      toast.success('Question saved');
      onSaved();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={question ? 'Edit question' : 'New question'} size="xl" onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={secondaryButtonClass}>Cancel</button>
          <button disabled={busy || !form.label.trim() || (hasOptions && form.options.length < 2)} onClick={save} className={primaryButtonClass}>
            {busy ? 'Saving...' : 'Save'}
          </button>
        </>
      }>
      <label className={labelClass}>Question (English)</label>
      <input autoFocus value={form.label} onChange={(e) => set('label', e.target.value)} maxLength={300}
        placeholder="e.g. How many branches does the organization have?" className={inputClass} />
      <label className={`${labelClass} mt-4`}>Help text (optional)</label>
      <input value={form.helpText ?? ''} onChange={(e) => set('helpText', e.target.value)} maxLength={500} className={inputClass} />

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Answer type</label>
          <select value={form.type} onChange={(e) => set('type', e.target.value as ConsultancyQuestionType)} className={filterSelectClass}>
            {setup.questionTypes.map((t) => <option key={t} value={t}>{QUESTION_TYPE_LABEL[t] ?? t}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>Asked for</label>
          <select value={form.requestTypeId ?? ''} onChange={(e) => set('requestTypeId', e.target.value ? Number(e.target.value) : null)} className={filterSelectClass}>
            <option value="">Every request type</option>
            {setup.types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      </div>

      {hasOptions && (
        <div className="mt-4">
          <label className={labelClass}>Choices (at least two)</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {form.options.map((o) => (
              <span key={o} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm">
                {o}
                <button aria-label={`Remove ${o}`} onClick={() => set('options', form.options.filter((x) => x !== o))}><X size={13} /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={option} onChange={(e) => setOption(e.target.value)} maxLength={200}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOption(); } }}
              placeholder="Type a choice and press Enter" className={inputClass} />
            <button onClick={addOption} className={secondaryButtonClass}>Add</button>
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <div>
          <label className={labelClass}>Position</label>
          <input type="number" value={form.displayOrder} onChange={(e) => set('displayOrder', Number(e.target.value) || 0)} className={inputClass} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pb-2.5">
          <input type="checkbox" checked={form.required} onChange={(e) => set('required', e.target.checked)} /> Required
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pb-2.5">
          <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Asked in the app
        </label>
      </div>
      <TranslationInputs languages={setup.languages} values={form.labelTranslations} onChange={(v) => set('labelTranslations', v)} max={500} />
    </Modal>
  );
}

function TranslationInputs({ languages, values, onChange, max }: {
  languages: ConsultancySetup['languages']; values: Record<string, string>; onChange: (v: Record<string, string>) => void; max: number;
}) {
  if (languages.length === 0) return null;
  return (
    <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4">
      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-3">
        <Languages size={15} /> Translations <span className="text-xs font-normal text-slate-400">(empty: the app shows English)</span>
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {languages.map((l) => (
          <label key={l.code} className="block">
            <span className="block text-xs text-slate-500 mb-1">{l.name} · {l.nativeName}</span>
            <input value={values[l.code] ?? ''} maxLength={max} onChange={(e) => onChange({ ...values, [l.code]: e.target.value })} className={inputClass} />
          </label>
        ))}
      </div>
    </div>
  );
}

function TranslationChips({ translations, languages }: { translations: Record<string, string>; languages: ConsultancySetup['languages'] }) {
  if (languages.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {languages.map((l) => (
        <span key={l.code} title={translations[l.code] ?? 'Not translated'}
          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${translations[l.code] ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
          {l.code}
        </span>
      ))}
    </div>
  );
}

function Section({ icon, title, hint, action, children }: { icon: React.ReactNode; title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <span className="text-indigo-600 dark:text-indigo-400">{icon}</span>{title}
          </h2>
          {hint && <p className="text-sm text-slate-500 mt-1 max-w-3xl">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800">
      {children}
    </button>
  );
}

