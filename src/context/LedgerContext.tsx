import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  DEFAULT_BUSINESS_NAME,
  generateSafeId,
  MOBILE_10_REGEX,
  round2,
  UPI_ID_REGEX,
} from '../lib/ledgerMath';
import type {
  BankAccount,
  BankAccountType,
  ClientLedger,
  PaymentRecord,
  RepaymentMode,
  UserProfile,
  UserQrAsset,
} from '../types/ledger';

interface NewClientInput {
  fullName: string;
  mobile: string;
  email: string;
  principalAmount: number;
  interestRate: number;
  durationDays: number;
  disbursedAt: string;
  repaymentMode: RepaymentMode;
  clientUpiId: string;
  notes: string;
}

interface RecordPaymentInput {
  client: ClientLedger;
  amount: number;
  bank: BankAccount;
  paymentDate: string;
  note: string;
  markSettled: boolean;
}

interface NewBankInput {
  name: string;
  type: BankAccountType;
  accountHint: string;
  isDefault: boolean;
}

interface LedgerContextValue {
  user: User | null;
  authReady: boolean;
  dataLoading: boolean;
  authError: string | null;
  profile: UserProfile | null;
  qrAsset: UserQrAsset | null;
  banks: BankAccount[];
  clients: ClientLedger[];
  payments: PaymentRecord[];
  nowMs: number;
  hideAmounts: boolean;
  effectiveBusinessName: string;
  nextLedgerIdPreview: string;
  toggleHideAmounts: () => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  createClientEntry: (input: NewClientInput) => Promise<ClientLedger>;
  recordPayment: (input: RecordPaymentInput) => Promise<PaymentRecord>;
  deleteClientEntry: (client: ClientLedger) => Promise<void>;
  updateProfileSettings: (input: { businessName: string; upiId: string }) => Promise<void>;
  saveCustomQrAsset: (qrDataUrl: string, fileName: string) => Promise<void>;
  removeCustomQrAsset: () => Promise<void>;
  addBankAccount: (input: NewBankInput) => Promise<void>;
  updateBankAccount: (bank: BankAccount, updates: Partial<NewBankInput>) => Promise<void>;
  deleteBankAccount: (bankId: string) => Promise<void>;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

const HIDE_AMOUNTS_KEY = 'apex_ledger_hide_amounts_v1';

export const LedgerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [qrAsset, setQrAsset] = useState<UserQrAsset | null>(null);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [clients, setClients] = useState<ClientLedger[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [hideAmounts, setHideAmounts] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HIDE_AMOUNTS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  if (fatalError) {
    throw fatalError;
  }

  // Keep automated 30-day cycle clock continuously updated even across app backgrounding
  useEffect(() => {
    const syncClock = () => setNowMs(Date.now());
    const interval = window.setInterval(syncClock, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const toggleHideAmounts = useCallback(() => {
    setHideAmounts((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(HIDE_AMOUNTS_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setQrAsset(null);
        setBanks([]);
        setClients([]);
        setPayments([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  // Initialize new user profile & starter receiving accounts once if missing, then attach live listeners
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;

    let cancelled = false;
    const unsubscribers: Array<() => void> = [];
    setDataLoading(true);

    const bootstrapAndSubscribe = async () => {
      const profileRef = doc(db, 'users', uid);

      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists() && !cancelled) {
          const batch = writeBatch(db);
          batch.set(profileRef, {
            userId: uid,
            businessName: '',
            upiId: '',
            nextLedgerSeq: 1001,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const cashId = 'bank_cash_default';
          const primaryId = 'bank_primary_default';

          batch.set(doc(db, 'users', uid, 'banks', primaryId), {
            id: primaryId,
            userId: uid,
            name: 'Primary Bank',
            type: 'bank',
            accountHint: 'Savings / UPI',
            isDefault: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          batch.set(doc(db, 'users', uid, 'banks', cashId), {
            id: cashId,
            userId: uid,
            name: 'Cash',
            type: 'cash',
            accountHint: 'Hand Cash',
            isDefault: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          await batch.commit();
        }
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          } catch (wrapped) {
            setFatalError(wrapped as Error);
          }
          return;
        }
      }

      if (cancelled) return;

      let loadedProfile = false;
      let loadedClients = false;
      let loadedBanks = false;
      let loadedPayments = false;

      const checkReady = () => {
        if (loadedProfile && loadedClients && loadedBanks && loadedPayments && !cancelled) {
          setDataLoading(false);
        }
      };

      // 1. User Profile listener
      unsubscribers.push(
        onSnapshot(
          profileRef,
          (snapshot) => {
            if (snapshot.exists()) {
              setProfile(snapshot.data() as UserProfile);
            }
            loadedProfile = true;
            checkReady();
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.GET, `users/${uid}`);
            } catch (wrapped) {
              setFatalError(wrapped as Error);
            }
          }
        )
      );

      // 2. Private QR asset listener
      const qrRef = doc(db, 'users', uid, 'private', 'qr_asset');
      unsubscribers.push(
        onSnapshot(
          qrRef,
          (snapshot) => {
            setQrAsset(snapshot.exists() ? (snapshot.data() as UserQrAsset) : null);
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.GET, `users/${uid}/private/qr_asset`);
            } catch (wrapped) {
              setFatalError(wrapped as Error);
            }
          }
        )
      );

      // 3. Banks listener (bounded & scoped with where('userId', '==', uid))
      const banksPath = `users/${uid}/banks`;
      const banksQuery = query(
        collection(db, banksPath),
        where('userId', '==', uid),
        limit(50)
      );
      unsubscribers.push(
        onSnapshot(
          banksQuery,
          (snapshot) => {
            const list = snapshot.docs.map((d) => d.data() as BankAccount);
            list.sort((a, b) => {
              if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
              return a.name.localeCompare(b.name);
            });
            setBanks(list);
            loadedBanks = true;
            checkReady();
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, banksPath);
            } catch (wrapped) {
              setFatalError(wrapped as Error);
            }
          }
        )
      );

      // 4. Clients listener (bounded & scoped)
      const clientsPath = `users/${uid}/clients`;
      const clientsQuery = query(
        collection(db, clientsPath),
        where('userId', '==', uid),
        limit(250)
      );
      unsubscribers.push(
        onSnapshot(
          clientsQuery,
          (snapshot) => {
            const list = snapshot.docs.map((d) => d.data() as ClientLedger);
            list.sort((a, b) => new Date(b.disbursedAt).getTime() - new Date(a.disbursedAt).getTime());
            setClients(list);
            loadedClients = true;
            checkReady();
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, clientsPath);
            } catch (wrapped) {
              setFatalError(wrapped as Error);
            }
          }
        )
      );

      // 5. Payments listener (bounded & scoped)
      const paymentsPath = `users/${uid}/payments`;
      const paymentsQuery = query(
        collection(db, paymentsPath),
        where('userId', '==', uid),
        limit(500)
      );
      unsubscribers.push(
        onSnapshot(
          paymentsQuery,
          (snapshot) => {
            const list = snapshot.docs.map((d) => d.data() as PaymentRecord);
            list.sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());
            setPayments(list);
            loadedPayments = true;
            checkReady();
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, paymentsPath);
            } catch (wrapped) {
              setFatalError(wrapped as Error);
            }
          }
        )
      );
    };

    void bootstrapAndSubscribe();

    return () => {
      cancelled = true;
      unsubscribers.forEach((fn) => fn());
    };
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in window was closed. Click below to try again.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
      } else {
        setAuthError('Unable to sign in right now. Please check your connection and try again.');
      }
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const createClientEntry = useCallback(
    async (input: NewClientInput): Promise<ClientLedger> => {
      if (!uid || !profile) {
        throw new Error('Account profile is not ready yet.');
      }

      const fullName = input.fullName.trim().slice(0, 100);
      const mobile = input.mobile.replace(/\D/g, '');
      const email = input.email.trim().slice(0, 120);
      const clientUpiId = input.clientUpiId.trim().slice(0, 80);
      const notes = input.notes.trim().slice(0, 300);
      const principalAmount = round2(Number(input.principalAmount));
      const interestRate = round2(Number(input.interestRate));
      const durationDays = Math.round(Number(input.durationDays));

      if (fullName.length < 2) {
        throw new Error('Client full name must be at least 2 characters.');
      }
      if (!MOBILE_10_REGEX.test(mobile)) {
        throw new Error('Mobile number must be exactly 10 digits.');
      }
      if (!(principalAmount > 0 && principalAmount <= 100_000_000)) {
        throw new Error('Enter a valid principal amount greater than 0.');
      }
      if (!(interestRate >= 0 && interestRate <= 100)) {
        throw new Error('Return rate must be between 0% and 100%.');
      }
      if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3650) {
        throw new Error('Duration / Cycle must be between 1 and 3,650 days.');
      }

      const seq = Math.max(1001, Math.floor(profile.nextLedgerSeq || 1001));
      const ledgerId = `SKY-${seq}`;
      const clientId = generateSafeId('cli');
      const disbursedIso = new Date(input.disbursedAt).toISOString();

      const clientDoc: ClientLedger = {
        id: clientId,
        userId: uid,
        ledgerId,
        fullName,
        mobile,
        email,
        principalAmount,
        interestRate,
        durationDays,
        disbursedAt: disbursedIso,
        repaymentMode: input.repaymentMode,
        clientUpiId,
        totalPaid: 0,
        status: 'active',
        notes,
      };

      const batch = writeBatch(db);
      const clientPath = `users/${uid}/clients/${clientId}`;

      batch.set(doc(db, 'users', uid, 'clients', clientId), {
        ...clientDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'users', uid), {
        nextLedgerSeq: seq + 1,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        return clientDoc;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, clientPath);
      }
    },
    [uid, profile]
  );

