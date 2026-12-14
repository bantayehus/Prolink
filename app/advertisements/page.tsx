'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Megaphone, Plus, RefreshCw, Pencil, Trash2, Pause, Play, ImagePlus, CalendarClock, ExternalLink, X,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { format } from 'date-fns';
import { Advertisement, AdvertisementInput, apiClient, errorMessage } from '@/lib/api';
import { PERMISSIONS } from '@/lib/permissions';
import { Can } from '@/components/Can';
import {
  Modal, inputClass, labelClass, primaryButtonClass, secondaryButtonClass, dangerButtonClass,
} from '@/components/Modal';

const DEFAULT_COLOR = '#0F766E';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface FormState {
  title: string;
  subtitle: string;
  ctaLabel: string;
  linkUrl: string;
  targetCategory: string;
  backgroundColor: string;
  displayOrder: number;
  active: boolean;
  startsAt: string;
  endsAt: string;
}

const EMPTY_FORM: FormState = {
  title: '',
  subtitle: '',
  ctaLabel: '',
  linkUrl: '',
  targetCategory: '',
  backgroundColor: DEFAULT_COLOR,
  displayOrder: 0,
  active: true,
  startsAt: '',
  endsAt: '',
};

/** "2026-12-14T09:00:00" -> "2026-12-14T09:00" for <input type="datetime-local">. */
function toInputDate(value: string | null) {
  return value ? value.slice(0, 16) : '';
}

function when(value: string | null) {
  if (!value) return null;
  try {
    return format(new Date(value), 'MMM d, yyyy HH:mm');
  } catch {
    return value;
  }
}

