import React, { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import {
  CYCLE_DAYS,
  DEFAULT_RETURN_RATE,
  formatDateShort,
  formatINR,
  MS_PER_DAY,
  round2,
} from '../lib/ledgerMath';

interface CalciTabProps {
  onApplyToNewEntry: (principal: number, rate: number, days: number) => void;
}

const DAY_PRESETS = [15, 20, 30, 90, 365];

export const CalciTab: React.FC<CalciTabProps> = ({ onApplyToNewEntry }) => {
  const [principalStr, setPrincipalStr] = useState<string>('');
  const [ratePercent, setRatePercent] = useState<number>(DEFAULT_RETURN_RATE);
  const [days, setDays] = useState<number>(CYCLE_DAYS);

  const calc = useMemo(() => {
    const rawPrincipal = Number(principalStr);
    const safePrincipal = Math.max(0, Number.isFinite(rawPrincipal) ? rawPrincipal : 0);
    const safeRate = Math.max(0, Math.min(100, Number.isFinite(ratePercent) ? ratePercent : 0));
    const safeDays = Math.max(1, Math.min(3650, Math.round(Number.isFinite(days) ? days : CYCLE_DAYS)));

    const monthlyReturn = round2(safePrincipal * (safeRate / 100));
    const totalReturn = round2(monthlyReturn * (safeDays / CYCLE_DAYS));
    const totalPayable = round2(safePrincipal + totalReturn);
    const perDayReturn = round2(totalReturn / safeDays);
    const principalSharePct =
      totalPayable > 0 ? Math.round((safePrincipal / totalPayable) * 100) : 100;
    const returnSharePct = 100 - principalSharePct;
    const maturityIso = new Date(Date.now() + safeDays * MS_PER_DAY).toISOString();

    return {
      safePrincipal,
      safeRate,
      safeDays,
      monthlyReturn,
      totalReturn,
      totalPayable,
      perDayReturn,
      principalSharePct,
      returnSharePct,
      maturityIso,
    };
  }, [principalStr, ratePercent, days]);

  const handleReset = () => {
    setPrincipalStr('');
    setRatePercent(DEFAULT_RETURN_RATE);
    setDays(CYCLE_DAYS);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            Return &amp; Repayment Calculator
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Enter a principal amount and adjust return rate and cycle duration to calculate exact settlement figures.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#25252D] whitespace-nowrap transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Controls Column */}
        <div className="lg:col-span-7 bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 sm:p-6 space-y-6">
          {/* Principal Control */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <label
                htmlFor="calci-principal"
                className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Principal Amount (₹)
              </label>
              <div className="relative sm:w-48">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500 dark:text-[#94A3B8]">
                  ₹
                </span>
                <input
                  id="calci-principal"
                  type="number"
                  min={0}
                  max={100000000}
                  step="any"
                  placeholder="Enter amount"
                  value={principalStr}
                  onChange={(e) => setPrincipalStr(e.target.value)}
                  className="w-full h-11 pl-7 pr-3 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] font-mono tabular-nums text-sm font-bold text-right text-[#0F172A] dark:text-[#F8FAFC] placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-[#64748B] focus:bg-white dark:focus:bg-[#1E1E24] focus:outline-none focus:border-[#0F172A] dark:focus:border-[#94A3B8]"
                />
              </div>
            </div>
            <input
              type="range"
              aria-label="Principal amount slider"
              min={0}
              max={200000}
              step={500}
              value={Math.min(200000, Math.max(0, calc.safePrincipal))}
              onChange={(e) => setPrincipalStr(e.target.value)}
              className="ledger-slider"
            />
          </div>

          {/* Return / Interest Rate Control */}
          <div className="space-y-3 pt-4 border-t border-[#E2E8F0] dark:border-[#2C2C35]">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="calci-rate"
                className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Return / Service Fee Rate (% per 30 Days)
              </label>
              <div className="relative w-32 shrink-0">
                <input
                  id="calci-rate"
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={ratePercent}
                  onChange={(e) =>
                    setRatePercent(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="w-full h-10 pl-3 pr-7 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] font-mono tabular-nums text-sm font-bold text-right text-[#0F172A] dark:text-[#F8FAFC] focus:bg-white dark:focus:bg-[#1E1E24] focus:outline-none focus:border-[#0F172A] dark:focus:border-[#94A3B8]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500 dark:text-[#94A3B8]">
                  %
                </span>
              </div>
            </div>
            <input
              type="range"
              aria-label="Return rate slider"
              min={0}
              max={30}
              step={0.5}
              value={Math.min(30, ratePercent)}
              onChange={(e) => setRatePercent(Number(e.target.value))}
              className="ledger-slider"
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 dark:text-[#64748B]">
              <span>0%</span>
              <span>10%</span>
              <span>20%</span>
              <span>30%</span>
            </div>
          </div>

          {/* Duration Control */}
          <div className="space-y-3 pt-4 border-t border-[#E2E8F0] dark:border-[#2C2C35]">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="calci-days"
                className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
              >
                Cycle Duration (Days)
              </label>
              <div className="relative w-32 shrink-0">
                <input
                  id="calci-days"
                  type="number"
                  min={1}
                  max={3650}
                  step={1}
                  value={days}
                  onChange={(e) =>
                    setDays(Math.max(1, Math.min(3650, Math.round(Number(e.target.value) || 1))))
                  }
                  className="w-full h-10 pl-3 pr-11 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] font-mono tabular-nums text-sm font-bold text-right text-[#0F172A] dark:text-[#F8FAFC] focus:bg-white dark:focus:bg-[#1E1E24] focus:outline-none focus:border-[#0F172A] dark:focus:border-[#94A3B8]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-[#94A3B8]">
                  days
                </span>
              </div>
            </div>
            <input
              type="range"
              aria-label="Cycle duration days slider"
              min={1}
              max={365}
              step={1}
              value={Math.min(365, days)}
              onChange={(e) => setDays(Number(e.target.value))}
              className="ledger-slider"
            />
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {DAY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDays(preset)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold border transition-colors ${
                    days === preset
                      ? 'border-[#0F172A] dark:border-[#F8FAFC] bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212]'
                      : 'border-[#E2E8F0] dark:border-[#2C2C35] bg-[#F8FAFC] dark:bg-[#16161B] text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {preset === 365 ? '1 Year (365d)' : `${preset} Days`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Output Column */}
        <div className="lg:col-span-5 bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
              Total Payable after {calc.safeDays} {calc.safeDays === 1 ? 'Day' : 'Days'}
            </p>
            <p className="mt-2 text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              {formatINR(calc.totalPayable)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              Projected settlement date:{' '}
              <strong className="font-mono text-[#0F172A] dark:text-[#F8FAFC]">
                {formatDateShort(calc.maturityIso)}
              </strong>
            </p>

            {/* Clean Proportional Split Bar */}
            <div className="mt-5">
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#2C2C35] overflow-hidden flex">
                <div
                  className="bg-[#0F172A] dark:bg-[#F8FAFC] h-full"
                  style={{ width: `${calc.principalSharePct}%` }}
                />
                <div
                  className="bg-[#10B981] h-full"
                  style={{ width: `${calc.returnSharePct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-[#94A3B8]">
                <span>Principal ({calc.principalSharePct}%)</span>
                <span className="text-[#10B981] font-semibold">
                  Return ({calc.returnSharePct}%)
                </span>
              </div>
            </div>

            <dl className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-[#2C2C35] space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-[#94A3B8]">Principal Disbursed</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {formatINR(calc.safePrincipal)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-[#94A3B8]">
                  Return / Fee ({calc.safeRate}% × {calc.safeDays}/30d)
                </dt>
                <dd className="font-mono tabular-nums font-semibold text-[#10B981]">
                  +{formatINR(calc.totalReturn)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-[#94A3B8]">30-Day Standard Return</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  {formatINR(calc.monthlyReturn)} / 30d
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-[#94A3B8]">Effective Daily Accrual</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  {formatINR(calc.perDayReturn)} / day
                </dd>
              </div>
            </dl>
          </div>

          <button
            type="button"
            onClick={() => onApplyToNewEntry(calc.safePrincipal, calc.safeRate, calc.safeDays)}
            className="w-full h-11 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-sm font-semibold hover:opacity-90 inline-flex items-center justify-center gap-2 transition-opacity"
          >
            <span>Create Entry with These Terms</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
