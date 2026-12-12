import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Landmark, Search } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { formatDateTime, formatINR, round2 } from '../lib/ledgerMath';
import type { BankCollectionSummary } from '../types/ledger';

export const CollectionTab: React.FC = () => {
  const { payments, banks, hideAmounts, toggleHideAmounts, dataLoading } = useLedger();
  const [selectedBankName, setSelectedBankName] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const { totalCollected, bankSummaries } = useMemo(() => {
    let total = 0;
    const map = new Map<string, BankCollectionSummary>();

    for (const bank of banks) {
      map.set(bank.name, {
        bankId: bank.id,
        bankName: bank.name,
        totalCollected: 0,
        paymentCount: 0,
      });
    }

    for (const pay of payments) {
      total = round2(total + pay.amount);
      const existing = map.get(pay.bankName);
      if (existing) {
        existing.totalCollected = round2(existing.totalCollected + pay.amount);
        existing.paymentCount += 1;
      } else {
        map.set(pay.bankName, {
          bankId: pay.bankId,
          bankName: pay.bankName,
          totalCollected: round2(pay.amount),
          paymentCount: 1,
        });
      }
    }

    const summaries = Array.from(map.values()).sort(
      (a, b) => b.totalCollected - a.totalCollected
    );

    return { totalCollected: total, bankSummaries: summaries };
  }, [payments, banks]);

  const filteredPayments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return payments.filter((pay) => {
      if (selectedBankName !== 'ALL' && pay.bankName !== selectedBankName) {
        return false;
      }
      if (!q) return true;
      return (
        pay.clientName.toLowerCase().includes(q) ||
        pay.ledgerId.toLowerCase().includes(q) ||
        pay.bankName.toLowerCase().includes(q) ||
        pay.note.toLowerCase().includes(q)
      );
    });
  }, [payments, selectedBankName, searchTerm]);

  const filteredTotal = useMemo(
    () => round2(filteredPayments.reduce((sum, p) => sum + p.amount, 0)),
    [filteredPayments]
  );

  return (
    <div className="space-y-5">
      {/* Total Collected Hero Summary */}
      <section
        aria-label="Total collected summary"
        className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 flex items-start justify-between gap-4"
      >
        <div>
          <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-[#94A3B8]">
            Total Collected / Credited
          </p>
          <p className="mt-1.5 text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight text-[#10B981]">
            {formatINR(totalCollected, hideAmounts)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
            {payments.length} {payments.length === 1 ? 'repayment entry' : 'repayment entries'} across{' '}
            {bankSummaries.length} {bankSummaries.length === 1 ? 'account' : 'accounts'}
          </p>
        </div>

        <button
          type="button"
          onClick={toggleHideAmounts}
          aria-pressed={hideAmounts}
          aria-label={hideAmounts ? 'Show amounts' : 'Hide amounts'}
          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
        >
          {hideAmounts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </button>
      </section>

      {/* Bank-wise Filter Grid */}
      <section aria-label="Bank account collection totals" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setSelectedBankName('ALL')}
          className={`p-3.5 rounded-xl border text-left ${
            selectedBankName === 'ALL'
              ? 'border-[#0F172A] dark:border-[#F8FAFC] bg-white dark:bg-[#1E1E24]'
              : 'border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] opacity-80 hover:opacity-100'
          }`}
        >
          <p className="text-xs font-semibold text-slate-600 dark:text-[#94A3B8] truncate">
            All Accounts
          </p>
          <p className="mt-1.5 font-mono tabular-nums text-base font-bold text-[#10B981]">
            {formatINR(totalCollected, hideAmounts)}
          </p>
          <p className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8]">
            {payments.length} credits
          </p>
        </button>

        {bankSummaries.map((bank) => {
          const isSelected = selectedBankName === bank.bankName;
          return (
            <button
              key={bank.bankName}
              type="button"
              onClick={() => setSelectedBankName(bank.bankName)}
              className={`p-3.5 rounded-xl border text-left ${
                isSelected
                  ? 'border-[#0F172A] dark:border-[#F8FAFC] bg-white dark:bg-[#1E1E24]'
                  : 'border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                <Landmark className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{bank.bankName}</span>
              </div>
              <p className="mt-1.5 font-mono tabular-nums text-base font-bold text-[#10B981]">
                {formatINR(bank.totalCollected, hideAmounts)}
              </p>
              <p className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#94A3B8]">
                {bank.paymentCount} {bank.paymentCount === 1 ? 'credit' : 'credits'}
              </p>
            </button>
          );
        })}
      </section>

      {/* Search Bar & Collection History List */}
      <section
        aria-label="Collection history"
        className="bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl overflow-hidden"
      >
        <div className="p-4 border-b border-[#E2E8F0] dark:border-[#2C2C35] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by client name, Ledger ID, bank, or note..."
              aria-label="Search collection history"
              className="w-full h-10 pl-10 pr-3.5 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-slate-500 dark:focus:border-[#94A3B8]"
            />
          </div>
          <div className="text-xs text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
            Showing {filteredPayments.length} ·{' '}
            <strong className="font-mono tabular-nums text-[#10B981]">
              {formatINR(filteredTotal, hideAmounts)}
            </strong>
          </div>
        </div>

        {dataLoading ? (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#2C2C35]">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="p-4 flex items-center justify-between animate-pulse">
                <div className="space-y-2">
                  <div className="h-4 w-40 bg-slate-200 dark:bg-[#2C2C35] rounded" />
                  <div className="h-3 w-56 bg-slate-100 dark:bg-[#25252D] rounded" />
                </div>
                <div className="h-5 w-20 bg-slate-200 dark:bg-[#2C2C35] rounded" />
              </div>
            ))}
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              No repayments recorded{selectedBankName !== 'ALL' ? ` in ${selectedBankName}` : ''}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              When you record partial or full payments from the Ledger tab, every bank-wise credit appears here automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#2C2C35]">
            {filteredPayments.map((pay) => (
              <div
                key={pay.id}
                className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                      {pay.clientName}
                    </p>
                    <span className="font-mono text-xs text-slate-500 dark:text-[#94A3B8] shrink-0">
                      {pay.ledgerId}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8] truncate">
                    <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                      {pay.bankName}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono">{formatDateTime(pay.paymentDate)}</span>
                    {pay.note && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{pay.note}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#10B981]">
                    +{formatINR(pay.amount, hideAmounts)}
                  </p>
                  <p className="text-[11px] font-medium text-[#10B981]">Credited</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
