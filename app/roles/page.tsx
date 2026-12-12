'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Lock, Plus, RefreshCw, ShieldCheck, Trash2, Users, Edit2, KeyRound } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { AdminRole, PermissionGroup, apiClient, errorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PERMISSIONS, permissionLabel } from '@/lib/permissions';
import { Can } from '@/components/Can';
import {
  Modal,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/Modal';

type EditorMode = 'create' | 'edit' | 'view';

export default function RolesPage() {
  const { user: me, hasPermission, refreshUser } = useAuth();

  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [catalog, setCatalog] = useState<PermissionGroup[]>([]);
  const [loading, setLoading] = useState(true);

  const [editor, setEditor] = useState<{ mode: EditorMode; role: AdminRole | null } | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<AdminRole | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const fetchAll = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([apiClient.getRoles(), apiClient.getPermissionCatalog()])
      .then(([r, c]) => {
        if (cancelled) return;
        setRoles(r);
        setCatalog(c);
      })
      .catch((error: unknown) => !cancelled && toast.error(errorMessage(error, 'Failed to load roles')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const totalPermissions = useMemo(() => catalog.reduce((n, g) => n + g.permissions.length, 0), [catalog]);

  /** Non-super admins may only grant permissions they hold (enforced by the backend as well). */
  const canGrant = useCallback(
    (code: string) => !!me?.superAdmin || !!me?.permissions.includes(code),
    [me]
  );

  const canEditRole = (role: AdminRole) =>
    role.editable && hasPermission(PERMISSIONS.ADMIN_ROLE_UPDATE) && role.permissions.every(canGrant);

  const openEditor = (mode: EditorMode, role: AdminRole | null) => {
    setEditor({ mode, role });
    setName(role?.name ?? '');
    setDescription(role?.description ?? '');
    setSelected(new Set(role?.permissions ?? []));
  };

  const readOnly = editor?.mode === 'view';

  const toggle = (code: string) => {
    if (readOnly || !canGrant(code)) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const toggleGroup = (group: PermissionGroup) => {
    if (readOnly) return;
    const grantable = group.permissions.map((p) => p.code).filter(canGrant);
    const allOn = grantable.every((c) => selected.has(c));
    setSelected((prev) => {
      const next = new Set(prev);
      grantable.forEach((c) => (allOn ? next.delete(c) : next.add(c)));
      return next;
    });
  };

  const handleSave = async () => {
    if (!name.trim()) return toast.error('Role name is required');
    if (selected.size === 0) return toast.error('Select at least one permission');
    const payload = { name: name.trim(), description: description.trim() || undefined, permissions: [...selected] };
    setSaving(true);
    try {
      if (editor?.mode === 'edit' && editor.role) {
        await apiClient.updateRole(editor.role.id, payload);
        toast.success('Role updated. Changes apply immediately to every user holding it.');
      } else {
        await apiClient.createRole(payload);
        toast.success('Role created');
      }
      setEditor(null);
      fetchAll();
      refreshUser(); // your own permissions may have changed
    } catch (error: unknown) {
      toast.error(errorMessage(error, 'Save failed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setSaving(true);
    try {
      await apiClient.deleteRole(toDelete.id);
      toast.success('Role deleted');
      setToDelete(null);
      fetchAll();
    } catch (error: unknown) {
      toast.error(errorMessage(error, 'Delete failed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />

      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Roles &amp; Permissions</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              {roles.length} roles · {totalPermissions} permissions across {catalog.length} modules. A user&apos;s
              access is the union of their roles&apos; permissions.
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={fetchAll} className={secondaryButtonClass}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.ADMIN_ROLE_CREATE}>
              <button onClick={() => openEditor('create', null)} className={primaryButtonClass}>
                <Plus size={16} /> New Role
              </button>
            </Can>
          </div>
        </div>
      </div>

      <div className="p-6 lg:p-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
            <p className="text-slate-500 dark:text-slate-400">Loading roles...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {roles.map((role) => {
              const editable = canEditRole(role);
              return (
                <div
                  key={role.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          role.code === 'SUPER_ADMIN'
                            ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                            : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400'
                        }`}
                      >
                        <ShieldCheck size={20} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 dark:text-white truncate">{role.name}</h3>
                        <p className="text-[11px] font-mono text-slate-400 truncate">{role.code}</p>
                      </div>
                    </div>
                    {role.systemRole && (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex-shrink-0">
                        <Lock size={10} /> Built-in
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-3 line-clamp-3 flex-1">
                    {role.description || 'No description'}
                  </p>

                  <div className="flex items-center gap-4 mt-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Users size={13} /> {role.userCount} user{role.userCount === 1 ? '' : 's'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <KeyRound size={13} /> {role.permissions.length}/{totalPermissions} permissions
                    </span>
                  </div>

                  <div className="flex justify-between items-center border-t border-slate-100 dark:border-slate-800 mt-4 pt-3">
                    <button
                      onClick={() => openEditor(editable ? 'edit' : 'view', role)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition"
                    >
                      {editable ? <Edit2 size={14} /> : <Eye size={14} />} {editable ? 'Edit permissions' : 'View permissions'}
                    </button>
                    {role.deletable && hasPermission(PERMISSIONS.ADMIN_ROLE_DELETE) && (
                      <button
                        onClick={() => setToDelete(role)}
                        title="Delete role"
                        aria-label="Delete role"
                        className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Role editor with permission matrix */}
      {editor && (
        <Modal
          title={editor.mode === 'create' ? 'New Role' : editor.mode === 'edit' ? `Edit ${editor.role?.name}` : editor.role?.name ?? 'Role'}
          subtitle={
            editor.role?.code === 'SUPER_ADMIN'
              ? 'Super Admin always has every permission, including future ones.'
              : readOnly
              ? 'Read-only view'
              : `${selected.size} of ${totalPermissions} permissions selected`
          }
          onClose={() => setEditor(null)}
          size="3xl"
          footer={
            readOnly ? (
              <button onClick={() => setEditor(null)} className={secondaryButtonClass}>
                Close
              </button>
            ) : (
              <>
                <button onClick={() => setEditor(null)} className={secondaryButtonClass}>
                  Cancel
                </button>
                <button onClick={handleSave} disabled={saving} className={primaryButtonClass}>
                  {saving ? 'Saving...' : editor.mode === 'create' ? 'Create role' : 'Save changes'}
                </button>
              </>
            )
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className={labelClass}>Role name *</label>
              <input
                className={inputClass}
                value={name}
                disabled={readOnly}
                placeholder="e.g. Regional Verification Officer"
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Description</label>
              <input
                className={inputClass}
                value={description}
                disabled={readOnly}
                placeholder="What this role is responsible for"
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {!readOnly && !me?.superAdmin && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mb-3">
              Permissions you do not hold yourself are locked and cannot be granted.
            </p>
          )}

          <div className="space-y-4">
            {catalog.map((group) => {
              const codes = group.permissions.map((p) => p.code);
              const on = codes.filter((c) => selected.has(c)).length;
              return (
                <div key={group.module} className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {group.label}
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        {on}/{codes.length}
                      </span>
                    </p>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => toggleGroup(group)}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {codes.filter(canGrant).every((c) => selected.has(c)) ? 'Clear all' : 'Select all'}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-100 dark:bg-slate-800">
                    {group.permissions.map((p) => {
                      const checked = selected.has(p.code);
                      const locked = !readOnly && !canGrant(p.code);
                      return (
                        <label
                          key={p.code}
                          className={`flex items-start gap-3 px-4 py-3 bg-white dark:bg-slate-900 ${
                            readOnly || locked ? 'cursor-default' : 'cursor-pointer hover:bg-indigo-50/40 dark:hover:bg-indigo-500/5'
                          } ${locked ? 'opacity-50' : ''}`}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 accent-indigo-600"
                            checked={checked}
                            disabled={readOnly || locked}
                            onChange={() => toggle(p.code)}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                              {permissionLabel(p.code)}
                              {locked && <Lock size={11} className="text-slate-400" />}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{p.description}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Modal>
      )}

      {toDelete && (
        <Modal
          title="Delete role?"
          tone="danger"
          size="md"
          onClose={() => setToDelete(null)}
          footer={
            <>
              <button onClick={() => setToDelete(null)} className={secondaryButtonClass}>
                Cancel
              </button>
              <button onClick={handleDelete} disabled={saving} className={dangerButtonClass}>
                {saving ? 'Deleting...' : 'Delete role'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            The role <strong className="text-slate-900 dark:text-white">{toDelete.name}</strong> will be removed
            permanently. This cannot be undone.
          </p>
        </Modal>
      )}
    </div>
  );
}
