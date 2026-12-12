import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, FileDown } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import {
  computeClientMetrics,
  CYCLE_DAYS,
  DEFAULT_RETURN_RATE,
  formatDateShort,
  formatINR,
  MOBILE_10_REGEX,
  MS_PER_DAY,
  round2,
  toLocalDateTimeInputValue,
} from '../lib/ledgerMath';
import { downloadClientStatementPdf } from '../lib/pdfStatement';
import type { ClientLedger, RepaymentMode } from '../types/ledger';

interface NewEntryTabProps {
  prefill?: { principal?: number; rate?: number; days?: number } | null;
  onClearPrefill?: () => void;
  onNavigateHome: () => void;
}

const DURATION_PRESETS: Array<{ label: string; days: number }> = [
  { label: '15 Days', days: 15 },
  { label: '20 Days', days: 20 },
  { label: '30 Days', days: 30 },
  { label: '1 Year (365 Days)', days: 365 },
];

export const NewEntryTab: React.FC<NewEntryTabProps> = ({
  prefill,
  onClearPrefill,
  onNavigateHome,
}) => {
  const {
    nextLedgerIdPreview,
    createClientEntry,
    effectiveBusinessName,
    profile,
    qrAsset,
  } = useLedger();

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [principalStr, setPrincipalStr] = useState(
    prefill?.principal && prefill.principal > 0 ? String(prefill.principal) : ''
  );
  const [interestRateStr, setInterestRateStr] = useState(
    prefill?.rate !== undefined ? String(prefill.rate) : String(DEFAULT_RETURN_RATE)
  );
  const [durationDaysStr, setDurationDaysStr] = useState(
    prefill?.days !== undefined ? String(prefill.days) : String(CYCLE_DAYS)
  );
  const [disbursedAt, setDisbursedAt] = useState(() => toLocalDateTimeInputValue());
  const [repaymentMode, setRepaymentMode] = useState<RepaymentMode>('UPI');
  const [clientUpiId, setClientUpiId] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdClient, setCreatedClient] = useState<ClientLedger | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (prefill?.principal && prefill.principal > 0) {
      setPrincipalStr(String(prefill.principal));
    }
    if (prefill?.rate !== undefined) {
      setInterestRateStr(String(prefill.rate));
    }
    if (prefill?.days !== undefined) {
      setDurationDaysStr(String(prefill.days));
    }
    if (prefill && onClearPrefill) {
      onClearPrefill();
    }
  }, [prefill, onClearPrefill]);

  const previewMath = useMemo(() => {
    const principal = Math.max(0, round2(Number(principalStr) || 0));
    const rate = Math.max(0, Math.min(100, round2(Number(interestRateStr) || 0)));
    const parsedDays = Math.round(Number(durationDaysStr));
    const durationDays =
      Number.isFinite(parsedDays) && parsedDays >= 1 ? Math.min(3650, parsedDays) : CYCLE_DAYS;
    const cycleReturn = round2(principal * (rate / 100));
    const totalPayable = round2(principal + cycleReturn);
    const parsedDate = new Date(disbursedAt);
    const dueIso = Number.isNaN(parsedDate.getTime())
      ? new Date(Date.now() + durationDays * MS_PER_DAY).toISOString()
      : new Date(parsedDate.getTime() + durationDays * MS_PER_DAY).toISOString();

    return { principal, rate, durationDays, cycleReturn, totalPayable, dueIso };
  }, [principalStr, interestRateStr, durationDaysStr, disbursedAt]);

  const handleMobileChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 10);
    setMobile(digitsOnly);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatedClient(null);

    if (fullName.trim().length < 2) {
      setError('Enter the client full name.');
      return;
    }

    if (!MOBILE_10_REGEX.test(mobile)) {
      setError('Mobile number must be exactly 10 numeric digits.');
      return;
    }

    const principal = round2(Number(principalStr) || 0);
    const rate = round2(Number(interestRateStr));
    const durationDays = Math.round(Number(durationDaysStr));
    if (!(principal > 0)) {
      setError('Enter a valid principal disbursed amount greater than ₹0.');
      return;
    }
    if (Number.isNaN(rate) || rate < 0 || rate > 100) {
      setError('Return rate must be between 0% and 100%.');
      return;
    }
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3650) {
      setError('Enter a valid Duration / Cycle between 1 and 3,650 days.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await createClientEntry({
        fullName,
        mobile,
        email,
        principalAmount: principal,
        interestRate: rate,
        durationDays,
        disbursedAt,
        repaymentMode,
        clientUpiId,
        notes,
      });

      setCreatedClient(saved);
      setFullName('');
      setMobile('');
      setEmail('');
      setPrincipalStr('');
      setInterestRateStr(String(DEFAULT_RETURN_RATE));
      setDurationDaysStr(String(CYCLE_DAYS));
      setDisbursedAt(toLocalDateTimeInputValue());
      setRepaymentMode('UPI');
      setClientUpiId('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save client entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadNewPdf = async () => {
    if (!createdClient) return;
    setDownloadingPdf(true);
    try {
      const metrics = computeClientMetrics(createdClient, Date.now());
      await downloadClientStatementPdf({
        client: createdClient,
        metrics,
        payments: [],
        businessName: effectiveBusinessName,
        upiId: profile?.upiId ?? '',
        customQrDataUrl: qrAsset?.qrDataUrl,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const inputBaseClass =
    'w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#64748B] focus:bg-white dark:focus:bg-[#1E1E24] focus:outline-none focus:border-[#0F172A] dark:focus:border-[#94A3B8] transition-colors';

  return (
    <div className="space-y-5">
      {/* Header with Back Navigation */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Ledger</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            New Client Ledger Entry
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Record a private credit disbursement with custom duration tracking and sequential Ledger ID.
          </p>
        </div>
      </div>

      {createdClient && (
        <div
          role="status"
          className="bg-white dark:bg-[#1E1E24] border border-[#10B981]/40 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Entry Recorded ·{' '}
                <span className="font-mono text-[#10B981]">{createdClient.ledgerId}</span>
              </p>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                {createdClient.fullName} ({formatINR(createdClient.principalAmount)} at{' '}
                {createdClient.interestRate}%) has been saved and synced.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadNewPdf()}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#25252D] whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              {downloadingPdf ? 'Preparing...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
            >
              View on Ledger
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Entry Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 sm:p-6 space-y-5"
        >
          {/* Auto-generated Ledger ID Banner */}
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0] dark:border-[#2C2C35]">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                Auto-Generated Unique Ledger ID
              </p>
              <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
                {nextLedgerIdPreview}
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-[#94A3B8]">Sequential · Immutable</span>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs font-medium text-[#EF4444]"
            >
              {error}
            </div>
          )}

          {/* Client Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="client-fullname"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Client Full Name <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="client-fullname"
                type="text"
                required
                minLength={2}
                maxLength={100}
                placeholder="Enter client's full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputBaseClass}
              />
            </div>

            <div>
              <label
                htmlFor="client-mobile"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Mobile Number (10 Digits) <span className="text-[#EF4444]">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-xs font-mono font-semibold text-slate-500 dark:text-[#94A3B8] select-none">
                  +91
                </span>
                <input
                  id="client-mobile"
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="Enter 10-digit mobile number"
                  value={mobile}
                  onChange={(e) => handleMobileChange(e.target.value)}
                  className={`${inputBaseClass} pl-12 font-mono tabular-nums placeholder:font-sans`}
                />
              </div>
              <p className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8]">
                {mobile.length}/10 digits
              </p>
            </div>

            <div>
              <label
                htmlFor="client-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Client Email (Optional)
              </label>
              <input
                id="client-email"
                type="email"
                maxLength={120}
                placeholder="Enter client email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputBaseClass}
              />
            </div>
          </div>

          {/* Disbursement Terms */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#E2E8F0] dark:border-[#2C2C35]">
            <div>
              <label
                htmlFor="principal-amount"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Principal Disbursed (₹) <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="principal-amount"
                type="number"
                step="0.01"
                min="1"
                max="100000000"
                required
                placeholder="Enter amount"
                value={principalStr}
                onChange={(e) => setPrincipalStr(e.target.value)}
                className={`${inputBaseClass} font-mono tabular-nums font-semibold placeholder:font-sans placeholder:font-normal`}
              />
            </div>

            <div>
              <label
                htmlFor="interest-rate"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Return / Fee Rate (%)
              </label>
              <input
                id="interest-rate"
                type="number"
                step="0.1"
                min="0"
                max="100"
                required
                value={interestRateStr}
                onChange={(e) => setInterestRateStr(e.target.value)}
                className={`${inputBaseClass} font-mono tabular-nums font-semibold`}
              />
            </div>

            <div>
              <label
                htmlFor="disbursed-at"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Disbursed Date &amp; Time <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="disbursed-at"
                type="datetime-local"
                required
                value={disbursedAt}
                onChange={(e) => setDisbursedAt(e.target.value)}
                className={`${inputBaseClass} px-3 font-mono text-xs`}
              />
            </div>

            <div className="sm:col-span-3 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label
                  htmlFor="duration-days"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Duration / Cycle (Days) <span className="text-[#EF4444]">*</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DURATION_PRESETS.map((preset) => {
                    const isSelected =
                      previewMath.durationDays === preset.days &&
                      durationDaysStr === String(preset.days);
                    return (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => setDurationDaysStr(String(preset.days))}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border whitespace-nowrap transition-colors ${
                          isSelected
                            ? 'border-[#0F172A] dark:border-[#F8FAFC] bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212]'
                            : 'border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <input
                id="duration-days"
                type="number"
                inputMode="numeric"
                min={1}
                max={3650}
                step={1}
                required
                placeholder="Enter number of days"
                value={durationDaysStr}
                onChange={(e) => setDurationDaysStr(e.target.value)}
                className={`${inputBaseClass} font-mono tabular-nums font-semibold placeholder:font-sans placeholder:font-normal`}
              />

              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Target Due Date:{' '}
                <strong className="font-mono text-[#0F172A] dark:text-[#F8FAFC]">
                  {formatDateShort(previewMath.dueIso)}
                </strong>{' '}
                <span>
                  ({previewMath.durationDays}{' '}
                  {previewMath.durationDays === 1 ? 'day' : 'days'} from disbursement)
                </span>
              </p>
            </div>
          </div>

          {/* Repayment Mode & Client UPI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E2E8F0] dark:border-[#2C2C35]">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Preferred Repayment Mode
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['UPI', 'Cash'] as RepaymentMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setRepaymentMode(mode)}
                    className={`h-11 rounded-lg border text-sm font-semibold transition-colors ${
                      repaymentMode === mode
                        ? 'border-[#0F172A] dark:border-[#F8FAFC] bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212]'
                        : 'border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                    }`}
                  >
                    {mode === 'UPI' ? 'Online (UPI)' : 'Cash'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="client-upi"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Client UPI ID (Optional)
              </label>
              <input
                id="client-upi"
                type="text"
                maxLength={80}
                placeholder="Enter client UPI ID"
                value={clientUpiId}
                onChange={(e) => setClientUpiId(e.target.value)}
                className={`${inputBaseClass} font-mono placeholder:font-sans`}
              />
            </div>
          </div>

          {/* Optional Notes */}
          <div>
            <label
              htmlFor="entry-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Remarks / Mutual Note (Optional)
            </label>
            <input
              id="entry-notes"
              type="text"
              maxLength={300}
              placeholder="Enter optional ledger note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputBaseClass}
            />
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#2C2C35] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onNavigateHome}
              className="px-4 h-11 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#16161B] text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#25252D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 sm:flex-none px-6 h-11 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              {submitting ? 'Saving Ledger Entry...' : `Save Entry (${nextLedgerIdPreview})`}
            </button>
          </div>
        </form>

        {/* Live Flexible Cycle Maturity Preview Panel */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
              Scheduled Cycle · {previewMath.durationDays}{' '}
              {previewMath.durationDays === 1 ? 'Day' : 'Days'}
            </p>
            <h2 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5">
              Scheduled Maturity Summary
            </h2>
          </div>

          <dl className="space-y-3 text-sm border-t border-[#E2E8F0] dark:border-[#2C2C35] pt-4">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-[#94A3B8]">Ledger Reference</dt>
              <dd className="font-mono font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {nextLedgerIdPreview}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-[#94A3B8]">Principal Disbursed</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {formatINR(previewMath.principal)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-[#94A3B8]">
                Return / Fee ({previewMath.rate}%)
              </dt>
              <dd className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                +{formatINR(previewMath.cycleReturn)}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0] dark:border-[#2C2C35]">
              <dt className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Total Due (Day {previewMath.durationDays})
              </dt>
              <dd className="font-mono tabular-nums text-lg font-bold text-[#EF4444]">
                {formatINR(previewMath.totalPayable)}
              </dd>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8]">
              <dt>Target Due Date</dt>
              <dd className="font-mono font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {formatDateShort(previewMath.dueIso)}
              </dd>
            </div>
          </dl>

          <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed pt-3 border-t border-[#E2E8F0] dark:border-[#2C2C35]">
            Elapsed days are tracked automatically against your chosen {previewMath.durationDays}-day cycle. Once the Target Due Date is reached, one-click SMS and WhatsApp reminders unlock automatically on the Ledger tab.
          </p>
        </aside>
      </div>
    </div>
  );
};
