import React, { useEffect, useState } from 'react';
import { CheckCircle2, Landmark, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import {
  formatINR,
  round2,
  toLocalDateTimeInputValue,
} from '../lib/ledgerMath';
import type { ClientCycleMetrics, ClientLedger } from '../types/ledger';

interface RecordPaymentModalProps {
  client: ClientLedger;
  metrics: ClientCycleMetrics;
  onClose: () => void;
  onRecorded: (message: string) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  client,
  metrics,
  onClose,
  onRecorded,
}) => {
  const { banks, recordPayment } = useLedger();

  const defaultBank = banks.find((b) => b.isDefault) ?? banks[0];
  const [amountStr, setAmountStr] = useState<string>(String(metrics.outstandingBalance));
  const [selectedBankId, setSelectedBankId] = useState<string>(defaultBank?.id ?? '');
  const [paymentDate, setPaymentDate] = useState<string>(() => toLocalDateTimeInputValue());
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedBankId && defaultBank) {
      setSelectedBankId(defaultBank.id);
    }
  }, [defaultBank, selectedBankId]);

  const parsedAmount = round2(Number(amountStr) || 0);
  const willSettleFull = parsedAmount >= metrics.outstandingBalance && metrics.outstandingBalance > 0;
  const remainingAfter = Math.max(0, round2(metrics.outstandingBalance - parsedAmount));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!(parsedAmount > 0)) {
      setError('Enter an amount greater than ₹0.');
      return;
    }

    const chosenBank = banks.find((b) => b.id === selectedBankId);
    if (!chosenBank) {
      setError('Select the bank account or cash mode that received this repayment.');
      return;
    }

    setSubmitting(true);
    try {
      await recordPayment({
        client,
        amount: parsedAmount,
        bank: chosenBank,
        paymentDate,
        note,
        markSettled: willSettleFull,
      });
      onRecorded(
        `Recorded ${formatINR(parsedAmount)} via ${chosenBank.name} for ${client.fullName} (${client.ledgerId}).`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-payment-title"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#2C2C35] flex items-center justify-between gap-4">
          <div>
            <h2
              id="record-payment-title"
              className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              Record Repayment
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              <span>{client.fullName}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono">{client.ledgerId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#25252D] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Balance Reference Bar */}
          <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#16161B] border border-[#E2E8F0] dark:border-[#2C2C35] px-4 py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Current Outstanding Balance
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#EF4444] mt-0.5">
                {formatINR(metrics.outstandingBalance)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAmountStr(String(round2(metrics.outstandingBalance / 2)))}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#25252D]"
              >
                50%
              </button>
              <button
                type="button"
                onClick={() => setAmountStr(String(metrics.outstandingBalance))}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20"
              >
                Full Balance
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs font-medium text-[#EF4444]"
            >
              {error}
            </div>
          )}

          {/* Amount Received */}
          <div>
            <label
              htmlFor="pay-amount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Amount Received (₹)
            </label>
            <input
              id="pay-amount"
              type="number"
              step="0.01"
              min="1"
              required
              placeholder="Enter amount"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] font-mono tabular-nums text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC] placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-[#64748B] focus:bg-white dark:focus:bg-[#1E1E24] focus:outline-none focus:border-[#0F172A] dark:focus:border-[#94A3B8]"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
              {willSettleFull ? (
                <span className="text-[#10B981] font-sans font-semibold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  This will mark {client.ledgerId} as Settled in full.
                </span>
              ) : (
                <>
                  Partial repayment · Remaining due:{' '}
                  <span className="text-[#EF4444] font-semibold">{formatINR(remainingAfter)}</span>
                </>
              )}
            </p>
          </div>

          {/* Receiving Bank Account Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Credited Into Bank Account / Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {banks.map((bank) => {
                const selected = bank.id === selectedBankId;
                return (
                  <button
                    key={bank.id}
                    type="button"
                    onClick={() => setSelectedBankId(bank.id)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] rounded-lg border text-left transition-colors ${
                      selected
                        ? 'border-[#10B981] bg-[#10B981]/10 text-[#0F172A] dark:text-[#F8FAFC]'
                        : 'border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#25252D]'
                    }`}
                  >
                    <Landmark
                      className={`w-4 h-4 shrink-0 ${
                        selected ? 'text-[#10B981]' : 'text-slate-400 dark:text-[#64748B]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{bank.name}</p>
                      {bank.accountHint && (
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">
                          {bank.accountHint}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="pay-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Received Date &amp; Time
              </label>
              <input
                id="pay-date"
                type="datetime-local"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] font-mono text-xs text-[#0F172A] dark:text-[#F8FAFC] focus:bg-white dark:focus:bg-[#1E1E24] focus:outline-none focus:border-[#0F172A] dark:focus:border-[#94A3B8]"
              />
            </div>

            <div>
              <label
                htmlFor="pay-note"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                UTR / Reference Note (Optional)
              </label>
              <input
                id="pay-note"
                type="text"
                maxLength={200}
                placeholder="Enter UTR or reference note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#64748B] focus:bg-white dark:focus:bg-[#1E1E24] focus:outline-none focus:border-[#0F172A] dark:focus:border-[#94A3B8]"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] dark:border-[#2C2C35]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-11 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#16161B] text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#25252D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 h-11 rounded-lg bg-[#10B981] text-white text-sm font-semibold hover:bg-emerald-600 disabled:opacity-60 whitespace-nowrap transition-colors"
            >
              {submitting
                ? 'Saving...'
                : willSettleFull
                  ? 'Mark Settled & Credit'
                  : 'Record Partial Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
