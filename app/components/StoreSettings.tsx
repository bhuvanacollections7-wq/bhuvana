"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { AtSign, RotateCcw, Save, Store, Check, Phone, Mail, MapPin, QrCode, Palette, Upload, ImageOff, Receipt, KeyRound, Bell, Volume2, MessageCircle } from 'lucide-react';
import {
  BRAND_ADDRESS,
  BRAND_EMAIL,
  BRAND_EN,
  BRAND_INSTAGRAM,
  BRAND_LOGO,
  BRAND_OWNER_NAME,
  BRAND_PHONE_DISPLAY,
  BRAND_SUBTITLE,
  DEFAULT_SHOP_PROFILE,
  toInstagramLink,
  applyShopProfile,
  profileFromSettings,
  DEFAULT_UPI_MESSAGE,
} from '@/lib/brand';
import { buildPayPageLink, fillUpiMessage, isValidUpiId, siteBaseUrl } from '@/lib/upi';
import {
  DEFAULT_CARD_COLOR,
  THEME_PRESETS,
  applyShopTheme,
  normalizeHex,
  readCachedCardColor,
  themePalette,
} from '@/lib/shopTheme';

const DEFAULT_LOGO_URL = '/logo.png';

/** Shrinks an uploaded logo (max 512 px) and returns it as a data URL to store with the shop profile. */
const resizeLogo = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not a supported image'));
      img.onload = () => {
        const max = 512;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Could not process the image'));
        ctx.drawImage(img, 0, 0, w, h);
        let url = canvas.toDataURL('image/png'); // keeps transparent backgrounds
        if (url.length > 600_000) url = canvas.toDataURL('image/jpeg', 0.88); // big photos: smaller JPEG
        resolve(url);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
import { changePasscode, fetchStoreSettings, saveStoreSettings } from '@/app/pos/actions';
import UpiQrCard from '@/app/components/UpiQrCard';

type FormState = {
  logoUrl: string;
  ownerName: string;
  name: string;
  businessType: string;
  phone: string;
  shopContact: string;
  email: string;
  address: string;
  instagramId: string;
  cardColor: string;
  upiId: string;
  upiPayeeName: string;
  gpayNumber: string;
  upiMessage: string;
  upiQrMinutes: string;
  billType: 'gst' | 'non_gst';
  taxMode: 'inclusive' | 'exclusive';
  gstRate: string;
  lowStockAlarm: boolean;
  alarmSound: boolean;
};

const toForm = (settings: any): FormState => ({
  logoUrl: settings?.logo_url || settings?.logoUrl || BRAND_LOGO || DEFAULT_LOGO_URL,
  ownerName: settings?.owner_name || settings?.ownerName || DEFAULT_SHOP_PROFILE.ownerName,
  name: settings?.name || DEFAULT_SHOP_PROFILE.name,
  businessType: settings?.business_type || settings?.businessType || DEFAULT_SHOP_PROFILE.businessType,
  phone: settings?.phone || DEFAULT_SHOP_PROFILE.phone,
  shopContact: settings?.shop_contact || settings?.shopContact || DEFAULT_SHOP_PROFILE.shopContact,
  email: settings?.email || DEFAULT_SHOP_PROFILE.email,
  address: settings?.address || DEFAULT_SHOP_PROFILE.address,
  instagramId: settings?.instagram_id || settings?.instagramId || DEFAULT_SHOP_PROFILE.instagramId,
  cardColor: normalizeHex(settings?.card_color || settings?.cardColor || '') || DEFAULT_CARD_COLOR,
  upiId: settings?.upi_id ?? DEFAULT_SHOP_PROFILE.upiId,
  upiPayeeName: settings?.upi_payee_name ?? DEFAULT_SHOP_PROFILE.upiPayeeName,
  gpayNumber: settings?.gpay_number ?? DEFAULT_SHOP_PROFILE.gpayNumber,
  upiMessage: settings?.upi_message || DEFAULT_UPI_MESSAGE,
  upiQrMinutes: String(settings?.upi_qr_minutes ?? DEFAULT_SHOP_PROFILE.upiQrMinutes),
  billType: settings?.bill_type === 'non_gst' ? 'non_gst' : settings?.bill_type === 'gst' ? 'gst' : DEFAULT_SHOP_PROFILE.billType,
  taxMode: settings?.tax_mode === 'exclusive' ? 'exclusive' : settings?.tax_mode === 'inclusive' ? 'inclusive' : DEFAULT_SHOP_PROFILE.taxMode,
  gstRate: String(settings?.gst_rate != null ? Number(settings.gst_rate) : DEFAULT_SHOP_PROFILE.gstRate),
  lowStockAlarm: settings?.low_stock_alarm ?? DEFAULT_SHOP_PROFILE.lowStockAlarm,
  alarmSound: settings?.alarm_sound ?? DEFAULT_SHOP_PROFILE.alarmSound,
});

const digitsOf = (value: string) => value.replace(/\D/g, '');

const SectionTitle = ({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) => (
  <div className="mb-4 flex items-start gap-2.5">
    <span className="mt-0.5 text-brand">{icon}</span>
    <div>
      <h3 className="text-base sm:text-lg font-bold text-[#111111]">{title}</h3>
      {hint && <p className="text-xs font-medium text-gray-500">{hint}</p>}
    </div>
  </div>
);

const Field = ({ label, children, error }: { label: string; children: React.ReactNode; error?: string }) => (
  <label className="block">
    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-800">{label}</span>
    {children}
    {error && <span className="mt-1 block text-xs font-bold text-red-600">{error}</span>}
  </label>
);

export default function StoreSettings() {
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(() => toForm(null));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [logoError, setLogoError] = useState('');
  const [pcRole, setPcRole] = useState<'staff' | 'admin'>('staff');
  const [pcCurrent, setPcCurrent] = useState('');
  const [pcNew, setPcNew] = useState('');
  const [pcAgain, setPcAgain] = useState('');
  const [pcBusy, setPcBusy] = useState(false);
  const [pcMsg, setPcMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submitPasscode = async () => {
    setPcMsg(null);
    if (!pcCurrent.trim()) return setPcMsg({ ok: false, text: 'Enter the current admin passcode.' });
    if (pcNew.length < 4 || /\s/.test(pcNew)) return setPcMsg({ ok: false, text: 'New passcode: at least 4 characters, no spaces.' });
    if (pcNew !== pcAgain) return setPcMsg({ ok: false, text: 'The two new passcodes do not match.' });
    setPcBusy(true);
    const res = await changePasscode(pcCurrent, pcRole, pcNew);
    setPcBusy(false);
    if (!res.success) return setPcMsg({ ok: false, text: res.error || 'Could not change the passcode.' });
    setPcCurrent('');
    setPcNew('');
    setPcAgain('');
    setPcMsg({ ok: true, text: `${pcRole === 'admin' ? 'Admin' : 'Staff'} passcode changed. Use it from the next sign-in.` });
  };

  const testAlarmSound = () => {
    try {
      const a = new Audio('/alarm-buzzer.wav');
      void a.play();
      setTimeout(() => a.pause(), 2500);
    } catch {
      // ignore audio failures
    }
  };
  const [hexDraft, setHexDraft] = useState(DEFAULT_CARD_COLOR);

  /** Choose a theme colour: previews it across the app now (not remembered until Save). */
  const setThemeColor = (hex: string) => {
    const h = normalizeHex(hex);
    if (!h) return;
    setForm(prev => ({ ...prev, cardColor: h }));
    setHexDraft(h);
    setFeedback(null);
    applyShopTheme(h, false);
  };

  // Keep the hex box in step with the loaded colour, and drop an unsaved preview when leaving.
  useEffect(() => setHexDraft(form.cardColor), [form.cardColor]);
  useEffect(() => () => applyShopTheme(readCachedCardColor(), false), []);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      setLoading(true);
      try {
        const data = await fetchStoreSettings();
        if (isMounted) {
          if (data) {
            setSettings(data);
            setForm(toForm(data));
          }
        }
      } catch (err) {
        console.error('Failed to load store settings:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  const instagramLink = useMemo(() => toInstagramLink(form.instagramId), [form.instagramId]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: undefined }));
    setFeedback(null);
  };

  const handleReset = () => {
    setForm(toForm(settings));
    applyShopTheme(toForm(settings).cardColor, false);
    setErrors({});
    setFeedback(null);
  };

  const validate = (): boolean => {
    const errs: Partial<Record<keyof FormState, string>> = {};
    if (!form.ownerName.trim()) errs.ownerName = 'Full name is required';
    if (!form.name.trim()) errs.name = 'Shop name is required';

    const pDigits = digitsOf(form.phone);
    if (!pDigits) errs.phone = 'Phone number is required';
    else if (pDigits.length < 10 || pDigits.length > 15) errs.phone = 'Enter a valid 10-digit phone number';

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address';
    }

    if (!form.address.trim()) errs.address = 'Shop address is required';

    const qrMin = Number(form.upiQrMinutes);
    if (!Number.isInteger(qrMin) || qrMin < 1 || qrMin > 60) errs.upiQrMinutes = 'Enter 1 to 60 minutes';
    const gst = Number(form.gstRate);
    if (form.billType === 'gst' && (!Number.isFinite(gst) || gst <= 0 || gst > 28)) errs.gstRate = 'Enter a GST rate between 0.1 and 28';

    if (form.upiId.trim() && !isValidUpiId(form.upiId)) errs.upiId = 'Enter a valid UPI ID, e.g. 6383950458@okaxis';
    const gDigits = digitsOf(form.gpayNumber);
    if (gDigits && (gDigits.length < 10 || gDigits.length > 15)) errs.gpayNumber = 'Enter a valid 10-digit number';

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      setFeedback({ type: 'error', message: 'Please fix the highlighted fields' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await saveStoreSettings({
        name: form.name,
        ownerName: form.ownerName,
        businessType: form.businessType,
        phone: form.phone,
        shopContact: form.shopContact,
        email: form.email,
        address: form.address,
        instagramId: form.instagramId,
        logoUrl: form.logoUrl || DEFAULT_LOGO_URL,
        cardColor: form.cardColor,
        upiId: form.upiId,
        upiPayeeName: form.upiPayeeName,
        gpayNumber: form.gpayNumber,
        upiMessage: form.upiMessage,
        upiQrMinutes: Number(form.upiQrMinutes) || 2,
        billType: form.billType,
        taxMode: form.taxMode,
        gstRate: Number(form.gstRate) || 0,
        lowStockAlarm: form.lowStockAlarm,
        alarmSound: form.alarmSound,
      });

      if (res.success) {
        const logoChanged = (form.logoUrl || DEFAULT_LOGO_URL) !== BRAND_LOGO;
        applyShopProfile(profileFromSettings({ ...form, logoUrl: form.logoUrl || DEFAULT_LOGO_URL }));
        applyShopTheme(form.cardColor);
        setSettings((prev: any) => ({ ...(prev || {}), card_color: form.cardColor, logo_url: form.logoUrl }));
        setFeedback({ type: 'success', message: 'Store profile saved successfully!' });
        // The logo appears in many places; reload once so every screen picks up the new one.
        if (logoChanged) setTimeout(() => window.location.reload(), 900);
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: 'error', message: res.error || 'Failed to save store settings' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Error saving settings' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2.5 text-[26px] font-black text-[#111111] tracking-tight leading-tight">
            <span className="w-1.5 h-7 rounded-full bg-brand flex-shrink-0 inline-block" />
            <span>Store Settings</span>
          </h2>
          <p className="text-sm font-medium text-gray-600 leading-snug">
            Shop profile used across invoices, receipts, and the app header.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-50"
          >
            <RotateCcw size={14} />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-5 py-2 text-xs sm:text-sm font-bold text-white shadow-md transition-all hover:brightness-95 active:scale-95 disabled:opacity-50"
          >
            <Save size={14} />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-bold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? <Check size={18} /> : null}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* SHOP PROFILE */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <SectionTitle icon={<Store size={18} />} title="Shop Profile" hint="Brand emblem, owner, and business title" />
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 p-3.5 bg-gray-50/80 rounded-2xl border border-gray-100">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#FDF1E6] ring-1 ring-[#B8893E]/40 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={form.logoUrl || DEFAULT_LOGO_URL} alt={`${form.name || 'Shop'} logo`} className="block h-full w-full object-contain p-1.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-900">Company Logo</p>
                <p className="text-xs font-medium text-gray-500">
                  Shown on the app, receipts, invoices, coupons and payment pages. PNG or JPG; resized automatically.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-dark">
                    <Upload size={13} /> Upload logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        if (file.size > 8 * 1024 * 1024) {
                          setLogoError('Please choose an image smaller than 8 MB');
                          return;
                        }
                        try {
                          setLogoError('');
                          set('logoUrl', await resizeLogo(file));
                        } catch (err: any) {
                          setLogoError(err?.message || 'Could not use that image');
                        }
                      }}
                    />
                  </label>
                  {form.logoUrl && form.logoUrl !== DEFAULT_LOGO_URL && (
                    <button
                      type="button"
                      onClick={() => set('logoUrl', DEFAULT_LOGO_URL)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-50"
                    >
                      <ImageOff size={13} /> Use default logo
                    </button>
                  )}
                </div>
                {logoError && <p className="mt-1.5 text-xs font-bold text-red-600">{logoError}</p>}
                {form.logoUrl !== (settings?.logo_url || BRAND_LOGO) && (
                  <p className="mt-1.5 text-[11px] font-semibold text-amber-700">New logo: click Save Settings to apply it.</p>
                )}
              </div>
            </div>

            <Field label="Full Name / Proprietor" error={errors.ownerName}>
              <input
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25"
                value={form.ownerName}
                onChange={e => set('ownerName', e.target.value)}
                placeholder="Owner full name"
              />
            </Field>

            <Field label="Shop Name" error={errors.name}>
              <input
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25"
                value={form.name}
                onChange={e => set('name', e.target.value)}
                placeholder="Bhuvana Bridal and Covering"
              />
            </Field>

            <Field label="Business Type / Tagline">
              <input
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25"
                value={form.businessType}
                onChange={e => set('businessType', e.target.value)}
                placeholder="e.g. Bridal Wear & Covering"
              />
            </Field>
          </div>
        </div>

        {/* CONTACT DETAILS */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <SectionTitle icon={<Phone size={18} />} title="Contact Details" hint="Phone, email and Instagram shown on bills and messages" />
          <div className="space-y-4">
            <Field label="Primary Phone Number" error={errors.phone}>
              <input
                type="tel"
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25"
                value={form.phone}
                onChange={e => set('phone', e.target.value)}
                placeholder="63839 50458"
              />
            </Field>

            <Field label="Secondary / Shop Contact Number">
              <input
                type="tel"
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25"
                value={form.shopContact}
                onChange={e => set('shopContact', e.target.value)}
                placeholder="63839 50458"
              />
            </Field>

            <Field label="Email Address" error={errors.email}>
              <input
                type="email"
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25"
                value={form.email}
                onChange={e => set('email', e.target.value)}
                placeholder="bhuvanabridalandcovering@gmail.com"
              />
            </Field>

            <Field label="Instagram ID">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                  <AtSign size={16} />
                </span>
                <input
                  className="w-full pl-9 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25"
                  value={form.instagramId}
                  onChange={e => set('instagramId', e.target.value)}
                  placeholder="bhuvana_bridal_covering"
                />
              </div>
            </Field>

            {form.instagramId.trim() && (
              <a
                href={instagramLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline"
              >
                <span>Visit Instagram Profile: {instagramLink}</span>
              </a>
            )}
          </div>
        </div>

        {/* SHOP ADDRESS */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <SectionTitle icon={<MapPin size={18} />} title="Shop Address" hint="Printed on invoices, receipts, coupons and WhatsApp messages" />
          <div className="space-y-4">
            <Field label="Shop Address" error={errors.address}>
              <textarea
                rows={2}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25"
                value={form.address}
                onChange={e => set('address', e.target.value)}
                placeholder="Ground floor, No. 8/24, Indhira Gandhi Road, Pallavaram"
              />
            </Field>
          </div>
        </div>

        {/* COLOUR THEME */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <SectionTitle
            icon={<Palette size={18} />}
            title="Preferred Colour Theme"
            hint="Buttons, sidebar, headers and highlights across the app, coupons and payment pages"
          />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div>
              <div className="flex flex-wrap gap-2.5">
                {THEME_PRESETS.map(t => {
                  const active = form.cardColor === t.hex;
                  return (
                    <button
                      key={t.hex}
                      type="button"
                      onClick={() => setThemeColor(t.hex)}
                      title={t.name}
                      className={`flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-xs font-bold transition-all ${
                        active ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      <span className="h-6 w-6 rounded-full ring-2 ring-white shadow" style={{ background: t.hex }} />
                      {t.name}
                      {active && <Check size={13} />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-800">Custom colour</span>
                <input
                  type="color"
                  value={form.cardColor}
                  onChange={e => setThemeColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded-lg border border-gray-200 bg-white p-0.5"
                  aria-label="Pick a custom colour"
                />
                <input
                  value={hexDraft}
                  onChange={e => {
                    setHexDraft(e.target.value);
                    const h = normalizeHex(e.target.value);
                    if (h) setThemeColor(h);
                  }}
                  className="w-28 rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm uppercase outline-none focus:border-brand"
                  placeholder="#A4164E"
                  spellCheck={false}
                />
                {form.cardColor !== DEFAULT_CARD_COLOR && (
                  <button type="button" onClick={() => setThemeColor(DEFAULT_CARD_COLOR)} className="text-xs font-bold text-brand hover:underline">
                    Reset to logo ruby
                  </button>
                )}
              </div>
              <p className="mt-3 text-[11px] font-medium text-gray-500">
                The app previews the colour as you pick it. Click <b>Save Settings</b> to keep it; leaving without saving goes back to the saved colour.
              </p>
            </div>

            {/* Live preview */}
            <div className="overflow-hidden rounded-2xl border border-gray-200 shadow-sm">
              <div className="bg-gradient-to-r from-brand to-brand-deep px-4 py-3 font-serif text-base font-semibold text-white">
                {form.name || 'Your Shop'}
              </div>
              <div className="space-y-2.5 bg-brand-tint p-4">
                <div className="flex gap-2">
                  {(['brand', 'dark', 'deep', 'tint', 'soft'] as const).map(k => (
                    <span
                      key={k}
                      title={k}
                      className="h-7 flex-1 rounded-md ring-1 ring-black/10"
                      style={{ background: themePalette(form.cardColor)[k] }}
                    />
                  ))}
                </div>
                <button type="button" className="w-full rounded-lg bg-brand py-2 text-xs font-bold text-white">Primary button</button>
                <p className="rounded-lg bg-brand-soft px-3 py-2 text-xs font-semibold text-brand-dark">Highlight · ₹2,500</p>
              </div>
            </div>
          </div>
        </div>

        {/* BILLING DEFAULTS */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <SectionTitle icon={<Receipt size={18} />} title="Billing Defaults" hint="Every new bill starts with these. Staff can still change them on a single bill." />
          <div className="space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-800">Bill type</span>
              <div className="grid grid-cols-2 gap-1 rounded-full border border-gray-200 bg-gray-50 p-1">
                {([['non_gst', 'Non-GST bill'], ['gst', 'GST invoice']] as const).map(([v, label]) => (
                  <button key={v} type="button" onClick={() => set('billType', v)}
                    className={`rounded-full py-2 text-xs font-bold uppercase tracking-wider transition-colors ${form.billType === v ? 'bg-brand text-white shadow-sm' : 'text-gray-700 hover:bg-white'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className={form.billType === 'gst' ? '' : 'pointer-events-none opacity-40'}>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-800">GST is</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1">
                {([['exclusive', 'Exclusive (+GST)'], ['inclusive', 'Inclusive (tax incl.)']] as const).map(([v, label]) => (
                  <button key={v} type="button" onClick={() => set('taxMode', v)}
                    className={`rounded-lg py-2 text-xs font-bold uppercase tracking-wider transition-colors ${form.taxMode === v ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-700 hover:bg-white'}`}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-gray-500">
                {form.taxMode === 'inclusive' ? 'Prices already include GST; the bill shows the tax inside the price.' : 'GST is added on top of the item prices.'}
              </p>
            </div>
            <div className={form.billType === 'gst' ? '' : 'pointer-events-none opacity-40'}>
              <Field label="GST rate (%)" error={errors.gstRate}>
                <input type="number" min="0" max="28" step="0.5" className={"w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25 max-w-[140px]"}
                  value={form.gstRate} onChange={e => set('gstRate', e.target.value)} />
              </Field>
              <p className="mt-1 text-[11px] text-gray-500">Split equally into CGST and SGST on the bill.</p>
            </div>
          </div>
        </div>

        {/* INVENTORY STOCK ALERT */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <SectionTitle icon={<Bell size={18} />} title="Inventory Stock Alert" hint="Each product's limit is its Low Stock Alert number in Inventory. Products without one never alert." />
          <div className="space-y-3">
            {([
              ['lowStockAlarm', 'Low-stock alarm', 'A pop-up on every screen when a product is at or below its alert limit. Acknowledging it keeps it quiet until another product runs low.'],
              ['alarmSound', 'Alarm sound', 'Beeps until someone acknowledges the alarm.'],
            ] as const).map(([key, title, text]) => {
              const on = form[key];
              const disabled = key === 'alarmSound' && !form.lowStockAlarm;
              return (
                <button key={key} type="button" role="switch" aria-checked={on} disabled={disabled}
                  onClick={() => set(key, !on)}
                  className={`flex w-full items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-brand-tint px-4 py-3.5 text-left ${disabled ? 'opacity-50' : ''}`}>
                  <span>
                    <span className="block text-sm font-bold text-black">{title}</span>
                    <span className="block text-xs font-medium text-gray-600">{text}</span>
                  </span>
                  <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on && !disabled ? 'bg-brand' : 'bg-gray-300'}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on && !disabled ? 'left-[22px]' : 'left-0.5'}`} />
                  </span>
                </button>
              );
            })}
            <button type="button" onClick={testAlarmSound}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-800 hover:bg-gray-50">
              <Volume2 size={14} /> Test sound
            </button>
            <p className="rounded-xl border border-dashed border-brand/30 bg-white px-4 py-3 text-[11px] font-medium leading-relaxed text-gray-600">
              <b className="text-brand">Tip:</b> set each product&apos;s limit in <b>Inventory → Add / Edit Product → Low Stock Alert</b>.
              Inventory also shows <b>All · In stock · Low · Out</b> filters so you can see what to reorder.
            </p>
          </div>
        </div>

        {/* UPI PAYMENTS */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <SectionTitle icon={<QrCode size={18} />} title="UPI Payments" hint="Used for the billing QR code and the WhatsApp payment link" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-4">
              <div>
                <Field label="UPI ID" error={errors.upiId}>
                  <input className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25" value={form.upiId} onChange={e => set('upiId', e.target.value.trim())}
                    placeholder="e.g. 6383950458@okaxis" autoCapitalize="none" spellCheck={false} />
                </Field>
                <p className="mt-1 text-[11px] text-gray-500">Where customers&apos; payments arrive. Leave empty to switch UPI QR and payment links off.</p>
              </div>
              <Field label="Payee name">
                <input className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25" value={form.upiPayeeName} onChange={e => set('upiPayeeName', e.target.value)}
                  placeholder={form.name || 'Bhuvana Bridal and Covering'} />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="GPay number (optional)" error={errors.gpayNumber}>
                  <input type="tel" className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25" value={form.gpayNumber} onChange={e => set('gpayNumber', e.target.value)} placeholder="63839 50458" />
                </Field>
                <Field label="QR renews every (minutes)" error={errors.upiQrMinutes}>
                  <input type="number" min="1" max="60" className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25" value={form.upiQrMinutes} onChange={e => set('upiQrMinutes', e.target.value)} />
                </Field>
              </div>
              <div className="rounded-xl border border-dashed border-brand/30 bg-white px-4 py-3 text-[11px] leading-relaxed text-gray-600">
                <p className="mb-1 font-bold text-brand">Customers can pay you three ways</p>
                <p>1. <b>Scan the counter QR</b> in billing (UPI option), for the exact bill amount.</p>
                <p>2. <b>Tap the WhatsApp payment link</b>, which opens Google Pay, PhonePe or Paytm ready to pay.</p>
                <p>3. <b>Pay the GPay number</b> directly, if you add one.</p>
              </div>
            </div>
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-gray-800">Preview</span>
              <p className="mb-2 text-[11px] text-gray-500">How the counter QR will look at billing (a test amount of ₹100).</p>
              <UpiQrCard upiId={form.upiId} payee={form.upiPayeeName || form.name} gpayNumber={form.gpayNumber} amount={100} minutes={Number(form.upiQrMinutes) || 2} />
            </div>
          </div>
        </div>

        {/* WHATSAPP PAYMENT MESSAGE */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <SectionTitle icon={<MessageCircle size={18} />} title="WhatsApp Payment Message" hint="Sent with Send payment link on WhatsApp in billing" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Field label="Message">
              <textarea rows={9} className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25" value={form.upiMessage} onChange={e => set('upiMessage', e.target.value)} />
              <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-gray-500">
                <span>Use <b>{'{name}'}</b>, <b>{'{amount}'}</b>, <b>{'{shop}'}</b>, <b>{'{link}'}</b>, <b>{'{upi}'}</b>, <b>{'{gpay}'}</b>, <b>{'{bill}'}</b>.</span>
                <button type="button" onClick={() => set('upiMessage', DEFAULT_UPI_MESSAGE)} className="font-bold text-brand hover:underline">Reset to default</button>
              </span>
            </Field>
            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-800">Preview</span>
              <div className="whitespace-pre-wrap break-words rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-gray-900">
                {fillUpiMessage(form.upiMessage, {
                  name: 'Priya',
                  amount: 2500,
                  shop: form.name,
                  upiId: form.upiId,
                  gpayNumber: form.gpayNumber,
                  link: form.upiId.trim() && isValidUpiId(form.upiId)
                    ? buildPayPageLink(siteBaseUrl() || 'https://your-site', { amount: 2500, name: 'Priya', note: 'P05W8CVE0' })
                    : '(add your UPI ID)',
                  bill: 'INV-0001',
                })}
              </div>
            </div>
          </div>
        </div>

        {/* PASSCODES */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <SectionTitle icon={<KeyRound size={18} />} title="Passcodes" hint="Change the passcode admin or staff use to sign in. Confirm with the current admin passcode. People already signed in stay signed in." />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
            <div className="lg:col-span-4">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-800">Change the passcode for</span>
              <div className="grid max-w-lg grid-cols-2 gap-2">
                {([['staff', 'Staff (billing only)'], ['admin', 'Admin (full access)']] as const).map(([v, label]) => (
                  <button key={v} type="button" onClick={() => { setPcRole(v); setPcMsg(null); }}
                    className={`rounded-xl border py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${pcRole === v ? 'border-brand bg-brand-soft text-brand' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Current admin passcode *">
              <input type="password" autoComplete="current-password" className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25" value={pcCurrent} onChange={e => setPcCurrent(e.target.value)} />
            </Field>
            <Field label={`New ${pcRole} passcode *`}>
              <input type="password" autoComplete="new-password" className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25" value={pcNew} onChange={e => setPcNew(e.target.value)} />
            </Field>
            <Field label="Type it again *">
              <input type="password" autoComplete="new-password" className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-black outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/25" value={pcAgain} onChange={e => setPcAgain(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void submitPasscode(); }} />
            </Field>
            <div className="flex items-end">
              <button type="button" onClick={() => void submitPasscode()} disabled={pcBusy}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-brand-dark disabled:opacity-50">
                <KeyRound size={14} /> {pcBusy ? 'Changing…' : `Change ${pcRole} passcode`}
              </button>
            </div>
            <p className="text-[11px] text-gray-500 lg:col-span-4">
              At least 4 characters, no spaces.
              {pcMsg && <span className={`ml-2 font-bold ${pcMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{pcMsg.text}</span>}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