function statusOf(ad: Advertisement): { label: string; style: string } {
  if (ad.live) return { label: 'Live in app', style: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' };
  if (!ad.active) return { label: 'Paused', style: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  if (ad.endsAt && new Date(ad.endsAt) < new Date()) return { label: 'Ended', style: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' };
  return { label: 'Scheduled', style: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' };
}

export default function AdvertisementsPage() {
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [images, setImages] = useState<Record<number, string>>({});
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  const [editing, setEditing] = useState<Advertisement | 'new' | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Advertisement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getAdvertisements()
      .then(async (list) => {
        if (cancelled) return;
        setAds(list);
        const entries = await Promise.all(
          list.filter((a) => a.hasImage).map(async (a) => [a.id, await apiClient.getAdvertisementImage(a.id)] as const)
        );
        if (cancelled) return;
        setImages((old) => {
          Object.values(old).forEach((url) => URL.revokeObjectURL(url));
          return Object.fromEntries(entries.filter(([, url]) => url)) as Record<number, string>;
        });
      })
      .catch((e: unknown) => !cancelled && toast.error(errorMessage(e, 'Failed to load advertisements')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(() => {
    apiClient
      .getCategories()
      .then((list: { name: string }[]) => setCategories(list.map((c) => c.name)))
      .catch(() => setCategories([]));
  }, []);

  const refresh = () => {
    setLoading(true);
    setReload((k) => k + 1);
  };

  const openNew = () => {
    setEditing('new');
    setForm({ ...EMPTY_FORM, displayOrder: ads.length });
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(false);
  };

  const openEdit = (ad: Advertisement) => {
    setEditing(ad);
    setForm({
      title: ad.title,
      subtitle: ad.subtitle ?? '',
      ctaLabel: ad.ctaLabel ?? '',
      linkUrl: ad.linkUrl ?? '',
      targetCategory: ad.targetCategory ?? '',
      backgroundColor: ad.backgroundColor ?? DEFAULT_COLOR,
      displayOrder: ad.displayOrder,
      active: ad.active,
      startsAt: toInputDate(ad.startsAt),
      endsAt: toInputDate(ad.endsAt),
    });
    setImageFile(null);
    setImagePreview(images[ad.id] ?? null);
    setRemoveImage(false);
  };

  const closeEditor = () => {
    if (imageFile && imagePreview) URL.revokeObjectURL(imagePreview);
    setEditing(null);
  };

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Use a JPG, PNG or WEBP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image must be 5 MB or smaller.');
      return;
    }
    if (imageFile && imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setRemoveImage(false);
  };

  const save = async () => {
    if (!form.title.trim()) {
      toast.error('Give the banner a title.');
      return;
    }
    if (form.linkUrl && !/^https:\/\/\S+$/i.test(form.linkUrl.trim())) {
      toast.error('The link must start with https://');
      return;
    }
    if (form.startsAt && form.endsAt && form.endsAt <= form.startsAt) {
      toast.error('The end date must be after the start date.');
      return;
    }
    const input: AdvertisementInput = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      ctaLabel: form.ctaLabel.trim(),
      linkUrl: form.linkUrl.trim(),
      targetCategory: form.targetCategory,
      backgroundColor: form.backgroundColor,
      displayOrder: Number(form.displayOrder) || 0,
      active: form.active,
      startsAt: form.startsAt,
      endsAt: form.endsAt,
    };
    setSaving(true);
    try {
      if (editing === 'new') {
        await apiClient.createAdvertisement(input, imageFile);
        toast.success(form.active ? 'Banner published to the app' : 'Banner saved as paused');
      } else if (editing) {
        await apiClient.updateAdvertisement(editing.id, input, imageFile, removeImage);
        toast.success('Banner updated');
      }
      closeEditor();
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not save the banner'));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (ad: Advertisement) => {
    try {
      await apiClient.setAdvertisementActive(ad.id, !ad.active);
      toast.success(ad.active ? 'Banner paused' : 'Banner published');
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not change the banner'));
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await apiClient.deleteAdvertisement(deleting.id);
      toast.success('Banner deleted');
      setDeleting(null);
      refresh();
    } catch (e: unknown) {
      toast.error(errorMessage(e, 'Could not delete the banner'));
    }
  };

  const liveCount = ads.filter((a) => a.live).length;
  const previewImage = removeImage ? null : imagePreview;

  return (
    <div className="min-h-screen bg-transparent">
      <Toaster position="top-right" />

      <div className="border-b border-slate-200 dark:border-slate-800 px-6 lg:px-8 py-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Advertisements</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              Banners in the app&apos;s home-screen carousel · {liveCount} live now (the app shows up to 10, lowest order first)
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={refresh} className={secondaryButtonClass}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Can permission={PERMISSIONS.AD_MANAGE}>
              <button onClick={openNew} className={primaryButtonClass}>
                <Plus size={16} /> New banner
              </button>
            </Can>
          </div>
        </div>
      </div>

      <div className="p-6 lg:p-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full" />
            <p className="text-slate-500 dark:text-slate-400">Loading banners...</p>
          </div>
        ) : ads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
            <Megaphone size={44} className="text-slate-300 dark:text-slate-600" />
            <p className="text-slate-500 dark:text-slate-400 font-medium">No banners yet</p>
            <p className="text-sm text-slate-400">Create one to show promotions on the app&apos;s home screen.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {ads.map((ad) => {
              const status = statusOf(ad);
              return (
                <div key={ad.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm flex flex-col">
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40">
                    <BannerPreview
                      title={ad.title}
                      subtitle={ad.subtitle}
                      cta={ad.ctaLabel}
                      color={ad.backgroundColor ?? DEFAULT_COLOR}
                      image={images[ad.id] ?? null}
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col gap-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${status.style}`}>{status.label}</span>
                      <span className="text-xs text-slate-400">Order {ad.displayOrder}</span>
                    </div>
                    {(ad.startsAt || ad.endsAt) && (
                      <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <CalendarClock size={13} />
                        {when(ad.startsAt) ?? 'Now'} → {when(ad.endsAt) ?? 'no end'}
                      </p>
                    )}
                    {ad.targetCategory && <p className="text-xs text-slate-500 dark:text-slate-400">Opens category: {ad.targetCategory}</p>}
                    {ad.linkUrl && (
                      <a href={ad.linkUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-300 truncate hover:underline">
                        <ExternalLink size={12} /> {ad.linkUrl}
                      </a>
                    )}
                    <Can permission={PERMISSIONS.AD_MANAGE}>
                      <div className="mt-auto pt-3 flex gap-2">
                        <button onClick={() => openEdit(ad)} className={`${secondaryButtonClass} flex-1`}>
                          <Pencil size={14} /> Edit
                        </button>
                        <button onClick={() => toggle(ad)} className={`${secondaryButtonClass} flex-1`}>
                          {ad.active ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Publish</>}
                        </button>
                        <button onClick={() => setDeleting(ad)} className={secondaryButtonClass} aria-label="Delete banner">
                          <Trash2 size={14} className="text-rose-500" />
                        </button>
                      </div>
                    </Can>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editing && (
        <Modal
          title={editing === 'new' ? 'New banner' : 'Edit banner'}
          subtitle="Shown in the carousel under “Hello” on the app's home screen"
          onClose={closeEditor}
          size="3xl"
          footer={
            <>
              <button onClick={closeEditor} className={secondaryButtonClass} disabled={saving}>Cancel</button>
              <button onClick={save} className={primaryButtonClass} disabled={saving}>
                {saving ? 'Saving...' : editing === 'new' ? 'Create banner' : 'Save changes'}
              </button>
            </>
          }
        >
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <Field label="Title *" hint={`${form.title.length}/80`}>
                <input className={inputClass} maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="20% off home cleaning" />
              </Field>
              <Field label="Subtitle" hint={`${form.subtitle.length}/160`}>
                <input className={inputClass} maxLength={160} value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="Verified cleaners near you, this week only" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Button text">
                  <input className={inputClass} maxLength={30} value={form.ctaLabel} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })} placeholder="Book now" />
                </Field>
                <Field label="Background colour">
                  <div className="flex gap-2">
                    <input type="color" value={form.backgroundColor} onChange={(e) => setForm({ ...form, backgroundColor: e.target.value.toUpperCase() })} className="h-[42px] w-12 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer" aria-label="Pick background colour" />
                    <input className={inputClass} value={form.backgroundColor} onChange={(e) => setForm({ ...form, backgroundColor: e.target.value })} />
                  </div>
                </Field>
              </div>
              <Field label="When tapped, open category">
                <select className={inputClass} value={form.targetCategory} onChange={(e) => setForm({ ...form, targetCategory: e.target.value })}>
                  <option value="">— Nothing / use link below —</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="…or open a web link (https://)">
                <input className={inputClass} value={form.linkUrl} onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} placeholder="https://example.com/offer" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Starts (optional)">
                  <input type="datetime-local" className={inputClass} value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
                </Field>
                <Field label="Ends (optional)">
                  <input type="datetime-local" className={inputClass} value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3 items-end">
                <Field label="Display order">
                  <input type="number" min={0} className={inputClass} value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} />
                </Field>
                <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pb-2.5 cursor-pointer">
                  <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="w-4 h-4 accent-indigo-600" />
                  Published
                </label>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className={labelClass}>Banner image: a finished design, 1300 × 500 px (2.6 : 1). Title and subtitle appear along the bottom.</p>
                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
                <div className="flex gap-2">
                  <button type="button" onClick={() => fileInput.current?.click()} className={secondaryButtonClass}>
                    <ImagePlus size={15} /> {previewImage ? 'Change image' : 'Upload image'}
                  </button>
                  {previewImage && (
                    <button
                      type="button"
                      onClick={() => {
                        if (imageFile && imagePreview) URL.revokeObjectURL(imagePreview);
                        setImageFile(null);
                        setImagePreview(null);
                        setRemoveImage(true);
                      }}
                      className={secondaryButtonClass}
                    >
                      <X size={15} /> Remove
                    </button>
                  )}
                </div>
              </div>
              <div>
                <p className={labelClass}>Preview in the app</p>
                <div className="rounded-2xl bg-gradient-to-b from-teal-700 to-teal-600 p-4">
                  <p className="text-teal-100 text-xs">Hello 👋</p>
                  <p className="text-white font-bold text-sm mb-3">Customer</p>
                  <BannerPreview
                    title={form.title || 'Banner title'}
                    subtitle={form.subtitle}
                    cta={form.ctaLabel}
                    color={/^#[0-9A-Fa-f]{6}$/.test(form.backgroundColor) ? form.backgroundColor : DEFAULT_COLOR}
                    image={previewImage}
                  />
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {deleting && (
        <Modal
          title="Delete banner?"
          subtitle={deleting.title}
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
            It disappears from the app immediately and its image is removed. To hide it temporarily, use Pause instead.
          </p>
        </Modal>
      )}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex justify-between">
        <span className={labelClass}>{label}</span>
        {hint && <span className="text-xs text-slate-400">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

/**
 * Same as the app's carousel card: an uploaded image is shown exactly as designed;
 * without one, the colour background with title, subtitle and button.
 */
function BannerPreview({ title, subtitle, cta, color, image }: { title: string; subtitle?: string | null; cta?: string | null; color: string; image: string | null }) {
  if (image) {
    return (
      <div className="relative aspect-[2.6/1] rounded-2xl overflow-hidden shadow-md bg-slate-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={title} className="absolute inset-0 w-full h-full object-cover" />
        {(title || subtitle) && (
          <div className="absolute inset-x-0 bottom-0 px-3 pt-5 pb-2 bg-gradient-to-b from-transparent to-black/70 flex items-end gap-2 text-white">
            <div className="min-w-0 flex-1">
              {title && <p className="font-extrabold text-sm truncate">{title}</p>}
              {subtitle && <p className="text-[11px] text-white/90 truncate">{subtitle}</p>}
            </div>
            {cta && <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-white text-slate-900 text-[11px] font-bold">{cta} →</span>}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="relative aspect-[2.6/1] rounded-2xl overflow-hidden shadow-md" style={{ backgroundColor: color }}>
      <div className="absolute -right-8 -top-10 w-36 h-36 rounded-full bg-white/10" />
      <div className="absolute right-10 -bottom-12 w-28 h-28 rounded-full bg-white/[0.07]" />
      <div className="relative h-full p-4 flex flex-col justify-end text-white max-w-[75%]">
        <p className="font-extrabold text-lg leading-tight line-clamp-2">{title}</p>
        {subtitle && <p className="text-xs text-white/85 mt-1 line-clamp-2">{subtitle}</p>}
        {cta && <span className="mt-2 self-start px-3 py-1 rounded-full bg-white text-slate-900 text-xs font-bold">{cta}</span>}
      </div>
    </div>
  );
}
