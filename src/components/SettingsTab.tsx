import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronRight,
  Landmark,
  LogOut,
  Moon,
  Plus,
  QrCode,
  Star,
  Sun,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { useTheme } from '../context/ThemeContext';
import {
  DEFAULT_BUSINESS_NAME,
  formatINR,
  round2,
  UPI_ID_REGEX,
} from '../lib/ledgerMath';
import QRCode from 'qrcode';
import type { BankAccountType } from '../types/ledger';
import { PWAInstallButton } from './PWAInstallButton';

type MoreSection = 'grid' | 'profile' | 'banks' | 'upi' | 'account';

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser canvas is unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsTab: React.FC = () => {
  const {
    user,
    profile,
    qrAsset,
    banks,
    payments,
    effectiveBusinessName,
    updateProfileSettings,
    saveCustomQrAsset,
    removeCustomQrAsset,
    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    logout,
  } = useLedger();
  const { isDark, setTheme } = useTheme();

  const [section, setSection] = useState<MoreSection>('grid');

  // Business & UPI Form State
  const [businessName, setBusinessName] = useState(profile?.businessName ?? '');
  const [upiId, setUpiId] = useState(profile?.upiId ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Live open-amount verification QR (no hardcoded sample amounts)
  const [verifyQrUrl, setVerifyQrUrl] = useState<string | null>(null);

  // Custom Static QR upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [qrNotice, setQrNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New Bank Form State
  const [newBankName, setNewBankName] = useState('');
  const [newBankType, setNewBankType] = useState<BankAccountType>('bank');
  const [newBankHint, setNewBankHint] = useState('');
  const [newBankDefault, setNewBankDefault] = useState(false);
  const [addingBank, setAddingBank] = useState(false);
  const [bankNotice, setBankNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setBusinessName(profile?.businessName ?? '');
    setUpiId(profile?.upiId ?? '');
  }, [profile?.businessName, profile?.upiId]);

  useEffect(() => {
    let active = true;
    const clean = upiId.trim();
    if (clean && UPI_ID_REGEX.test(clean)) {
      const firm = businessName.trim() || DEFAULT_BUSINESS_NAME;
      const uri = `upi://pay?pa=${encodeURIComponent(clean)}&pn=${encodeURIComponent(firm)}&cu=INR`;
      void QRCode.toDataURL(uri, {
        width: 240,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#0F172A', light: '#FFFFFF' },
      }).then((url) => {
        if (active) setVerifyQrUrl(url);
      });
    } else {
      setVerifyQrUrl(null);
    }
    return () => {
      active = false;
    };
  }, [upiId, businessName]);

  const collectedByBank = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of payments) {
      map.set(p.bankId, round2((map.get(p.bankId) ?? 0) + p.amount));
    }
    return map;
  }, [payments]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);

    if (!UPI_ID_REGEX.test(upiId.trim())) {
      setProfileNotice({
        type: 'err',
        text: 'Enter a valid UPI ID format (identifier@handle), or leave blank.',
      });
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfileSettings({ businessName, upiId });
      setProfileNotice({
        type: 'ok',
        text: 'Saved to your private cloud profile.',
      });
    } catch (err) {
      setProfileNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUploadQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrNotice(null);

    if (!file.type.startsWith('image/')) {
      setQrNotice({ type: 'err', text: 'Please select a PNG, JPG, or WebP image.' });
      return;
    }

    setUploadingQr(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      await saveCustomQrAsset(compressed, file.name);
      setQrNotice({ type: 'ok', text: 'Static UPI QR image uploaded and synced.' });
    } catch (err) {
      setQrNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not upload QR image.',
      });
    } finally {
      setUploadingQr(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveQr = async () => {
    setQrNotice(null);
    setUploadingQr(true);
    try {
      await removeCustomQrAsset();
      setQrNotice({ type: 'ok', text: 'Uploaded static QR removed.' });
    } catch (err) {
      setQrNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to remove QR image.',
      });
    } finally {
      setUploadingQr(false);
    }
  };

  const handleAddBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setBankNotice(null);

    if (!newBankName.trim()) {
      setBankNotice({ type: 'err', text: 'Enter a bank account or receiving channel name.' });
      return;
    }

    setAddingBank(true);
    try {
      await addBankAccount({
        name: newBankName,
        type: newBankType,
        accountHint: newBankHint,
        isDefault: newBankDefault,
      });
      setNewBankName('');
      setNewBankHint('');
      setNewBankType('bank');
      setNewBankDefault(false);
      setBankNotice({ type: 'ok', text: 'Receiving account added.' });
    } catch (err) {
      setBankNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to add bank account.',
      });
    } finally {
      setAddingBank(false);
    }
  };

  // Top-level Clean Grid Sheet ("More")
  if (section === 'grid') {
    const tiles: Array<{
      id: MoreSection;
      title: string;
      subtitle: string;
      meta: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [
      {
        id: 'profile',
        title: 'Business Profile',
        subtitle: 'Customize firm name displayed on header and PDF statements.',
        meta: effectiveBusinessName,
        icon: Building2,
      },
      {
        id: 'banks',
        title: 'Bank Accounts Manager',
        subtitle: 'Add and manage receiving bank accounts and cash channels.',
        meta: `${banks.length} ${banks.length === 1 ? 'Account' : 'Accounts'} configured`,
        icon: Landmark,
      },
      {
        id: 'upi',
        title: 'UPI & QR Setup',
        subtitle: 'Configure dynamic amount-locked UPI ID or static QR image.',
        meta: profile?.upiId ? profile.upiId : qrAsset?.qrDataUrl ? 'Static QR uploaded' : 'Not configured',
        icon: QrCode,
      },
      {
        id: 'account',
        title: 'Theme & Account',
        subtitle: 'Switch Dark or Light appearance, install PWA, or sign out.',
        meta: `${isDark ? 'Dark Mode' : 'Light Mode'} · ${user?.email ?? ''}`,
        icon: UserCheck,
      },
    ];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              More &amp; Settings
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Manage your business identity, receiving banks, UPI payment QR, and app theme.
            </p>
          </div>
          <PWAInstallButton compact />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {tiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  setProfileNotice(null);
                  setBankNotice(null);
                  setQrNotice(null);
                  setSection(tile.id);
                }}
                className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 text-left hover:border-slate-400 dark:hover:border-[#4A4A58] flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#F8FAFC] dark:bg-[#16161B] border border-[#E2E8F0] dark:border-[#2C2C35] flex items-center justify-center text-[#0F172A] dark:text-[#F8FAFC] shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] mt-1 shrink-0" />
                </div>

                <div>
                  <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {tile.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">
                    {tile.subtitle}
                  </p>
                  <p className="mt-3 pt-3 border-t border-[#E2E8F0] dark:border-[#2C2C35] text-xs font-mono text-slate-600 dark:text-[#94A3B8] truncate">
                    {tile.meta}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Detail section header back bar
  const renderBackBar = (title: string, subtitle: string) => (
    <div className="flex items-start gap-3">
      <button
        type="button"
        onClick={() => setSection('grid')}
        aria-label="Back to More"
        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#25252D] shrink-0"
      >
        <ArrowLeft className="w-4 h-4" />
      </button>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8] mt-0.5">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 max-w-2xl">
      {section === 'profile' && (
        <>
          {renderBackBar(
            'Business Profile',
            'Configure the firm name printed at the top of your app and PDF statements.'
          )}
          <form
            onSubmit={handleSaveProfile}
            className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 sm:p-6 space-y-4"
          >
            {profileNotice && (
              <div
                role="status"
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                  profileNotice.type === 'ok'
                    ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
                }`}
              >
                {profileNotice.text}
              </div>
            )}

            <div>
              <label
                htmlFor="business-name"
                className="block text-xs font-semibold text-slate-700 dark:text-[#F8FAFC] mb-1.5"
              >
                Your Business / Firm Name (Optional)
              </label>
              <input
                id="business-name"
                type="text"
                maxLength={80}
                placeholder="Enter business or firm name"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-slate-500 dark:focus:border-[#94A3B8]"
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-[#94A3B8]">
                Leave blank to default to <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{DEFAULT_BUSINESS_NAME}</strong>.
              </p>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 h-11 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              {savingProfile ? 'Saving...' : 'Save Business Name'}
            </button>
          </form>
        </>
      )}

      {section === 'upi' && (
        <>
          {renderBackBar(
            'UPI & QR Setup',
            'Set your receiving UPI ID for automatic amount-locked QR codes or upload a static QR image.'
          )}
          <form
            onSubmit={handleSaveProfile}
            className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 sm:p-6 space-y-4"
          >
            {profileNotice && (
              <div
                role="status"
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                  profileNotice.type === 'ok'
                    ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
                }`}
              >
                {profileNotice.text}
              </div>
            )}

            <div>
              <label
                htmlFor="user-upi-id"
                className="block text-xs font-semibold text-slate-700 dark:text-[#F8FAFC] mb-1.5"
              >
                Receiving UPI ID (For Amount-Locked Dynamic QR)
              </label>
              <input
                id="user-upi-id"
                type="text"
                maxLength={80}
                placeholder="Enter your receiving UPI ID"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] font-mono text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-slate-500 dark:focus:border-[#94A3B8]"
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-[#94A3B8]">
                Each generated PDF locks the client&apos;s exact due balance into a scannable UPI QR code automatically.
              </p>
            </div>

            {verifyQrUrl && (
              <div className="rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] p-3.5 flex items-center gap-4">
                <img
                  src={verifyQrUrl}
                  alt="Verified UPI QR preview"
                  className="w-20 h-20 rounded-md border border-[#E2E8F0] bg-white p-1 shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#10B981] flex items-center gap-1">
                    <QrCode className="w-3.5 h-3.5" />
                    Dynamic UPI QR Ready
                  </p>
                  <p className="text-xs font-mono text-[#0F172A] dark:text-[#F8FAFC] mt-0.5 truncate">
                    {upiId.trim()}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-1">
                    Payee name: {businessName.trim() || DEFAULT_BUSINESS_NAME}
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 h-11 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              {savingProfile ? 'Saving...' : 'Save UPI ID'}
            </button>
          </form>

          {/* Optional Static QR Upload */}
          <div className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Optional Static UPI QR Image
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1 leading-relaxed">
                Used on PDF statements when no UPI ID is configured above.
              </p>
            </div>

            {qrNotice && (
              <div
                role="status"
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                  qrNotice.type === 'ok'
                    ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
                }`}
              >
                {qrNotice.text}
              </div>
            )}

            {qrAsset?.qrDataUrl ? (
              <div className="flex flex-col sm:flex-row items-center gap-4 border border-[#E2E8F0] dark:border-[#2C2C35] rounded-lg p-4 bg-[#F8FAFC] dark:bg-[#16161B]">
                <img
                  src={qrAsset.qrDataUrl}
                  alt="Uploaded static UPI QR code"
                  className="w-28 h-28 rounded-lg border border-[#E2E8F0] bg-white object-contain p-1 shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1 text-center sm:text-left min-w-0">
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                    {qrAsset.fileName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-1">
                    Stored privately in your isolated cloud vault.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingQr}
                      className="px-3 py-1.5 rounded-md border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
                    >
                      Replace Image
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveQr()}
                      disabled={uploadingQr}
                      className="px-3 py-1.5 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 text-xs font-semibold text-[#EF4444]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingQr}
                className="w-full py-5 px-4 rounded-lg border border-dashed border-slate-300 dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] hover:bg-slate-100 dark:hover:bg-[#25252D] flex flex-col items-center justify-center gap-1.5 text-center"
              >
                <Upload className="w-5 h-5 text-slate-500 dark:text-[#94A3B8]" />
                <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {uploadingQr ? 'Compressing & Uploading...' : 'Upload Static UPI QR Image'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  PNG, JPG, or WebP · Automatically optimized
                </span>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleUploadQr(e)}
              className="hidden"
            />
          </div>
        </>
      )}

      {section === 'banks' && (
        <>
          {renderBackBar(
            'Bank Accounts Manager',
            'Track exact repayments received across your bank accounts, UPI wallets, and cash.'
          )}
          <div className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 sm:p-6 space-y-5">
            {bankNotice && (
              <div
                role="status"
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                  bankNotice.type === 'ok'
                    ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
                }`}
              >
                {bankNotice.text}
              </div>
            )}

            <div className="border border-[#E2E8F0] dark:border-[#2C2C35] rounded-lg divide-y divide-[#E2E8F0] dark:divide-[#2C2C35] overflow-hidden">
              {banks.map((bank) => {
                const bankTotal = collectedByBank.get(bank.id) ?? 0;
                return (
                  <div
                    key={bank.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 bg-white dark:bg-[#16161B]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {bank.name}
                        </span>
                        {bank.isDefault && (
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                        <span className="uppercase font-mono text-[10px]">{bank.type}</span>
                        {bank.accountHint ? ` · ${bank.accountHint}` : ''}
                        {' · '}
                        <span className="font-mono tabular-nums text-[#10B981] font-semibold">
                          {formatINR(bankTotal)} credited
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!bank.isDefault && (
                        <button
                          type="button"
                          onClick={() => void updateBankAccount(bank, { isDefault: true })}
                          title="Set as default receiving account"
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-400 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#25252D]"
                        >
                          <Star className="w-4 h-4" />
                        </button>
                      )}
                      {banks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void deleteBankAccount(bank.id)}
                          title={`Remove ${bank.name}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-400 dark:text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddBank}
              className="pt-4 border-t border-[#E2E8F0] dark:border-[#2C2C35] space-y-3.5"
            >
              <h3 className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Add Receiving Bank / Mode
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-bank-name"
                    className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1"
                  >
                    Account Name <span className="text-[#EF4444]">*</span>
                  </label>
                  <input
                    id="new-bank-name"
                    type="text"
                    required
                    maxLength={60}
                    placeholder="Enter bank or channel name"
                    value={newBankName}
                    onChange={(e) => setNewBankName(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-slate-500 dark:focus:border-[#94A3B8]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-bank-type"
                    className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1"
                  >
                    Channel Type
                  </label>
                  <select
                    id="new-bank-type"
                    value={newBankType}
                    onChange={(e) => setNewBankType(e.target.value as BankAccountType)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-sm text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:border-slate-500 dark:focus:border-[#94A3B8]"
                  >
                    <option value="bank">Bank Account</option>
                    <option value="upi">UPI Wallet / Handle</option>
                    <option value="cash">Cash Drawer</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-bank-hint"
                  className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1"
                >
                  Short Label or Account Suffix (Optional)
                </label>
                <input
                  id="new-bank-hint"
                  type="text"
                  maxLength={40}
                  placeholder="Enter optional account suffix or branch note"
                  value={newBankHint}
                  onChange={(e) => setNewBankHint(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-slate-500 dark:focus:border-[#94A3B8]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#94A3B8] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newBankDefault}
                  onChange={(e) => setNewBankDefault(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 dark:border-[#2C2C35]"
                />
                <span>Set as default receiving account when recording payments</span>
              </label>

              <button
                type="submit"
                disabled={addingBank}
                className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                {addingBank ? 'Adding...' : 'Add Receiving Account'}
              </button>
            </form>
          </div>
        </>
      )}

      {section === 'account' && (
        <>
          {renderBackBar('Theme & Account', 'Manage display mode, app installation, and session.')}

          <div className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">Appearance</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`h-11 rounded-lg border text-sm font-semibold inline-flex items-center justify-center gap-2 ${
                  isDark
                    ? 'border-[#F8FAFC] bg-[#F8FAFC] text-[#121212]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Moon className="w-4 h-4" />
                Dark Mode
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`h-11 rounded-lg border text-sm font-semibold inline-flex items-center justify-center gap-2 ${
                  !isDark
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-[#2C2C35] bg-[#16161B] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                <Sun className="w-4 h-4" />
                Light Mode
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 space-y-3 text-xs text-slate-600 dark:text-[#94A3B8]">
            <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Private Cloud Account
            </p>
            <p>
              Signed in as:{' '}
              <strong className="font-mono text-[#0F172A] dark:text-[#F8FAFC]">
                {user?.email}
              </strong>
            </p>
            <p>
              All client entries, payment records, and bank settings are isolated strictly under your account ID with offline IndexedDB sync.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/20"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
