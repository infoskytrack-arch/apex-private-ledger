import type { ClientCycleMetrics, ClientLedger, CycleStage } from '../types/ledger';

export const DEFAULT_BUSINESS_NAME = 'Apex Private Ledger';
export const DEFAULT_RETURN_RATE = 10;
export const CYCLE_DAYS = 30;
export const MS_PER_DAY = 86_400_000;

export const UPI_ID_REGEX = /^$|^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z0-9]{2,32}$/;
export const MOBILE_10_REGEX = /^[0-9]{10}$/;
export const LEDGER_ID_REGEX = /^SKY-[0-9]{4,8}$/;
export const SAFE_DOC_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number, hideAmounts = false): string {
  if (hideAmounts) {
    return '₹ ••••••';
  }
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safe - Math.round(safe)) > 0.005;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatINRPlain(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safe - Math.round(safe)) > 0.005;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
  return `Rs. ${formatted}`;
}

export function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function toLocalDateTimeInputValue(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Automated Flexible Cycle & Late Indicator Engine.
 * Compares exact elapsed days from disbursement timestamp against each client's custom durationDays.
 */
export function computeClientMetrics(
  client: ClientLedger,
  nowMs: number = Date.now()
): ClientCycleMetrics {
  const durationDays = Math.max(
    1,
    Math.min(3650, Math.round(client.durationDays ?? CYCLE_DAYS))
  );
  const disbursedDate = new Date(client.disbursedAt);
  const disbursedMs = Number.isNaN(disbursedDate.getTime()) ? nowMs : disbursedDate.getTime();
  const elapsedMs = Math.max(0, nowMs - disbursedMs);
  const elapsedDays = Math.floor(elapsedMs / MS_PER_DAY);

  const dueDateIso = new Date(disbursedMs + durationDays * MS_PER_DAY).toISOString();
  const principal = round2(client.principalAmount);
  const accruedReturn = round2(principal * (client.interestRate / 100));
  const totalPayable = round2(principal + accruedReturn);
  const totalPaid = round2(client.totalPaid);
  const outstandingBalance =
    client.status === 'settled' ? 0 : Math.max(0, round2(totalPayable - totalPaid));

  let stage: CycleStage;
  let stageLabel: string;
  let daysLate = 0;
  let daysRemaining = 0;

  if (client.status === 'settled' || outstandingBalance <= 0) {
    stage = 'settled';
    stageLabel = 'Settled';
  } else if (elapsedDays > durationDays) {
    stage = 'overdue';
    daysLate = elapsedDays - durationDays;
    stageLabel = `Overdue · ${daysLate} ${daysLate === 1 ? 'Day' : 'Days'} Late`;
  } else if (elapsedDays === durationDays) {
    stage = 'due-today';
    stageLabel = `Due Today · ${durationDays} ${durationDays === 1 ? 'Day' : 'Days'}`;
  } else {
    stage = 'active';
    daysRemaining = durationDays - elapsedDays;
    stageLabel = `Active · ${elapsedDays} / ${durationDays} Days`;
  }

  return {
    durationDays,
    elapsedDays,
    daysLate,
    daysRemaining,
    stage,
    stageLabel,
    principal,
    accruedReturn,
    totalPayable,
    totalPaid,
    outstandingBalance,
    showReminderActions:
      client.status === 'active' && elapsedDays >= durationDays && outstandingBalance > 0,
    dueDateIso,
  };
}

export function buildUpiPayUri(params: {
  upiId: string;
  businessName: string;
  amount: number;
  ledgerId: string;
}): string {
  const cleanUpi = params.upiId.trim();
  const payeeName = (params.businessName.trim() || DEFAULT_BUSINESS_NAME).slice(0, 60);
  const lockedAmount = Math.max(0, round2(params.amount)).toFixed(2);
  const note = `Settlement ${params.ledgerId}`;
  return `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(payeeName)}&am=${lockedAmount}&cu=INR&tn=${encodeURIComponent(note)}`;
}

export function buildReminderMessage(params: {
  client: ClientLedger;
  metrics: ClientCycleMetrics;
  businessName: string;
  upiId: string;
}): string {
  const firm = params.businessName.trim() || DEFAULT_BUSINESS_NAME;
  const payable = formatINR(params.metrics.outstandingBalance);
  const statusNote =
    params.metrics.daysLate > 0
      ? `overdue by ${params.metrics.daysLate} ${params.metrics.daysLate === 1 ? 'day' : 'days'} (Day ${params.metrics.elapsedDays} of ${params.metrics.durationDays}-day cycle)`
      : `due today (${params.metrics.durationDays}-day cycle completed)`;

  const lines = [
    `Dear ${params.client.fullName},`,
    `This is a reminder from ${firm} regarding Ledger ID ${params.client.ledgerId}.`,
    `Your repayment is ${statusNote}.`,
    `Principal: ${formatINR(params.metrics.principal)} | Return (${params.client.interestRate}%): ${formatINR(params.metrics.accruedReturn)}`,
    `Total Payable Balance: ${payable}`,
  ];

  if (params.upiId.trim()) {
    lines.push(`UPI ID for instant payment: ${params.upiId.trim()}`);
  }

  lines.push('Please confirm once settled. Thank you.');
  return lines.join('\n');
}

export function buildSmsHref(mobile: string, message: string): string {
  const digits = mobile.replace(/\D/g, '').slice(-10);
  return `sms:+91${digits}?body=${encodeURIComponent(message)}`;
}

export function buildWhatsAppHref(mobile: string, message: string): string {
  const digits = mobile.replace(/\D/g, '').slice(-10);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}