  const recordPayment = useCallback(
    async (input: RecordPaymentInput): Promise<PaymentRecord> => {
      if (!uid) throw new Error('Not authenticated.');
      const amount = round2(Number(input.amount));
      if (!(amount > 0 && amount <= 100_000_000)) {
        throw new Error('Payment amount must be greater than 0.');
      }
      if (input.client.status === 'settled') {
        throw new Error('This account is already settled.');
      }

      const paymentId = generateSafeId('pay');
      const paymentIso = new Date(input.paymentDate).toISOString();
      const newTotalPaid = round2(input.client.totalPaid + amount);
      const nextStatus = input.markSettled ? 'settled' : 'active';

      const paymentRecord: PaymentRecord = {
        id: paymentId,
        userId: uid,
        clientId: input.client.id,
        ledgerId: input.client.ledgerId,
        clientName: input.client.fullName,
        amount,
        bankId: input.bank.id,
        bankName: input.bank.name.slice(0, 60),
        paymentDate: paymentIso,
        note: input.note.trim().slice(0, 200),
      };

      const batch = writeBatch(db);
      const paymentPath = `users/${uid}/payments/${paymentId}`;

      batch.set(doc(db, 'users', uid, 'payments', paymentId), {
        ...paymentRecord,
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'users', uid, 'clients', input.client.id), {
        totalPaid: newTotalPaid,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        return paymentRecord;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, paymentPath);
      }
    },
    [uid]
  );

