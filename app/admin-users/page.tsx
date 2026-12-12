'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit2,
  KeyRound,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  Wand2,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { format } from 'date-fns';
import { AdminRole, AdminUser, AdminUserPayload, apiClient, errorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PERMISSIONS } from '@/lib/permissions';
import { Can } from '@/components/Can';
import {
  Modal,
  dangerButtonClass,
  generatePassword,
  filterSelectClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/Modal';

const PAGE_SIZE = 10;

type StatusFilter = 'all' | 'active' | 'inactive';

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  email: '',
  gender: '',
  address: '',
  password: '',
  roleIds: [] as number[],
};

function formatDate(value: string | null) {
  if (!value) return '—';
  try {
    return format(new Date(value), 'MMM d, yyyy HH:mm');
  } catch {
    return value;
  }
}

export default function AdminUsersPage() {
  const { user: me, hasPermission } = useAuth();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [roleFilter, setRoleFilter] = useState<number | ''>('');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [confirm, setConfirm] = useState<{ type: 'status' | 'delete'; user: AdminUser } | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const fetchUsers = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  // Debounced search; filters always restart from the first page
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getAdminUsers({
        search: debouncedSearch,
        enabled: status === 'all' ? null : status === 'active',
        roleId: roleFilter === '' ? null : roleFilter,
        page,
        size: PAGE_SIZE,
      })
      .then((data) => {
        if (cancelled) return;
        setUsers(data.content);
        setTotalPages(data.totalPages);
        setTotalElements(data.totalElements);
      })
      .catch((error: unknown) => !cancelled && toast.error(errorMessage(error, 'Failed to load admin users')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, status, roleFilter, page, reloadKey]);

  useEffect(() => {
    apiClient
      .getRoles()
      .then(setRoles)
      .catch(() => setRoles([]));
  }, []);

  /** Mirrors the backend escalation rule: you can only assign roles whose permissions you hold. */
  const canAssignRole = useCallback(
    (role: AdminRole) => {
      if (me?.superAdmin) return true;
      if (role.code === 'SUPER_ADMIN') return false;
      return role.permissions.every((p) => me?.permissions.includes(p));
    },
    [me]
  );

  /** Only a Super Admin can manage a Super Admin; nobody manages their own account here. */
  const canManage = useCallback(
    (u: AdminUser) => u.id !== me?.id && (me?.superAdmin || !u.superAdmin),
    [me]
  );

  // ── Form ──────────────────────────────────────────────────────────
  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, password: generatePassword() });
    setFormOpen(true);
  };

  const openEdit = (u: AdminUser) => {
    setEditing(u);
    setForm({
      fullName: u.fullName,
      phone: u.phone,
      email: u.email ?? '',
      gender: u.gender ?? '',
      address: u.address ?? '',
      password: '',
      roleIds: u.roles.map((r) => r.id),
    });
    setFormOpen(true);
  };

  const toggleRole = (id: number) =>
    setForm((f) => ({
      ...f,
      roleIds: f.roleIds.includes(id) ? f.roleIds.filter((r) => r !== id) : [...f.roleIds, id],
    }));

  const handleSave = async () => {
    if (!form.fullName.trim()) return toast.error('Full name is required');
    if (!editing && !form.phone.trim()) return toast.error('Phone number is required');
    if (form.roleIds.length === 0) return toast.error('Assign at least one role');

    const payload: AdminUserPayload = {
      fullName: form.fullName.trim(),
      email: form.email.trim() || undefined,
      gender: form.gender || undefined,
      address: form.address.trim() || undefined,
      roleIds: form.roleIds,
    };

    setSaving(true);
    try {
      if (editing) {
        await apiClient.updateAdminUser(editing.id, payload);
        toast.success('Admin user updated');
      } else {
        await apiClient.createAdminUser({ ...payload, phone: form.phone.trim(), password: form.password });
        toast.success('Admin user created. Share the temporary password securely.', { duration: 5000 });
      }
      setFormOpen(false);
      fetchUsers();
    } catch (error: unknown) {
      toast.error(errorMessage(error, 'Save failed'));
    } finally {
      setSaving(false);
    }
  };

  // ── Actions ───────────────────────────────────────────────────────
  const handleConfirm = async () => {
    if (!confirm) return;
    setSaving(true);
    try {
      if (confirm.type === 'status') {
        await apiClient.setAdminUserStatus(confirm.user.id, !confirm.user.enabled);
        toast.success(confirm.user.enabled ? 'User deactivated' : 'User activated');
      } else {
        await apiClient.deleteAdminUser(confirm.user.id);
        toast.success('User deleted');
      }
      setConfirm(null);
      fetchUsers();
    } catch (error: unknown) {
      toast.error(errorMessage(error, 'Action failed'));
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    setSaving(true);
    try {
      await apiClient.resetAdminUserPassword(resetTarget.id, resetPassword);
      toast.success('Password reset. The user must change it at next sign-in.', { duration: 5000 });
      setResetTarget(null);
      fetchUsers();
    } catch (error: unknown) {
      toast.error(errorMessage(error, 'Reset failed'));
    } finally {
      setSaving(false);
    }
  };

  const stats = useMemo(
    () => ({
      active: users.filter((u) => u.enabled).length,
      inactive: users.filter((u) => !u.enabled).length,
    }),
    [users]
  );

  const selfEditing = editing?.id === me?.id;

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />

      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Admin Users</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              Staff accounts with access to this portal · {totalElements} total
              {users.length > 0 && ` · ${stats.active} active / ${stats.inactive} inactive on this page`}
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={fetchUsers} className={secondaryButtonClass}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.ADMIN_USER_CREATE}>
              <button onClick={openCreate} className={primaryButtonClass}>
                <Plus size={16} /> Add Admin User
              </button>
            </Can>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, phone or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} pl-10 bg-white dark:bg-slate-900`}
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as StatusFilter);
              setPage(0);
            }}
            className={filterSelectClass}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value === '' ? '' : Number(e.target.value));
              setPage(0);
            }}
            className={filterSelectClass}
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="p-6 lg:p-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
              <p className="text-slate-500 dark:text-slate-400">Loading admin users...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <UserCog size={44} className="text-slate-300 dark:text-slate-600" />
              <p className="text-slate-500 dark:text-slate-400 font-medium">No admin users found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="text-left px-5 py-3 font-semibold">User</th>
                    <th className="text-left px-5 py-3 font-semibold">Roles</th>
                    <th className="text-left px-5 py-3 font-semibold">Status</th>
                    <th className="text-left px-5 py-3 font-semibold">Last sign-in</th>
                    <th className="text-right px-5 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((u) => {
                    const manageable = canManage(u);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                              {u.fullName?.[0]?.toUpperCase() ?? 'A'}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-white truncate">
                                {u.fullName}
                                {u.id === me?.id && (
                                  <span className="ml-2 text-[10px] font-medium text-indigo-600 dark:text-indigo-400">(you)</span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{u.phone}</p>
                              {u.email && <p className="text-xs text-slate-400 truncate">{u.email}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            {u.roles.map((r) => (
                              <span
                                key={r.id}
                                className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                                  r.code === 'SUPER_ADMIN'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                                    : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                                }`}
                              >
                                {r.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                u.enabled
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {u.enabled ? 'Active' : 'Inactive'}
                            </span>
                            {u.mustChangePassword && (
                              <span className="text-[10px] text-amber-600 dark:text-amber-400">Temporary password</span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDate(u.lastLoginAt)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1">
                            {hasPermission(PERMISSIONS.ADMIN_USER_UPDATE) && (u.id === me?.id || manageable) && (
                              <IconButton title="Edit" onClick={() => openEdit(u)}>
                                <Edit2 size={16} />
                              </IconButton>
                            )}
                            {manageable && hasPermission(PERMISSIONS.ADMIN_USER_RESET_PASSWORD) && (
                              <IconButton
                                title="Reset password"
                                onClick={() => {
                                  setResetTarget(u);
                                  setResetPassword(generatePassword());
                                }}
                              >
                                <KeyRound size={16} />
                              </IconButton>
                            )}
                            {manageable && hasPermission(PERMISSIONS.ADMIN_USER_DISABLE) && (
                              <IconButton
                                title={u.enabled ? 'Deactivate' : 'Activate'}
                                tone={u.enabled ? 'warn' : 'ok'}
                                onClick={() => setConfirm({ type: 'status', user: u })}
                              >
                                <Power size={16} />
                              </IconButton>
                            )}
                            {manageable && hasPermission(PERMISSIONS.ADMIN_USER_DELETE) && (
                              <IconButton title="Delete" tone="danger" onClick={() => setConfirm({ type: 'delete', user: u })}>
                                <Trash2 size={16} />
                              </IconButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-500">
              <span>
                Page {page + 1} of {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                  className={secondaryButtonClass}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className={secondaryButtonClass}
                  aria-label="Next page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit */}
      {formOpen && (
        <Modal
          title={editing ? 'Edit Admin User' : 'Add Admin User'}
          subtitle={editing ? editing.phone : 'The user signs in with the phone number and must change the temporary password.'}
          onClose={() => setFormOpen(false)}
          size="3xl"
          footer={
            <>
              <button onClick={() => setFormOpen(false)} className={secondaryButtonClass}>
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving} className={primaryButtonClass}>
                {saving ? 'Saving...' : editing ? 'Save changes' : 'Create user'}
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Full name *</label>
              <input
                className={inputClass}
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelClass}>Phone *</label>
              <input
                className={inputClass}
                value={form.phone}
                disabled={!!editing}
                placeholder="09..."
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                className={inputClass}
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div>
              <label className={labelClass}>Gender</label>
              <select
                className={inputClass}
                value={form.gender}
                onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
              >
                <option value="">—</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Address</label>
              <input
                className={inputClass}
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>
            {!editing && (
              <div className="md:col-span-2">
                <label className={labelClass}>Temporary password *</label>
                <div className="flex gap-2">
                  <input
                    className={`${inputClass} font-mono`}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  />
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, password: generatePassword() }))}
                    className={secondaryButtonClass}
                    title="Generate"
                  >
                    <Wand2 size={15} />
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-1">At least 8 characters with letters and digits.</p>
              </div>
            )}
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <label className={labelClass}>Roles *</label>
              {selfEditing && (
                <span className="text-xs text-amber-600 dark:text-amber-400">You cannot change your own roles</span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {roles.map((role) => {
                const checked = form.roleIds.includes(role.id);
                const assignable = canAssignRole(role) && !selfEditing;
                return (
                  <label
                    key={role.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition ${
                      checked
                        ? 'border-indigo-400 bg-indigo-50/60 dark:bg-indigo-500/10 dark:border-indigo-500/50'
                        : 'border-slate-200 dark:border-slate-700'
                    } ${assignable ? 'cursor-pointer hover:border-indigo-300' : 'opacity-60 cursor-not-allowed'}`}
                    title={assignable ? undefined : 'You can only assign roles whose permissions you hold'}
                  >
                    <input
                      type="checkbox"
                      className="mt-1 accent-indigo-600"
                      checked={checked}
                      disabled={!assignable}
                      onChange={() => toggleRole(role.id)}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        {role.code === 'SUPER_ADMIN' && <ShieldCheck size={14} className="text-amber-500" />}
                        {role.name}
                      </p>
                      {role.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{role.description}</p>
                      )}
                      <p className="text-[10px] text-slate-400 mt-0.5">{role.permissions.length} permissions</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </Modal>
      )}

      {/* Reset password */}
      {resetTarget && (
        <Modal
          title="Reset password"
          subtitle={`${resetTarget.fullName} · ${resetTarget.phone}`}
          onClose={() => setResetTarget(null)}
          size="md"
          footer={
            <>
              <button onClick={() => setResetTarget(null)} className={secondaryButtonClass}>
                Cancel
              </button>
              <button onClick={handleResetPassword} disabled={saving} className={primaryButtonClass}>
                {saving ? 'Resetting...' : 'Reset password'}
              </button>
            </>
          }
        >
          <label className={labelClass}>New temporary password</label>
          <div className="flex gap-2">
            <input
              className={`${inputClass} font-mono`}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
            />
            <button type="button" onClick={() => setResetPassword(generatePassword())} className={secondaryButtonClass}>
              <Wand2 size={15} />
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
            The user is signed out everywhere and must choose a new password at the next sign-in. Share this temporary
            password through a secure channel.
          </p>
        </Modal>
      )}

      {/* Confirm activate / deactivate / delete */}
      {confirm && (
        <Modal
          title={
            confirm.type === 'delete'
              ? 'Delete admin user?'
              : confirm.user.enabled
              ? 'Deactivate admin user?'
              : 'Activate admin user?'
          }
          tone={confirm.type === 'delete' || confirm.user.enabled ? 'danger' : 'brand'}
          onClose={() => setConfirm(null)}
          size="md"
          footer={
            <>
              <button onClick={() => setConfirm(null)} className={secondaryButtonClass}>
                Cancel
              </button>
              <button
                onClick={handleConfirm}
                disabled={saving}
                className={confirm.type === 'delete' || confirm.user.enabled ? dangerButtonClass : primaryButtonClass}
              >
                {saving
                  ? 'Working...'
                  : confirm.type === 'delete'
                  ? 'Delete'
                  : confirm.user.enabled
                  ? 'Deactivate'
                  : 'Activate'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">{confirm.user.fullName}</strong> ({confirm.user.phone}){' '}
            {confirm.type === 'delete'
              ? 'will permanently lose access to the admin portal. Prefer deactivation if you may need the account again; the audit trail is kept either way.'
              : confirm.user.enabled
              ? 'will be signed out immediately and will not be able to sign in until reactivated.'
              : 'will be able to sign in again with their current password.'}
          </p>
        </Modal>
      )}
    </div>
  );
}

function IconButton({
  title,
  onClick,
  children,
  tone = 'brand',
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
  tone?: 'brand' | 'danger' | 'warn' | 'ok';
}) {
  const tones = {
    brand: 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10',
    danger: 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10',
    warn: 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10',
    ok: 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10',
  };
  return (
    <button onClick={onClick} title={title} aria-label={title} className={`p-2 rounded-lg transition ${tones[tone]}`}>
      {children}
    </button>
  );
}
