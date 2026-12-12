import type { Timestamp } from 'firebase/firestore';

export type NavTab = 'ledger' | 'collection' | 'calci' | 'more';

export type BankAccountType = 'bank' | 'upi' | 'cash';
export type RepaymentMode = 'UPI' | 'Cash';
export type ClientStatus = 'active' | 'settled';

export interface UserProfile {
  userId: string;
  businessName: string;
  upiId: string;
  nextLedgerSeq: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UserQrAsset {
  userId: string;
  qrDataUrl: string;
  fileName: string;
  updatedAt?: Timestamp | null;
}

export interface BankAccount {
  id: string;
  userId: string;
  name: string;
  type: BankAccountType;
  accountHint: string;
  isDefault: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ClientLedger {
  id: string;
  userId: string;
  ledgerId: string;
  fullName: string;
  mobile: string;
  email: string;
  principalAmount: number;
  interestRate: number;
  durationDays?: number;
  disbursedAt: string;
  repaymentMode: RepaymentMode;
  clientUpiId: string;
  totalPaid: number;
  status: ClientStatus;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  clientId: string;
  ledgerId: string;
  clientName: string;
  amount: number;
  bankId: string;
  bankName: string;
  paymentDate: string;
  note: string;
  createdAt?: Timestamp | null;
}

export type CycleStage = 'settled' | 'active' | 'due-today' | 'overdue';

export interface ClientCycleMetrics {
  durationDays: number;
  elapsedDays: number;
  daysLate: number;
  daysRemaining: number;
  stage: CycleStage;
  stageLabel: string;
  principal: number;
  accruedReturn: number;
  totalPayable: number;
  totalPaid: number;
  outstandingBalance: number;
  showReminderActions: boolean;
  dueDateIso: string;
}

export interface BankCollectionSummary {
  bankId: string;
  bankName: string;
  totalCollected: number;
  paymentCount: number;
}