  const deleteClientEntry = useCallback(
    async (client: ClientLedger) => {
      if (!uid) return;
      if (client.totalPaid > 0) {
        throw new Error('Accounts with recorded payments cannot be deleted to preserve ledger history.');
      }
      const path = `users/${uid}/clients/${client.id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'clients', client.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const updateProfileSettings = useCallback(
    async (input: { businessName: string; upiId: string }) => {
      if (!uid) return;
      const businessName = input.businessName.trim().slice(0, 80);
      const upiId = input.upiId.trim().slice(0, 80);

      if (!UPI_ID_REGEX.test(upiId)) {
        throw new Error('Enter a valid UPI ID in handle@provider format.');
      }

      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          businessName,
          upiId,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const saveCustomQrAsset = useCallback(
    async (qrDataUrl: string, fileName: string) => {
      if (!uid) return;
      if (qrDataUrl.length > 200_000) {
        throw new Error('QR image is too large after compression. Please choose a smaller image.');
      }
      const path = `users/${uid}/private/qr_asset`;
      try {
        await setDoc(doc(db, 'users', uid, 'private', 'qr_asset'), {
          userId: uid,
          qrDataUrl,
          fileName: fileName.trim().slice(0, 120) || 'custom-upi-qr.jpg',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid]
  );

  const removeCustomQrAsset = useCallback(async () => {
    if (!uid) return;
    const path = `users/${uid}/private/qr_asset`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'private', 'qr_asset'));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, [uid]);

  const addBankAccount = useCallback(
    async (input: NewBankInput) => {
      if (!uid) return;
      const name = input.name.trim().slice(0, 60);
      const accountHint = input.accountHint.trim().slice(0, 40);
      if (!name) throw new Error('Bank account name is required.');

      const bankId = generateSafeId('bank');
      const batch = writeBatch(db);

      if (input.isDefault) {
        for (const existingBank of banks) {
          if (existingBank.isDefault) {
            batch.update(doc(db, 'users', uid, 'banks', existingBank.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      batch.set(doc(db, 'users', uid, 'banks', bankId), {
        id: bankId,
        userId: uid,
        name,
        type: input.type,
        accountHint,
        isDefault: input.isDefault || banks.length === 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const path = `users/${uid}/banks/${bankId}`;
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, banks]
  );

  const updateBankAccount = useCallback(
    async (bank: BankAccount, updates: Partial<NewBankInput>) => {
      if (!uid) return;
      const batch = writeBatch(db);

      if (updates.isDefault) {
        for (const other of banks) {
          if (other.id !== bank.id && other.isDefault) {
            batch.update(doc(db, 'users', uid, 'banks', other.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      const payload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.name !== undefined) payload.name = updates.name.trim().slice(0, 60);
      if (updates.type !== undefined) payload.type = updates.type;
      if (updates.accountHint !== undefined) payload.accountHint = updates.accountHint.trim().slice(0, 40);
      if (updates.isDefault !== undefined) payload.isDefault = updates.isDefault;

      batch.update(doc(db, 'users', uid, 'banks', bank.id), payload);

      const path = `users/${uid}/banks/${bank.id}`;
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, banks]
  );

  const deleteBankAccount = useCallback(
    async (bankId: string) => {
      if (!uid) return;
      if (banks.length <= 1) {
        throw new Error('Keep at least one receiving account configured.');
      }
      const path = `users/${uid}/banks/${bankId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'banks', bankId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, banks.length]
  );

  const effectiveBusinessName = useMemo(
    () => profile?.businessName?.trim() || DEFAULT_BUSINESS_NAME,
    [profile?.businessName]
  );

  const nextLedgerIdPreview = useMemo(
    () => `SKY-${Math.max(1001, Math.floor(profile?.nextLedgerSeq || 1001))}`,
    [profile?.nextLedgerSeq]
  );

  const value = useMemo<LedgerContextValue>(
    () => ({
      user,
      authReady,
      dataLoading,
      authError,
      profile,
      qrAsset,
      banks,
      clients,
      payments,
      nowMs,
      hideAmounts,
      effectiveBusinessName,
      nextLedgerIdPreview,
      toggleHideAmounts,
      signInWithGoogle,
      logout,
      createClientEntry,
      recordPayment,
      deleteClientEntry,
      updateProfileSettings,
      saveCustomQrAsset,
      removeCustomQrAsset,
      addBankAccount,
      updateBankAccount,
      deleteBankAccount,
    }),
    [
      user,
      authReady,
      dataLoading,
      authError,
      profile,
      qrAsset,
      banks,
      clients,
      payments,
      nowMs,
      hideAmounts,
      effectiveBusinessName,
      nextLedgerIdPreview,
      toggleHideAmounts,
      signInWithGoogle,
      logout,
      createClientEntry,
      recordPayment,
      deleteClientEntry,
      updateProfileSettings,
      saveCustomQrAsset,
      removeCustomQrAsset,
      addBankAccount,
      updateBankAccount,
      deleteBankAccount,
    ]
  );

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
};

export function useLedger(): LedgerContextValue {
  const ctx = useContext(LedgerContext);
  if (!ctx) {
    throw new Error('useLedger must be used inside LedgerProvider');
  }
  return ctx;
}
