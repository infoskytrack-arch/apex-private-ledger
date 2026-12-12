import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Landmark,
  MessageSquare,
  Plus,
  Search,
  Send,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import {
  buildReminderMessage,
  buildSmsHref,
  buildWhatsAppHref,
  computeClientMetrics,
  formatINR,
  round2,
} from '../lib/ledgerMath';
import type { BankCollectionSummary, ClientCycleMetrics, ClientLedger } from '../types/ledger';
import { ClientDetailModal } from './ClientDetailModal';
import { RecordPaymentModal } from './RecordPaymentModal';

type FilterMode = 'all' | 'pending' | 'overdue' | 'settled';

interface HomeTabProps {
  onOpenNewEntry: () => void;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatCompactDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export const HomeTab: React.FC<HomeTabProps> = ({ onOpenNewEntry }) => {
  const {
    clients,
    payments,
    profile,
    nowMs,
    hideAmounts,
    toggleHideAmounts,
    dataLoading,
    effectiveBusinessName,
  } = useLedger();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [showBankBreakdown, setShowBankBreakdown] = useState(false);

  const [paymentTarget, setPaymentTarget] = useState<{
    client: ClientLedger;
    metrics: ClientCycleMetrics;
  } | null>(null);
  const [detailTarget, setDetailTarget] = useState<{
    client: ClientLedger;
    metrics: ClientCycleMetrics;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const enrichedClients = useMemo(() => {
    return clients.map((client) => ({
      client,
      metrics: computeClientMetrics(client, nowMs),
    }));
  }, [clients, nowMs]);

  const paymentsByClient = useMemo(() => {
    const map = new Map<string, typeof payments>();
    for (const p of payments) {
      const existing = map.get(p.clientId) ?? [];
      existing.push(p);
      map.set(p.clientId, existing);
    }
    return map;
  }, [payments]);

  const portfolioSummary = useMemo(() => {
    let totalOutstanding = 0;
    let activeCount = 0;
    let overdueCount = 0;
    let dueTodayCount = 0;
    let settledCount = 0;

    for (const { client, metrics } of enrichedClients) {
      if (client.status === 'active' && metrics.outstandingBalance > 0) {
        activeCount += 1;
        totalOutstanding = round2(totalOutstanding + metrics.outstandingBalance);
        if (metrics.stage === 'overdue') {
          overdueCount += 1;
        } else if (metrics.stage === 'due-today') {
          dueTodayCount += 1;
        }
      } else {
        settledCount += 1;
      }
    }

    let totalCollected = 0;
    const bankTotals = new Map<string, BankCollectionSummary>();
    for (const pay of payments) {
      totalCollected = round2(totalCollected + pay.amount);
      const prev = bankTotals.get(pay.bankName);
      if (prev) {
        prev.totalCollected = round2(prev.totalCollected + pay.amount);
        prev.paymentCount += 1;
      } else {
        bankTotals.set(pay.bankName, {
          bankId: pay.bankId,
          bankName: pay.bankName,
          totalCollected: round2(pay.amount),
          paymentCount: 1,
        });
      }
    }

    const bankBreakdown = Array.from(bankTotals.values()).sort(
      (a, b) => b.totalCollected - a.totalCollected
    );

    return {
      totalOutstanding,
      totalCollected,
      activeCount,
      overdueCount,
      dueTodayCount,
      overdueAndDueCount: overdueCount + dueTodayCount,
      settledCount,
      bankBreakdown,
    };
  }, [enrichedClients, payments]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedClients
      .filter(({ client, metrics }) => {
        if (filterMode === 'pending' && !(client.status === 'active' && metrics.outstandingBalance > 0)) {
          return false;
        }
        if (
          filterMode === 'overdue' &&
          !(client.status === 'active' && (metrics.stage === 'overdue' || metrics.stage === 'due-today'))
        ) {
          return false;
        }
        if (filterMode === 'settled' && client.status !== 'settled') {
          return false;
        }

        if (!q) return true;
        return (
          client.fullName.toLowerCase().includes(q) ||
          client.ledgerId.toLowerCase().includes(q) ||
          client.mobile.includes(q)
        );
      })
      .sort((a, b) => {
        const rank = (s: ClientCycleMetrics['stage']) =>
          s === 'overdue' ? 0 : s === 'due-today' ? 1 : s === 'active' ? 2 : 3;
        const diff = rank(a.metrics.stage) - rank(b.metrics.stage);
        if (diff !== 0) return diff;
        const aPayments = paymentsByClient.get(a.client.id);
        const bPayments = paymentsByClient.get(b.client.id);
        const aTime = new Date(aPayments?.[0]?.paymentDate ?? a.client.disbursedAt).getTime();
        const bTime = new Date(bPayments?.[0]?.paymentDate ?? b.client.disbursedAt).getTime();
        return bTime - aTime;
      });
  }, [enrichedClients, filterMode, searchTerm, paymentsByClient]);

  const userUpiId = profile?.upiId?.trim() || '';

  return (
    <div className="space-y-4">
      {toast && (
        <div
          role="status"
          className="rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-xs sm:text-sm font-medium text-[#10B981] flex items-center justify-between gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Net Balance Summary Card */}
      <section
        aria-label="Net balance summary"
        className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl overflow-hidden"
      >
        <div className="p-4 sm:p-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-[#94A3B8]">
              Net Receivable Balance
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
              {portfolioSummary.activeCount}{' '}
              {portfolioSummary.activeCount === 1 ? 'Active Account' : 'Active Accounts'}
            </p>
          </div>

          <div className="flex items-start gap-2.5 shrink-0">
            <div className="text-right">
              <p
                className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${
                  portfolioSummary.totalOutstanding > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'
                }`}
              >
                {formatINR(portfolioSummary.totalOutstanding, hideAmounts)}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] mt-0.5">
                {portfolioSummary.totalOutstanding > 0 ? 'Pending Due' : 'All Settled'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleHideAmounts}
              aria-pressed={hideAmounts}
              aria-label={hideAmounts ? 'Show amounts' : 'Hide amounts'}
              title={hideAmounts ? 'Show amounts' : 'Hide amounts'}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
            >
              {hideAmounts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Secondary Green Collected Indicator + Expandable Bank-wise Breakdown */}
        <div className="border-t border-[#E2E8F0] dark:border-[#2C2C35]">
          <button
            type="button"
            onClick={() => setShowBankBreakdown((prev) => !prev)}
            aria-expanded={showBankBreakdown}
            className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-[#25252D]"
          >
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">Total Collected</span>
              <span className="font-mono tabular-nums font-bold text-[#10B981]">
                {formatINR(portfolioSummary.totalCollected, hideAmounts)}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
              <span>Bank Breakdown</span>
              {showBankBreakdown ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {showBankBreakdown && (
            <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B]">
              {portfolioSummary.bankBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-2">
                  No repayments credited yet. Recorded credits appear here by receiving bank or cash account.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
                  {portfolioSummary.bankBreakdown.map((item) => (
                    <div
                      key={item.bankName}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Landmark className="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8] shrink-0" />
                        <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {item.bankName}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-bold text-[#10B981] shrink-0">
                        {formatINR(item.totalCollected, hideAmounts)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Overdue Alert Banner directly below Net Balance card */}
      {portfolioSummary.overdueAndDueCount > 0 && (
        <button
          type="button"
          onClick={() => setFilterMode((prev) => (prev === 'overdue' ? 'all' : 'overdue'))}
          className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-left ${
            filterMode === 'overdue'
              ? 'border-[#EF4444] bg-[#EF4444]/15'
              : 'border-[#EF4444]/40 bg-[#EF4444]/10 hover:bg-[#EF4444]/15'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span className="text-xs sm:text-sm font-semibold text-[#EF4444] truncate">
              Overdue Reminders Pending · {portfolioSummary.overdueAndDueCount}{' '}
              {portfolioSummary.overdueAndDueCount === 1 ? 'Account' : 'Accounts'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EF4444] whitespace-nowrap shrink-0">
            {filterMode === 'overdue' ? 'Show All' : 'Filter Now'}
            <ChevronRight className="w-4 h-4" />
          </span>
        </button>
      )}

      {/* Search & Quick Filter Bar */}
      <section aria-label="Search and filter clients" className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by client name, mobile number, or Ledger ID..."
            aria-label="Search clients"
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-slate-500 dark:focus:border-[#94A3B8]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: 'All', count: clients.length },
              { id: 'pending', label: 'Pending Due', count: portfolioSummary.activeCount },
              { id: 'overdue', label: 'Overdue', count: portfolioSummary.overdueAndDueCount },
              { id: 'settled', label: 'Settled', count: portfolioSummary.settledCount },
            ] as Array<{ id: FilterMode; label: string; count: number }>
          ).map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3.5 min-h-[36px] rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0F172A] bg-[#0F172A] text-white dark:border-[#F8FAFC] dark:bg-[#F8FAFC] dark:text-[#121212]'
                    : 'border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </section>

      {/* WhatsApp-Style Client List */}
      <section
        aria-label="Client ledger list"
        className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl overflow-hidden"
      >
        {dataLoading ? (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#2C2C35]">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="p-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-slate-200 dark:bg-[#2C2C35]" />
                  <div className="space-y-2">
                    <div className="h-4 w-36 bg-slate-200 dark:bg-[#2C2C35] rounded" />
                    <div className="h-3 w-52 bg-slate-100 dark:bg-[#25252D] rounded" />
                  </div>
                </div>
                <div className="h-5 w-20 bg-slate-200 dark:bg-[#2C2C35] rounded" />
              </div>
            ))}
          </div>
        ) : clients.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              No client accounts recorded yet
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-[#94A3B8] max-w-md mx-auto">
              Tap the New Entry button to log your first credit account and track due dates, bank collections, and UPI statements automatically.
            </p>
            <button
              type="button"
              onClick={onOpenNewEntry}
              className="mt-5 inline-flex items-center justify-center gap-2 px-5 h-11 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-200"
            >
              <Plus className="w-4 h-4" />
              Add First Entry
            </button>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-600 dark:text-[#94A3B8]">
              No client accounts match your search or filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setFilterMode('all');
              }}
              className="mt-3 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#2C2C35]">
            {filteredRows.map(({ client, metrics }) => {
              const clientPayments = paymentsByClient.get(client.id) ?? [];
              const lastActivityIso = clientPayments[0]?.paymentDate ?? client.disbursedAt;
              const isSettled = client.status === 'settled' || metrics.outstandingBalance <= 0;
              const isOverdue = !isSettled && metrics.stage === 'overdue';
              const isDueToday = !isSettled && metrics.stage === 'due-today';

              const cycleInlineText = isSettled
                ? 'Settled'
                : isOverdue
                  ? `${metrics.daysLate} ${metrics.daysLate === 1 ? 'Day' : 'Days'} Late`
                  : isDueToday
                    ? `Due Today · ${metrics.durationDays}d`
                    : `${metrics.elapsedDays} / ${metrics.durationDays} Days`;

              const cycleInlineColor = isOverdue
                ? 'text-[#EF4444] font-semibold'
                : isDueToday
                  ? 'text-[#F59E0B] font-semibold'
                  : isSettled
                    ? 'text-[#10B981] font-medium'
                    : 'text-slate-500 dark:text-[#94A3B8]';

              const reminderText = metrics.showReminderActions
                ? buildReminderMessage({
                    client,
                    metrics,
                    businessName: effectiveBusinessName,
                    upiId: userUpiId,
                  })
                : '';

              return (
                <div
                  key={client.id}
                  className="hover:bg-slate-50 dark:hover:bg-[#25252D]/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setDetailTarget({ client, metrics })}
                    className="w-full px-4 sm:px-5 py-3.5 min-h-[68px] flex items-center justify-between gap-3 text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-400"
                  >
                    {/* Left: Circular Initial Avatar + subtle OVERDUE / DUE tag */}
                    <div className="flex flex-col items-center shrink-0 w-12">
                      <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-[#2C2C35] border border-[#E2E8F0] dark:border-[#3A3A46] flex items-center justify-center text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
                        {getInitials(client.fullName)}
                      </div>
                      {isOverdue && (
                        <span className="mt-1 text-[9px] font-bold tracking-wider text-[#EF4444] leading-none">
                          OVERDUE
                        </span>
                      )}
                      {isDueToday && (
                        <span className="mt-1 text-[9px] font-bold tracking-wider text-[#F59E0B] leading-none">
                          DUE
                        </span>
                      )}
                    </div>

                    {/* Middle: Bold Name + Single Compact Metadata Line */}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {client.fullName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8] truncate">
                        <span className="font-mono">{client.ledgerId}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatCompactDate(lastActivityIso)}</span>
                        <span aria-hidden="true"> · </span>
                        <span className={cycleInlineColor}>{cycleInlineText}</span>
                      </p>
                    </div>

                    {/* Right: Strict Signal Balance Amount */}
                    <div className="text-right shrink-0 pl-2">
                      {isSettled ? (
                        <>
                          <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#10B981]">
                            {hideAmounts ? '₹ ••••••' : '₹0'}
                          </p>
                          <p className="text-[11px] font-semibold text-[#10B981]">Settled</p>
                        </>
                      ) : (
                        <>
                          <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#EF4444]">
                            {formatINR(metrics.outstandingBalance, hideAmounts)}
                          </p>
                          <p className="text-[11px] font-semibold text-[#EF4444]">Due</p>
                        </>
                      )}
                    </div>
                  </button>

                  {/* Quick One-Click SMS & WhatsApp Reminders Bar when viewing Overdue filter */}
                  {filterMode === 'overdue' && metrics.showReminderActions && (
                    <div className="px-4 sm:px-5 pb-3 flex items-center justify-end gap-2">
                      <a
                        href={buildSmsHref(client.mobile, reminderText)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#2C2C35] whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Send SMS
                      </a>
                      <a
                        href={buildWhatsAppHref(client.mobile, reminderText)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-[#10B981] text-xs font-semibold text-white hover:bg-emerald-600 whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Floating "+ New Entry" Action Button on Ledger Screen */}
      <button
        type="button"
        onClick={onOpenNewEntry}
        className="fixed bottom-20 right-4 md:bottom-8 md:right-8 z-30 inline-flex items-center justify-center gap-2 px-5 h-12 rounded-full bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-sm font-semibold shadow-lg hover:bg-slate-800 dark:hover:bg-slate-200 active:scale-[0.98] whitespace-nowrap"
      >
        <Plus className="w-4 h-4 stroke-[2.5]" />
        <span>New Entry</span>
      </button>

      {/* Client Detail Sheet */}
      {detailTarget && (
        <ClientDetailModal
          client={detailTarget.client}
          metrics={detailTarget.metrics}
          clientPayments={paymentsByClient.get(detailTarget.client.id) ?? []}
          onClose={() => setDetailTarget(null)}
          onOpenPayment={() => {
            const target = detailTarget;
            setDetailTarget(null);
            setPaymentTarget(target);
          }}
          onDeleted={(msg) => showToast(msg)}
        />
      )}

      {/* Record Payment Modal */}
      {paymentTarget && (
        <RecordPaymentModal
          client={paymentTarget.client}
          metrics={paymentTarget.metrics}
          onClose={() => setPaymentTarget(null)}
          onRecorded={(msg) => showToast(msg)}
        />
      )}
    </div>
  );
};
