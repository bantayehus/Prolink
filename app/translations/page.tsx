'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Languages, Plus, RefreshCw, Search, Download, Upload, Pencil, Trash2, AlertTriangle, ChevronLeft, ChevronRight,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { format } from 'date-fns';
import {
  AppLanguage, TranslationImportResult, TranslationKey, TranslationKeyPage, apiClient, errorMessage,
} from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { useAuth } from '@/context/AuthContext';
import { Can } from '@/components/Can';
import {
  Modal, inputClass, labelClass, filterSelectClass, primaryButtonClass, secondaryButtonClass, dangerButtonClass,
} from '@/components/Modal';

const PAGE_SIZE = 25;
const KEY_PATTERN = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_-]+)*$/;
const PLACEHOLDER = /\{\{?\s*([A-Za-z0-9_]+)\s*\}?\}/g;

function placeholdersOf(text: string | undefined): string[] {
  if (!text) return [];
  return Array.from(new Set(Array.from(text.matchAll(PLACEHOLDER), (m) => m[1]))).sort();
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function when(value: string | null) {
  if (!value) return null;
  try {
    return format(new Date(value), 'MMM d, yyyy HH:mm');
  } catch {
    return value;
  }
}

interface EditorState {
  id: number | null;
  key: string;
  group: string;
  description: string;
  values: Record<string, string>;
  /** Values as loaded, to send only what changed */
  original: Record<string, string>;
}

export default function TranslationsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.TRANSLATION_MANAGE);

  const [languages, setLanguages] = useState<AppLanguage[]>([]);
  const [data, setData] = useState<TranslationKeyPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [group, setGroup] = useState('');
  const [missingIn, setMissingIn] = useState('');
  const [column, setColumn] = useState('all');
  const [page, setPage] = useState(0);

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<TranslationKey | null>(null);

  const [importing, setImporting] = useState<AppLanguage | null>(null);
  const [importFile, setImportFile] = useState<{ name: string; json: unknown; count: number } | null>(null);
  const [createMissing, setCreateMissing] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState<TranslationImportResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const defaultLanguage = languages.find((l) => l.default);
  const defaultCode = defaultLanguage?.code ?? 'en';
  const otherLanguages = languages.filter((l) => !l.default);
  const shownLanguages = column === 'all' ? otherLanguages : otherLanguages.filter((l) => l.code === column);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiClient.getTranslationLanguages(),
      apiClient.getTranslationKeys({ search: debouncedSearch, group, missingIn, page, size: PAGE_SIZE }),
    ])
      .then(([langs, keys]) => {
        if (cancelled) return;
        setLanguages(langs);
        setData(keys);
      })
      .catch((e: unknown) => !cancelled && toast.error(errorMessage(e, 'Failed to load translations')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reload, debouncedSearch, group, missingIn, page]);

  const refresh = () => {
    setLoading(true);
    setReload((k) => k + 1);
  };

  // ── Languages ──────────────────────────────────────────────────────
  const toggleLanguage = async (language: AppLanguage) => {
    try {
      await apiClient.updateTranslationLanguage(language.code, { enabled: !language.enabled });
      toast.success(language.enabled ? `${language.name} hidden from the app` : `${language.name} offered in the app`);
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not change the language'));
    }
  };

  const exportLanguage = async (language: AppLanguage) => {
    try {
      const texts = await apiClient.exportTranslations(language.code);
      const blob = new Blob([JSON.stringify(texts, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `prolink-${language.code}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not export'));
    }
  };

  const openImport = (language: AppLanguage) => {
    setImporting(language);
    setImportFile(null);
    setImportResult(null);
    setCreateMissing(language.default);
  };

  const pickImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error();
      const count = countTexts(json);
      setImportFile({ name: file.name, json, count });
      setImportResult(null);
    } catch {
      toast.error('That file is not a JSON object of keys and texts.');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const runImport = async () => {
    if (!importing || !importFile) return;
    setImportBusy(true);
    try {
      const result = await apiClient.importTranslations(importing.code, importFile.json, importing.default && createMissing);
      setImportResult(result);
      toast.success(`Imported ${importing.name}: ${result.created} new keys, ${result.updated} texts updated`);
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Import failed'));
    } finally {
      setImportBusy(false);
    }
  };

  // ── Keys ───────────────────────────────────────────────────────────
  const openNew = () => {
    setEditor({ id: null, key: '', group: '', description: '', values: {}, original: {} });
  };

  const openEdit = (k: TranslationKey) => {
    setEditor({
      id: k.id,
      key: k.key,
      group: k.group,
      description: k.description ?? '',
      values: { ...k.values },
      original: { ...k.values },
    });
  };

  const englishPlaceholders = placeholdersOf(editor?.values[defaultCode]);
  const editorProblems = useMemo(() => {
    if (!editor) return [] as string[];
    const problems: string[] = [];
    if (editor.id === null && !KEY_PATTERN.test(editor.key.trim())) {
      problems.push('Key: use letters, digits and underscores, with dots between parts (e.g. drawer.language).');
    }
    if (!editor.values[defaultCode]?.trim()) problems.push(`${defaultLanguage?.name ?? 'English'} text is required.`);
    otherLanguages.forEach((l) => {
      const text = editor.values[l.code];
      if (text?.trim() && !sameSet(placeholdersOf(text), englishPlaceholders)) {
        problems.push(`${l.name}: use the same placeholders as English (${englishPlaceholders.map((p) => `{{${p}}}`).join(', ') || 'none'}).`);
      }
    });
    return problems;
  }, [editor, defaultCode, defaultLanguage, otherLanguages, englishPlaceholders]);

  const save = async () => {
    if (!editor || editorProblems.length > 0) return;
    setSaving(true);
    try {
      if (editor.id === null) {
        const values = Object.fromEntries(Object.entries(editor.values).filter(([, v]) => v.trim()));
        await apiClient.createTranslationKey({
          key: editor.key.trim(),
          group: editor.group.trim() || undefined,
          description: editor.description,
          values,
        });
        toast.success('Key added');
      } else {
        // Send only the texts that changed; an emptied text removes that translation
        const values: Record<string, string> = {};
        languages.forEach(({ code }) => {
          const now = editor.values[code] ?? '';
          if (now !== (editor.original[code] ?? '')) values[code] = now;
        });
        await apiClient.updateTranslationKey(editor.id, { group: editor.group, description: editor.description, values });
        toast.success('Texts saved');
      }
      setEditor(null);
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not save'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await apiClient.deleteTranslationKey(deleting.id);
      toast.success('Key deleted');
      setDeleting(null);
      setEditor(null);
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not delete the key'));
    }
  };

  const keys = data?.content ?? [];

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">App Translations</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm max-w-3xl">
              Texts of the mobile app in each language, looked up by key. The app downloads changes the next time it
              opens or the user picks a language; untranslated texts are shown in {defaultLanguage?.name ?? 'English'}.
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={refresh} className={secondaryButtonClass}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.TRANSLATION_MANAGE}>
              <button onClick={openNew} className={primaryButtonClass}>
                <Plus size={16} /> New key
              </button>
            </Can>
          </div>
        </div>
      </div>

      <div className="p-6 lg:p-8 space-y-6">
        {/* Languages */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {languages.map((l) => (
            <div key={l.code} className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-sm flex flex-col gap-3 ${l.enabled ? 'border-slate-200 dark:border-slate-800' : 'border-dashed border-slate-300 dark:border-slate-700 opacity-75'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-lg font-semibold text-slate-900 dark:text-white truncate">{l.nativeName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {l.name} · <span className="font-mono">{l.code}</span>
                  </p>
                </div>
                {l.default ? (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">Default</span>
                ) : (
                  <label className={`flex items-center gap-1.5 text-xs ${canManage ? 'cursor-pointer' : 'cursor-not-allowed'}`} title={l.enabled ? 'Offered in the app' : 'Hidden from the app'}>
                    <input type="checkbox" checked={l.enabled} disabled={!canManage} onChange={() => toggleLanguage(l)} className="w-4 h-4 accent-indigo-600" />
                    <span className="text-slate-600 dark:text-slate-300">{l.enabled ? 'In app' : 'Hidden'}</span>
                  </label>
                )}
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-500 dark:text-slate-400">{l.translatedKeys} / {l.totalKeys} texts</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{l.percent}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className={`h-full rounded-full ${l.percent === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`} style={{ width: `${l.percent}%` }} />
                </div>
                {l.missingKeys > 0 && (
                  <button onClick={() => { setMissingIn(l.code); setPage(0); setColumn(l.default ? 'all' : l.code); }} className="mt-1.5 text-xs text-amber-600 dark:text-amber-400 hover:underline">
                    {l.missingKeys} missing, show them
                  </button>
                )}
              </div>
              <div className="flex gap-2 mt-auto">
                <button onClick={() => exportLanguage(l)} className={`${secondaryButtonClass} flex-1 !px-2 !py-1.5 text-xs`} title="Download this language's texts as JSON">
                  <Download size={13} /> Export
                </button>
                <Can permission={PERMISSIONS.TRANSLATION_MANAGE}>
                  <button onClick={() => openImport(l)} className={`${secondaryButtonClass} flex-1 !px-2 !py-1.5 text-xs`} title="Upload texts from a JSON file">
                    <Upload size={13} /> Import
                  </button>
                </Can>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className={`${inputClass} !pl-9`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search keys, descriptions or texts" />
          </div>
          <select className={filterSelectClass} value={group} onChange={(e) => { setGroup(e.target.value); setPage(0); }} aria-label="Group">
            <option value="">All groups</option>
            {(data?.groups ?? []).map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          <select className={filterSelectClass} value={missingIn} onChange={(e) => { setMissingIn(e.target.value); setPage(0); }} aria-label="Missing texts">
            <option value="">All keys</option>
            {otherLanguages.map((l) => (
              <option key={l.code} value={l.code}>Missing in {l.name}</option>
            ))}
          </select>
          <select className={filterSelectClass} value={column} onChange={(e) => setColumn(e.target.value)} aria-label="Columns">
            <option value="all">Show all languages</option>
            {otherLanguages.map((l) => (
              <option key={l.code} value={l.code}>{defaultLanguage?.name ?? 'English'} + {l.name}</option>
            ))}
          </select>
        </div>

        {/* Keys */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          {loading && !data ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
              <p className="text-slate-500 dark:text-slate-400">Loading translations...</p>
            </div>
          ) : keys.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Languages size={44} className="text-slate-300 dark:text-slate-600" />
              <p className="text-slate-500 dark:text-slate-400 font-medium">No keys match</p>
              <p className="text-sm text-slate-400">Change the filters, or add a key with “New key”.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50">
                    <th className="px-4 py-3 font-semibold w-64">Key</th>
                    <th className="px-4 py-3 font-semibold min-w-[200px]">{defaultLanguage?.name ?? 'English'}</th>
                    {shownLanguages.map((l) => (
                      <th key={l.code} className="px-4 py-3 font-semibold min-w-[180px]">{l.name}</th>
                    ))}
                    <th className="px-4 py-3 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {keys.map((k) => (
                    <tr key={k.id} onClick={() => openEdit(k)} className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs text-slate-900 dark:text-white break-all">{k.key}</p>
                        <p className="mt-1 flex flex-wrap gap-1 items-center">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300">{k.group}</span>
                          {k.placeholderIssues.length > 0 && (
                            <span className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400" title="These texts don't use the same placeholders as English">
                              <AlertTriangle size={11} /> placeholders: {k.placeholderIssues.join(', ')}
                            </span>
                          )}
                        </p>
                        {k.description && <p className="mt-1 text-xs text-slate-400 line-clamp-2">{k.description}</p>}
                      </td>
                      <td className="px-4 py-3 text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{k.values[defaultCode]}</td>
                      {shownLanguages.map((l) => (
                        <td key={l.code} className="px-4 py-3 whitespace-pre-wrap" lang={l.code}>
                          {k.values[l.code] ? (
                            <span className="text-slate-800 dark:text-slate-200">{k.values[l.code]}</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">Missing</span>
                          )}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right">
                        <Pencil size={14} className="text-slate-400 inline" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && data.totalElements > 0 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
              <span>
                {data.page * data.size + 1}–{Math.min((data.page + 1) * data.size, data.totalElements)} of {data.totalElements} keys
              </span>
              <div className="flex gap-2">
                <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={data.page === 0} className={`${secondaryButtonClass} !px-2.5 !py-1.5`} aria-label="Previous page">
                  <ChevronLeft size={15} />
                </button>
                <button onClick={() => setPage((p) => p + 1)} disabled={data.page + 1 >= data.totalPages} className={`${secondaryButtonClass} !px-2.5 !py-1.5`} aria-label="Next page">
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Key editor */}
      {editor && (
        <Modal
          title={editor.id === null ? 'New translation key' : canManage ? 'Edit texts' : 'Texts'}
          subtitle={editor.id === null ? 'The app looks this text up by its key' : editor.key}
          onClose={() => setEditor(null)}
          size="3xl"
          footer={
            <>
              {editor.id !== null && canManage && (
                <button
                  onClick={() => setDeleting(keys.find((k) => k.id === editor.id) ?? null)}
                  className={`${secondaryButtonClass} mr-auto`}
                >
                  <Trash2 size={14} className="text-rose-500" /> Delete key
                </button>
              )}
              <button onClick={() => setEditor(null)} className={secondaryButtonClass} disabled={saving}>
                {canManage ? 'Cancel' : 'Close'}
              </button>
              {canManage && (
                <button onClick={save} className={primaryButtonClass} disabled={saving || editorProblems.length > 0}>
                  {saving ? 'Saving...' : editor.id === null ? 'Add key' : 'Save'}
                </button>
              )}
            </>
          }
        >
          <div className="space-y-4">
            {editor.id === null && (
              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Key *</label>
                  <input className={`${inputClass} font-mono`} value={editor.key} onChange={(e) => setEditor({ ...editor, key: e.target.value })} placeholder="drawer.language" maxLength={150} autoFocus />
                  <p className="text-xs text-slate-400 mt-1">Use the same key as in the app&apos;s code. It can&apos;t be renamed later.</p>
                </div>
                <div>
                  <label className={labelClass}>Group</label>
                  <input className={inputClass} value={editor.group} onChange={(e) => setEditor({ ...editor, group: e.target.value })} placeholder={editor.key.includes('.') ? editor.key.split('.')[0] : 'general'} maxLength={60} />
                  <p className="text-xs text-slate-400 mt-1">Screen or area of the app. Defaults to the key&apos;s first part.</p>
                </div>
              </div>
            )}
            {editor.id !== null && (
              <div>
                <label className={labelClass}>Group</label>
                <input className={inputClass} value={editor.group} disabled={!canManage} onChange={(e) => setEditor({ ...editor, group: e.target.value })} maxLength={60} />
              </div>
            )}
            <div>
              <label className={labelClass}>Description for translators</label>
              <input className={inputClass} value={editor.description} disabled={!canManage} onChange={(e) => setEditor({ ...editor, description: e.target.value })} placeholder="Where the text appears and what it means" maxLength={500} />
            </div>
            {englishPlaceholders.length > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-lg px-3 py-2">
                The app fills in {englishPlaceholders.map((p) => <code key={p} className="mx-0.5 px-1 rounded bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300">{`{{${p}}}`}</code>)}.
                Keep {englishPlaceholders.length === 1 ? 'it' : 'them'} unchanged in every language.
              </p>
            )}
            <div className="grid md:grid-cols-2 gap-3">
              {languages.map((l) => {
                const text = editor.values[l.code] ?? '';
                const badPlaceholders = !l.default && text.trim() !== '' && !sameSet(placeholdersOf(text), englishPlaceholders);
                return (
                  <div key={l.code} className={l.default ? 'md:col-span-2' : ''}>
                    <label className={labelClass}>
                      {l.nativeName} <span className="font-normal text-slate-400">· {l.name}{l.default ? ' (required)' : ''}{!l.enabled ? ' · hidden from app' : ''}</span>
                    </label>
                    <textarea
                      lang={l.code}
                      rows={2}
                      maxLength={2000}
                      disabled={!canManage}
                      className={`${inputClass} resize-y ${badPlaceholders ? '!border-amber-400 !ring-amber-400' : ''}`}
                      value={text}
                      onChange={(e) => setEditor({ ...editor, values: { ...editor.values, [l.code]: e.target.value } })}
                      placeholder={l.default ? 'Text in English' : `Not translated: the app shows the ${defaultLanguage?.name ?? 'English'} text`}
                    />
                  </div>
                );
              })}
            </div>
            {editorProblems.length > 0 && canManage && (editor.key || Object.keys(editor.values).length > 0) && (
              <ul className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 rounded-lg px-3 py-2 space-y-0.5">
                {editorProblems.map((p) => (
                  <li key={p}>• {p}</li>
                ))}
              </ul>
            )}
            {editor.id !== null && (() => {
              const k = keys.find((x) => x.id === editor.id);
              return k?.updatedAt ? (
                <p className="text-xs text-slate-400">Last changed {when(k.updatedAt)}{k.updatedBy ? ` by ${k.updatedBy}` : ''}</p>
              ) : null;
            })()}
          </div>
        </Modal>
      )}

      {/* Delete confirmation */}
      {deleting && (
        <Modal
          title="Delete this key?"
          subtitle={deleting.key}
          tone="danger"
          size="md"
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button onClick={() => setDeleting(null)} className={secondaryButtonClass}>Cancel</button>
              <button onClick={confirmDelete} className={dangerButtonClass}>Delete</button>
            </>
          }
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Its texts in every language are deleted. If the app still uses this key, it will show the text built into the
            app instead.
          </p>
        </Modal>
      )}

      {/* Import */}
      {importing && (
        <Modal
          title={`Import ${importing.name} texts`}
          subtitle="Upload a JSON file of keys and texts"
          onClose={() => setImporting(null)}
          size="lg"
          footer={
            <>
              <button onClick={() => setImporting(null)} className={secondaryButtonClass} disabled={importBusy}>
                {importResult ? 'Close' : 'Cancel'}
              </button>
              {!importResult && (
                <button onClick={runImport} className={primaryButtonClass} disabled={!importFile || importBusy}>
                  {importBusy ? 'Importing...' : 'Import'}
                </button>
              )}
            </>
          }
        >
          <div className="space-y-4 text-sm">
            <p className="text-slate-600 dark:text-slate-300">
              Flat (<code className="text-xs">{'{"drawer.language": "…"}'}</code>) or nested (<code className="text-xs">{'{"drawer": {"language": "…"}}'}</code>) JSON.
              Texts in the file replace the current {importing.name} texts; keys not in the file are left as they are.
            </p>
            <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => pickImportFile(e.target.files?.[0])} />
            <button type="button" onClick={() => fileInput.current?.click()} className={secondaryButtonClass}>
              <Upload size={15} /> {importFile ? 'Choose another file' : 'Choose JSON file'}
            </button>
            {importFile && (
              <p className="text-slate-700 dark:text-slate-200">
                <span className="font-medium">{importFile.name}</span> · {importFile.count} texts
              </p>
            )}
            {importing.default ? (
              <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={createMissing} onChange={(e) => setCreateMissing(e.target.checked)} className="w-4 h-4 mt-0.5 accent-indigo-600" />
                <span className="text-slate-700 dark:text-slate-300">
                  Add keys that don&apos;t exist yet
                  <span className="block text-xs text-slate-400">Use this to load all texts from the app&apos;s English language file at once.</span>
                </span>
              </label>
            ) : (
              <p className="text-xs text-slate-400">Keys that don&apos;t exist yet are skipped: add them in English first.</p>
            )}
            {importResult && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-1">
                <p className="text-slate-800 dark:text-slate-100">
                  {importResult.created} keys added · {importResult.updated} texts updated · {importResult.unchanged} unchanged
                </p>
                {importResult.skipped.length > 0 && (
                  <p className="text-xs text-slate-500">
                    Skipped {importResult.skipped.length} unknown keys: <span className="font-mono">{importResult.skipped.slice(0, 10).join(', ')}{importResult.skipped.length > 10 ? ', …' : ''}</span>
                  </p>
                )}
                {importResult.rejected.length > 0 && (
                  <div className="text-xs text-amber-700 dark:text-amber-300">
                    <p>Not imported ({importResult.rejected.length}):</p>
                    <ul className="list-disc ml-4">
                      {importResult.rejected.slice(0, 10).map((r) => (
                        <li key={r.key}><span className="font-mono">{r.key}</span>: {r.reason}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function countTexts(node: unknown): number {
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    return Object.values(node as Record<string, unknown>).reduce<number>((n, v) => n + countTexts(v), 0);
  }
  return node === null || node === undefined ? 0 : 1;
}
