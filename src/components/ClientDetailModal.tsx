import React, { useEffect, useState } from 'react';
import {
  Download,
  Landmark,
  MessageSquare,
  Phone,
  QrCode,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import {
  buildReminderMessage,
  buildSmsHref,
  buildWhatsAppHref,
  formatDateShort,
  formatDateTime,
  formatINR,
} from '../lib/ledgerMath';
import {
  downloadClientStatementPdf,
  generateDynamicUpiQrDataUrl,
} from '../lib/pdfStatement';
import type { ClientCycleMetrics, ClientLedger, PaymentRecord } from '../types/ledger';

interface ClientDetailModalProps {
  client: ClientLedger;
  metrics: ClientCycleMetrics;
  clientPayments: PaymentRecord[];
  onClose: () => void;
  onOpenPayment: () => void;
  onDeleted: (message: string) => void;
}

export const ClientDetailModal: React.FC<ClientDetailModalProps> = ({
  client,
  metrics,
  clientPayments,
  onClose,
  onOpenPayment,
  onDeleted,
}) => {
  const {
    profile,
    qrAsset,
    effectiveBusinessName,
    hideAmounts,
    deleteClientEntry,
  } = useLedger();

  const [dynamicQrUrl, setDynamicQrUrl] = useState<string | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const upiId = profile?.upiId?.trim() || '';

  useEffect(() => {
    let active = true;
    if (upiId && metrics.outstandingBalance > 0) {
      void generateDynamicUpiQrDataUrl({
        upiId,
        businessName: effectiveBusinessName,
        amount: metrics.outstandingBalance,
        ledgerId: client.ledgerId,
      }).then((url) => {
        if (active) setDynamicQrUrl(url);
      });
    } else {
      setDynamicQrUrl(null);
    }
    return () => {
      active = false;
    };
  }, [upiId, effectiveBusinessName, metrics.outstandingBalance, client.ledgerId]);

  const handleDownloadPdf = async () => {
    setGeneratingPdf(true);
    try {
      await downloadClientStatementPdf({
        client,
        metrics,
        payments: clientPayments,
        businessName: effectiveBusinessName,
        upiId,
        customQrDataUrl: qrAsset?.qrDataUrl,
      });
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteClientEntry(client);
      onDeleted(`Removed ${client.fullName} (${client.ledgerId}) from ledger.`);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const reminderMessage = buildReminderMessage({
    client,
    metrics,
    businessName: effectiveBusinessName,
    upiId,
  });

  const stageTextColor =
    metrics.stage === 'overdue'
      ? 'text-[#EF4444]'
      : metrics.stage === 'due-today'
        ? 'text-[#F59E0B]'
        : metrics.stage === 'settled'
          ? 'text-[#10B981]'
          : 'text-slate-600 dark:text-[#94A3B8]';

  const isSettled = client.status === 'settled' || metrics.outstandingBalance <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-detail-title"
    >
      <div className="w-full sm:max-w-2xl bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#2C2C35] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-mono font-semibold text-slate-600 dark:text-[#94A3B8]">
                {client.ledgerId}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-[#2C2C35]">·</span>
              <span className={`font-semibold ${stageTextColor}`}>{metrics.stageLabel}</span>
            </div>
            <h2
              id="client-detail-title"
              className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5 truncate"
            >
              {client.fullName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-[#94A3B8] mt-1">
              <span className="inline-flex items-center gap-1 font-mono">
                <Phone className="w-3.5 h-3.5" />
                +91 {client.mobile}
              </span>
              {client.email && <span>{client.email}</span>}
              <span>Mode: {client.repaymentMode}</span>
              {client.clientUpiId && (
                <span className="font-mono">Client UPI: {client.clientUpiId}</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close statement details"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#25252D] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Financial Breakdown with Strict Signal Color Coding */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-4 bg-[#F8FAFC] dark:bg-[#16161B]">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">Principal</p>
              <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
                {formatINR(metrics.principal, hideAmounts)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                Return ({client.interestRate}%)
              </p>
              <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
                {formatINR(metrics.accruedReturn, hideAmounts)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">Collected</p>
              <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-[#10B981]">
                {formatINR(metrics.totalPaid, hideAmounts)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                {isSettled ? 'Balance' : 'Pending Due'}
              </p>
              <p
                className={`mt-1 text-sm sm:text-base font-bold font-mono tabular-nums ${
                  isSettled ? 'text-[#10B981]' : 'text-[#EF4444]'
                }`}
              >
                {formatINR(metrics.outstandingBalance, hideAmounts)}
              </p>
            </div>
          </div>

          {/* Disbursement & Cycle Timeline */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-[#94A3B8] border-b border-[#E2E8F0] dark:border-[#2C2C35] pb-4">
            <span>
              Disbursed:{' '}
              <strong className="font-mono text-[#0F172A] dark:text-[#F8FAFC]">
                {formatDateTime(client.disbursedAt)}
              </strong>
            </span>
            <span>
              Scheduled Cycle:{' '}
              <strong className="font-mono text-[#0F172A] dark:text-[#F8FAFC]">
                {metrics.durationDays} {metrics.durationDays === 1 ? 'Day' : 'Days'}
              </strong>
            </span>
            <span>
              Target Due Date:{' '}
              <strong className="font-mono text-[#0F172A] dark:text-[#F8FAFC]">
                {formatDateShort(metrics.dueDateIso)}
              </strong>
            </span>
            <span>
              Elapsed:{' '}
              <strong className="font-mono text-[#0F172A] dark:text-[#F8FAFC]">
                {metrics.elapsedDays} / {metrics.durationDays} days
              </strong>
            </span>
          </div>

          {/* Send SMS / WhatsApp Reminder Row (Always available while balance is due) */}
          {!isSettled && (
            <div
              className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                metrics.stage === 'overdue'
                  ? 'border-[#EF4444]/40 bg-[#EF4444]/10'
                  : metrics.stage === 'due-today'
                    ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10'
                    : 'border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B]'
              }`}
            >
              <div>
                <p
                  className={`text-xs font-semibold ${
                    metrics.stage === 'overdue'
                      ? 'text-[#EF4444]'
                      : metrics.stage === 'due-today'
                        ? 'text-[#F59E0B]'
                        : 'text-[#0F172A] dark:text-[#F8FAFC]'
                  }`}
                >
                  {metrics.stage === 'overdue'
                    ? `Overdue Reminder Ready (${metrics.daysLate} ${metrics.daysLate === 1 ? 'Day' : 'Days'} Late)`
                    : metrics.stage === 'due-today'
                      ? `Due Today Reminder Ready (${metrics.durationDays}-Day Cycle)`
                      : 'Send Payment Reminder'}
                </p>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                  Pre-filled with client name, Ledger ID, due balance{upiId ? ', and your UPI ID' : ''}.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={buildSmsHref(client.mobile, reminderMessage)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#25252D] whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Send SMS
                </a>
                <a
                  href={buildWhatsAppHref(client.mobile, reminderMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 rounded-lg bg-[#10B981] text-xs font-semibold text-white hover:bg-emerald-600 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              </div>
            </div>
          )}

          {/* Dynamic Amount-Locked UPI QR Preview */}
          {!isSettled && (dynamicQrUrl || qrAsset?.qrDataUrl) && (
            <div className="border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4 bg-[#F8FAFC] dark:bg-[#16161B]">
              <img
                src={dynamicQrUrl || qrAsset?.qrDataUrl || ''}
                alt={`UPI QR code for ${client.ledgerId}`}
                className="w-32 h-32 rounded-lg border border-[#E2E8F0] object-contain bg-white p-1.5 shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  <QrCode className="w-3.5 h-3.5" />
                  <span>
                    {dynamicQrUrl ? 'Dynamic Amount-Locked UPI QR' : 'Static Merchant UPI QR'}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Exact Due:{' '}
                  <span className="font-mono tabular-nums text-[#EF4444]">
                    {formatINR(metrics.outstandingBalance, hideAmounts)}
                  </span>
                </p>
                {upiId && (
                  <p className="mt-0.5 text-xs font-mono text-slate-500 dark:text-[#94A3B8]">
                    UPI: {upiId}
                  </p>
                )}
                <p className="mt-1.5 text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">
                  Embedded automatically at passport size inside the generated PDF statement.
                </p>
              </div>
            </div>
          )}

          {/* Repayment History */}
          <div>
            <h3 className="text-xs font-semibold text-slate-600 dark:text-[#94A3B8] mb-2.5">
              Payment History ({clientPayments.length})
            </h3>
            {clientPayments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-lg px-4 py-3 bg-[#F8FAFC] dark:bg-[#16161B]">
                No repayments recorded yet.
              </p>
            ) : (
              <div className="border border-[#E2E8F0] dark:border-[#2C2C35] rounded-lg overflow-hidden divide-y divide-[#E2E8F0] dark:divide-[#2C2C35]">
                {clientPayments.map((pay) => (
                  <div
                    key={pay.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-sm bg-white dark:bg-[#16161B]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Landmark className="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8] shrink-0" />
                        <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {pay.bankName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5 font-mono">
                        {formatDateTime(pay.paymentDate)}
                        {pay.note ? ` · ${pay.note}` : ''}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-[#10B981] whitespace-nowrap">
                      +{formatINR(pay.amount, hideAmounts)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {client.notes && (
            <div className="text-xs text-slate-600 dark:text-[#94A3B8] bg-[#F8FAFC] dark:bg-[#16161B] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-lg px-4 py-3">
              <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Note: </span>
              {client.notes}
            </div>
          )}

          {/* Delete option only when zero repayments recorded */}
          {client.totalPaid === 0 && (
            <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2C2C35] flex items-center justify-between gap-3">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EF4444] hover:underline py-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Mistaken Entry
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#EF4444] font-medium">
                    Permanently delete {client.ledgerId}?
                  </span>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDelete()}
                    className="px-3 py-1.5 rounded-md bg-[#EF4444] text-white text-xs font-semibold hover:bg-red-600"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-md border border-[#E2E8F0] dark:border-[#2C2C35] text-xs text-slate-600 dark:text-[#94A3B8]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={generatingPdf}
            className="inline-flex items-center justify-center gap-2 px-4 h-11 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#25252D] whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{generatingPdf ? 'Preparing PDF...' : 'Generate PDF Statement'}</span>
          </button>

          {!isSettled && (
            <button
              type="button"
              onClick={onOpenPayment}
              className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-lg bg-[#10B981] text-white text-sm font-semibold hover:bg-emerald-600 whitespace-nowrap"
            >
              Record Payment (Select Bank/Cash)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
