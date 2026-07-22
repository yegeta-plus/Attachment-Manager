import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { computeEqubEndDate } from "@/utils/ethiopianCalendar";

export type TransactionType =
  | "income" | "expense" | "transfer" | "credit_sale"
  | "equb_payment" | "equb_payout"
  | "loan_payment" | "loan_received" | "recurring";

export type WalletType = "cash" | "bank" | "mobile_money" | "savings";
export type EqubInterval = "weekly" | "monthly" | "every_10_days" | "every_15_days";
export type LoanType = "friend" | "family" | "partner" | "bank";
export type GoalType = "savings" | "revenue" | "profit" | "expense_reduction" | "custom";
export type AssetCondition = "excellent" | "good" | "fair" | "poor";
export type ReceivableStatus = "outstanding" | "partial" | "collected" | "written_off";
export type CalendarEventRecurrence = "none" | "daily" | "weekly" | "monthly";

export interface Wallet {
  id: string; name: string; type: WalletType;
  balance: number; color: string; icon: string;
}
export interface TxSplit {
  walletId: string;
  amount: number;
}
export interface Transaction {
  id: string; type: TransactionType; amount: number;
  walletId: string; toWalletId?: string;
  splits?: TxSplit[];
  category: string; reason: string; date: string;
  createdBy: string; editedBy?: string;
}
export interface EqubPayment {
  id: string; round: number; walletId: string;
  date: string; won: boolean; payoutWalletId?: string;
}
export interface Equb {
  id: string; name: string; members: number;
  contribution: number; startDate: string;
  interval: EqubInterval; currentRound: number;
  active: boolean; payments: EqubPayment[];
}
export interface LoanPayment {
  id: string; amount: number; date: string; walletId: string;
}
export interface Loan {
  id: string; type: LoanType; amount: number;
  remaining: number; lender: string; dueDate: string;
  walletId: string; active: boolean; payments: LoanPayment[];
}
export interface RecurringPayment {
  id: string; name: string; amount: number;
  walletId: string; category: string; interval: string;
  advanceMonths: number; lastPaid: string; active: boolean;
  nextDue: string;
}
export interface Goal {
  id: string; name: string; type: GoalType;
  targetAmount: number; currentAmount: number;
  color: string; completed: boolean; deadline?: string;
}
export interface Asset {
  id: string; name: string; value: number;
  condition: AssetCondition; branch: string; purchaseDate: string;
}
export interface ActivityLog {
  id: string; actor: string; actorRole: string;
  action: "created" | "edited" | "deleted" | "paid" | "transferred";
  entityType: string; entityName: string;
  description: string; timestamp: string; branch: string;
}
export interface UpcomingPayment {
  id: string; name: string; amount: number;
  type: "equb" | "loan" | "recurring" | "receivable"; dueDate: string; daysLeft: number;
}

export interface ReceivableCollection {
  id: string; amount: number; date: string; walletId: string; note?: string;
}
export interface Receivable {
  id: string;
  customerName: string;
  amount: number;
  outstanding: number;
  dueDate?: string;
  category: string;
  status: ReceivableStatus;
  note?: string;
  createdDate: string;
  collections: ReceivableCollection[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  note?: string;
  recurrence: CalendarEventRecurrence;
  reminderDays: number;
  category?: string;
  color?: string;
}

export interface DistributionPartnerShare {
  partnerId: string;
  partnerName: string;
  share: number;
}

export interface DistributionSnapshot {
  id: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  totalDistributable: number;
  totalIncome: number;
  totalExpense: number;
  partnerCount: number;
  perPartnerShare: number;
  partnerShares: DistributionPartnerShare[];
  computedAt: string;
  note?: string;
}

export const DEFAULT_CATEGORIES = [
  "Product Sales", "Service Income", "Consulting", "Salaries",
  "Rent", "Procurement", "IT & Internet", "Utilities", "Transport",
  "Marketing", "Insurance", "Security", "Equb", "Loan", "Transfer", "Other",
];

interface DataContextType {
  wallets: Wallet[];
  transactions: Transaction[];
  equbs: Equb[];
  loans: Loan[];
  recurringPayments: RecurringPayment[];
  goals: Goal[];
  assets: Asset[];
  activityLogs: ActivityLog[];
  categories: string[];
  receivables: Receivable[];
  calendarEvents: CalendarEvent[];
  addWallet: (w: Omit<Wallet, "id">) => void;
  updateWallet: (id: string, w: Partial<Wallet>) => void;
  deleteWallet: (id: string) => void;
  getWallet: (id: string) => Wallet | undefined;
  addTransaction: (tx: Omit<Transaction, "id">) => boolean;
  updateTransaction: (id: string, updates: Partial<Omit<Transaction, "id">>) => void;
  deleteTransaction: (id: string) => void;
  getWeeklyAverageIncome: () => number;
  addEqub: (e: Omit<Equb, "id" | "payments" | "currentRound">) => void;
  payEqubRound: (equbId: string, walletId: string, won: boolean, payoutWalletId?: string, userName?: string, payDate?: string, splits?: TxSplit[]) => boolean;
  addLoan: (l: Omit<Loan, "id" | "remaining" | "payments">) => void;
  payLoan: (loanId: string, amount: number, walletId: string, userName?: string, payDate?: string, splits?: TxSplit[]) => boolean;
  addRecurring: (r: Omit<RecurringPayment, "id">) => void;
  deleteRecurring: (id: string) => void;
  addGoal: (g: Omit<Goal, "id">) => void;
  updateGoalProgress: (id: string, amount: number) => void;
  deleteGoal: (id: string) => void;
  addAsset: (a: Omit<Asset, "id">) => void;
  updateAsset: (id: string, updates: Partial<Omit<Asset, "id">>) => void;
  deleteAsset: (id: string) => void;
  addCategory: (name: string) => boolean;
  updateCategory: (oldName: string, newName: string) => void;
  deleteCategory: (name: string) => void;
  addReceivable: (r: Omit<Receivable, "id" | "outstanding" | "status" | "createdDate" | "collections">) => void;
  collectReceivable: (id: string, amount: number, walletId: string, note?: string, userName?: string) => boolean;
  writeOffReceivable: (id: string) => void;
  deleteReceivable: (id: string) => void;
  distributions: DistributionSnapshot[];
  createBackup: () => Promise<string>;
  listBackups: () => Promise<string[]>;
  restoreBackup: (dateKey: string) => Promise<boolean>;
  addCalendarEvent: (e: Omit<CalendarEvent, "id">) => void;
  updateCalendarEvent: (id: string, updates: Partial<Omit<CalendarEvent, "id">>) => void;
  deleteCalendarEvent: (id: string) => void;
  runDistribution: (params: { periodLabel: string; periodStart: string; periodEnd: string; partners: DistributionPartnerShare[]; note?: string }) => DistributionSnapshot;
  getTotalBalance: () => number;
  getMonthlyIncome: () => number;
  getMonthlyExpense: () => number;
  getLastMonthData: () => { income: number; expense: number };
  getYearToDate: () => { income: number; expense: number; profit: number };
  getHealthScore: () => number;
  getWeeklyData: () => { income: number[]; expense: number[]; labels: string[] };
  getUpcomingPayments: () => UpcomingPayment[];
  getTopCategories: (limit?: number) => { category: string; amount: number; percent: number }[];
  getEqubEndDate: (equb: Equb) => string;
  getOutstandingReceivables: () => number;
}

function genId() { return Date.now().toString() + Math.random().toString(36).substr(2, 9); }
function today() { return new Date().toISOString(); }

const KEYS = {
  wallets: "@pluszone/wallets",
  transactions: "@pluszone/transactions",
  equbs: "@pluszone/equbs",
  loans: "@pluszone/loans",
  recurring: "@pluszone/recurring",
  goals: "@pluszone/goals",
  assets: "@pluszone/assets",
  logs: "@pluszone/logs",
  categories: "@pluszone/categories",
  receivables: "@pluszone/receivables",
  calendarEvents: "@pluszone/calendar_events",
  distributions: "@pluszone/distributions",
  seeded: "@pluszone/seeded_v6",
};

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [equbs, setEqubs] = useState<Equb[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [recurringPayments, setRecurringPayments] = useState<RecurringPayment[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [distributions, setDistributions] = useState<DistributionSnapshot[]>([]);

  useEffect(() => {
    const load = async () => {
      const seeded = await AsyncStorage.getItem(KEYS.seeded);
      if (!seeded) {
        await Promise.all([
          AsyncStorage.setItem(KEYS.wallets, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.transactions, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.equbs, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.loans, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.recurring, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.goals, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.assets, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.logs, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.categories, JSON.stringify(DEFAULT_CATEGORIES)),
          AsyncStorage.setItem(KEYS.receivables, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.calendarEvents, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.distributions, JSON.stringify([])),
          AsyncStorage.setItem(KEYS.seeded, "1"),
        ]);
        setWallets([]); setTransactions([]); setEqubs([]); setLoans([]);
        setRecurringPayments([]); setGoals([]); setAssets([]); setActivityLogs([]);
        setCategories(DEFAULT_CATEGORIES); setReceivables([]); setCalendarEvents([]);
        setDistributions([]);
      } else {
        const [w, t, e, l, r, g, a, logs, cats, rec, cal, dist] = await Promise.all([
          AsyncStorage.getItem(KEYS.wallets), AsyncStorage.getItem(KEYS.transactions),
          AsyncStorage.getItem(KEYS.equbs), AsyncStorage.getItem(KEYS.loans),
          AsyncStorage.getItem(KEYS.recurring), AsyncStorage.getItem(KEYS.goals),
          AsyncStorage.getItem(KEYS.assets), AsyncStorage.getItem(KEYS.logs),
          AsyncStorage.getItem(KEYS.categories),
          AsyncStorage.getItem(KEYS.receivables),
          AsyncStorage.getItem(KEYS.calendarEvents),
          AsyncStorage.getItem(KEYS.distributions),
        ]);
        if (w) setWallets(JSON.parse(w));
        if (t) setTransactions(JSON.parse(t));
        if (e) setEqubs(JSON.parse(e));
        if (l) setLoans(JSON.parse(l));
        if (r) setRecurringPayments(JSON.parse(r));
        if (g) setGoals(JSON.parse(g));
        if (a) setAssets(JSON.parse(a));
        if (logs) setActivityLogs(JSON.parse(logs));
        if (cats) setCategories(JSON.parse(cats));
        if (rec) setReceivables(JSON.parse(rec));
        if (cal) setCalendarEvents(JSON.parse(cal));
        if (dist) setDistributions(JSON.parse(dist));
      }
    };
    load();
  }, []);

  const persist = useCallback((key: string, data: unknown) => {
    AsyncStorage.setItem(key, JSON.stringify(data));
  }, []);

  const addLog = useCallback((log: Omit<ActivityLog, "id">) => {
    const entry: ActivityLog = { ...log, id: genId() };
    setActivityLogs((prev) => { const next = [entry, ...prev]; persist(KEYS.logs, next); return next; });
  }, [persist]);

  const getWallet = useCallback((id: string) => wallets.find((w) => w.id === id), [wallets]);

  const addWallet = useCallback((w: Omit<Wallet, "id">) => {
    const newW: Wallet = { ...w, id: genId() };
    setWallets((prev) => { const next = [...prev, newW]; persist(KEYS.wallets, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Wallet", entityName: w.name, description: `Created wallet "${w.name}"`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const updateWallet = useCallback((id: string, w: Partial<Wallet>) => {
    setWallets((prev) => { const next = prev.map((x) => x.id === id ? { ...x, ...w } : x); persist(KEYS.wallets, next); return next; });
  }, [persist]);

  const deleteWallet = useCallback((id: string) => {
    setWallets((prev) => { const next = prev.filter((x) => x.id !== id); persist(KEYS.wallets, next); return next; });
  }, [persist]);

  const isOutgoing = (type: TransactionType) =>
    type === "expense" || type === "transfer" || type === "equb_payment" || type === "loan_payment" || type === "recurring";
  const isCreditSale = (type: TransactionType) => type === "credit_sale";

  const addTransaction = useCallback((tx: Omit<Transaction, "id">): boolean => {
    // Credit sale: record as income for reporting but don't move wallet funds yet
    if (isCreditSale(tx.type)) {
      const newTx: Transaction = { ...tx, id: genId() };
      setTransactions((prev) => { const next = [newTx, ...prev]; persist(KEYS.transactions, next); return next; });
      addLog({ actor: tx.createdBy, actorRole: "User", action: "created", entityType: "Transaction", entityName: tx.category, description: `Credit sale ETB ${tx.amount.toLocaleString()} — ${tx.reason}`, timestamp: today(), branch: "Main Branch" });
      return true;
    }
    const out = isOutgoing(tx.type);
    if (tx.splits && tx.splits.length > 0) {
      for (const s of tx.splits) {
        const w = wallets.find((x) => x.id === s.walletId);
        if (!w) return false;
        if (out && w.balance < s.amount) return false;
      }
      const totalAmt = tx.splits.reduce((a, s) => a + s.amount, 0);
      const newTx: Transaction = { ...tx, id: genId(), amount: totalAmt, walletId: tx.splits[0].walletId };
      setTransactions((prev) => { const next = [newTx, ...prev]; persist(KEYS.transactions, next); return next; });
      setWallets((prev) => {
        const next = prev.map((w) => {
          const s = tx.splits!.find((x) => x.walletId === w.id);
          if (!s) return w;
          return { ...w, balance: w.balance + (out ? -s.amount : s.amount) };
        });
        persist(KEYS.wallets, next); return next;
      });
      addLog({ actor: tx.createdBy, actorRole: "User", action: "created", entityType: "Transaction", entityName: tx.category, description: `Split ${tx.type} of ETB ${totalAmt.toLocaleString()} — ${tx.reason}`, timestamp: today(), branch: "Main Branch" });
      return true;
    }
    const sourceWallet = wallets.find((w) => w.id === tx.walletId);
    if (!sourceWallet) return false;
    if (out && sourceWallet.balance < tx.amount) return false;
    const newTx: Transaction = { ...tx, id: genId() };
    setTransactions((prev) => { const next = [newTx, ...prev]; persist(KEYS.transactions, next); return next; });
    setWallets((prev) => {
      const next = prev.map((w) => {
        if (w.id === tx.walletId) {
          if (tx.type === "transfer") return { ...w, balance: w.balance - tx.amount };
          return { ...w, balance: w.balance + (out ? -tx.amount : tx.amount) };
        }
        if (tx.toWalletId && w.id === tx.toWalletId && tx.type === "transfer") return { ...w, balance: w.balance + tx.amount };
        return w;
      });
      persist(KEYS.wallets, next); return next;
    });
    addLog({ actor: tx.createdBy, actorRole: "User", action: "created", entityType: "Transaction", entityName: tx.category, description: `${tx.type} of ETB ${tx.amount.toLocaleString()} — ${tx.reason}`, timestamp: today(), branch: "Main Branch" });
    return true;
  }, [wallets, persist, addLog]);

  const updateTransaction = useCallback((id: string, updates: Partial<Omit<Transaction, "id">>) => {
    setTransactions((prev) => {
      const next = prev.map((t) => t.id === id ? { ...t, ...updates } : t);
      persist(KEYS.transactions, next); return next;
    });
    addLog({ actor: "User", actorRole: "Admin", action: "edited", entityType: "Transaction", entityName: updates.category ?? "Transaction", description: `Transaction updated`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const deleteTransaction = useCallback((id: string) => {
    const tx = transactions.find((t) => t.id === id);
    if (!tx) return;
    setTransactions((prev) => { const next = prev.filter((t) => t.id !== id); persist(KEYS.transactions, next); return next; });
    if (isCreditSale(tx.type)) {
      addLog({ actor: "User", actorRole: "Admin", action: "deleted", entityType: "Transaction", entityName: tx.category, description: `Deleted credit sale ETB ${tx.amount.toLocaleString()}`, timestamp: today(), branch: "Main Branch" });
      return;
    }
    setWallets((prev) => {
      const out = isOutgoing(tx.type);
      let next = [...prev];
      if (tx.splits && tx.splits.length > 0) {
        next = next.map((w) => {
          const s = tx.splits!.find((x) => x.walletId === w.id);
          if (!s) return w;
          return { ...w, balance: w.balance + (out ? s.amount : -s.amount) };
        });
      } else {
        next = next.map((w) => {
          if (w.id === tx.walletId) {
            if (tx.type === "transfer") return { ...w, balance: w.balance + tx.amount };
            return { ...w, balance: w.balance + (out ? tx.amount : -tx.amount) };
          }
          if (tx.toWalletId && w.id === tx.toWalletId && tx.type === "transfer") return { ...w, balance: w.balance - tx.amount };
          return w;
        });
      }
      persist(KEYS.wallets, next); return next;
    });
    addLog({ actor: "User", actorRole: "Admin", action: "deleted", entityType: "Transaction", entityName: tx.category, description: `Deleted ${tx.type} of ETB ${tx.amount.toLocaleString()}`, timestamp: today(), branch: "Main Branch" });
  }, [transactions, persist, addLog]);

  const addEqub = useCallback((e: Omit<Equb, "id" | "payments" | "currentRound">) => {
    const newE: Equb = { ...e, id: genId(), currentRound: 1, payments: [] };
    setEqubs((prev) => { const next = [...prev, newE]; persist(KEYS.equbs, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Equb", entityName: e.name, description: `Created Equb "${e.name}" — ${e.members} members`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const payEqubRound = useCallback((equbId: string, walletId: string, won: boolean, payoutWalletId?: string, userName = "User", payDate?: string, splits?: TxSplit[]): boolean => {
    const equb = equbs.find((e) => e.id === equbId);
    if (!equb) return false;
    const txDate = payDate ?? today();
    if (splits && splits.length > 0) {
      const totalSplit = splits.reduce((s, x) => s + x.amount, 0);
      if (Math.abs(totalSplit - equb.contribution) > 0.01) return false;
      for (const s of splits) {
        const w = wallets.find((x) => x.id === s.walletId);
        if (!w || w.balance < s.amount) return false;
      }
      addTransaction({ type: "equb_payment", amount: equb.contribution, walletId: splits[0].walletId, splits, category: "Equb", reason: `${equb.name} — Round ${equb.currentRound}`, date: txDate, createdBy: userName });
    } else {
      const wallet = wallets.find((w) => w.id === walletId);
      if (!wallet || wallet.balance < equb.contribution) return false;
      addTransaction({ type: "equb_payment", amount: equb.contribution, walletId, category: "Equb", reason: `${equb.name} — Round ${equb.currentRound}`, date: txDate, createdBy: userName });
    }
    const netPool = (equb.members - 1) * equb.contribution;
    if (won && payoutWalletId) addTransaction({ type: "equb_payout", amount: netPool, walletId: payoutWalletId, category: "Equb", reason: `${equb.name} — Payout Round ${equb.currentRound}`, date: txDate, createdBy: userName });
    const payment: EqubPayment = { id: genId(), round: equb.currentRound, walletId: splits?.[0]?.walletId ?? walletId, date: txDate, won, payoutWalletId };
    setEqubs((prev) => { const next = prev.map((e) => e.id === equbId ? { ...e, currentRound: e.currentRound + 1, payments: [...e.payments, payment] } : e); persist(KEYS.equbs, next); return next; });
    addLog({ actor: userName, actorRole: "Admin", action: "paid", entityType: "Equb", entityName: equb.name, description: `Round ${equb.currentRound} paid${won ? " — WON" : ""}`, timestamp: today(), branch: "Main Branch" });
    return true;
  }, [equbs, wallets, addTransaction, persist, addLog]);

  const addLoan = useCallback((l: Omit<Loan, "id" | "remaining" | "payments">) => {
    const newL: Loan = { ...l, id: genId(), remaining: l.amount, payments: [] };
    setLoans((prev) => { const next = [...prev, newL]; persist(KEYS.loans, next); return next; });
    addTransaction({ type: "loan_received", amount: l.amount, walletId: l.walletId, category: "Loan", reason: `Loan from ${l.lender}`, date: today(), createdBy: "User" });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Loan", entityName: `Loan from ${l.lender}`, description: `ETB ${l.amount.toLocaleString()} from ${l.lender}`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog, addTransaction]);

  const payLoan = useCallback((loanId: string, amount: number, walletId: string, userName = "User", payDate?: string, splits?: TxSplit[]): boolean => {
    const loan = loans.find((l) => l.id === loanId);
    if (!loan) return false;
    const txDate = payDate ?? today();
    if (splits && splits.length > 0) {
      const splitTotal = splits.reduce((s, x) => s + x.amount, 0);
      if (Math.abs(splitTotal - amount) > 0.01) return false;
      for (const s of splits) {
        const w = wallets.find((x) => x.id === s.walletId);
        if (!w || w.balance < s.amount) return false;
      }
      addTransaction({ type: "loan_payment", amount, walletId: splits[0].walletId, splits, category: "Loan", reason: `Repayment — ${loan.lender}`, date: txDate, createdBy: userName });
    } else {
      const wallet = wallets.find((w) => w.id === walletId);
      if (!wallet || wallet.balance < amount) return false;
      addTransaction({ type: "loan_payment", amount, walletId, category: "Loan", reason: `Repayment — ${loan.lender}`, date: txDate, createdBy: userName });
    }
    const payment: LoanPayment = { id: genId(), amount, date: txDate, walletId: splits?.[0]?.walletId ?? walletId };
    setLoans((prev) => { const next = prev.map((l) => { if (l.id !== loanId) return l; const r = Math.max(0, l.remaining - amount); return { ...l, remaining: r, payments: [...l.payments, payment], active: r > 0 }; }); persist(KEYS.loans, next); return next; });
    addLog({ actor: userName, actorRole: "Admin", action: "paid", entityType: "Loan", entityName: `Loan — ${loan.lender}`, description: `ETB ${amount.toLocaleString()} repaid`, timestamp: today(), branch: "Main Branch" });
    return true;
  }, [loans, wallets, addTransaction, persist, addLog]);

  const addRecurring = useCallback((r: Omit<RecurringPayment, "id">) => {
    const newR: RecurringPayment = { ...r, id: genId() };
    setRecurringPayments((prev) => { const next = [...prev, newR]; persist(KEYS.recurring, next); return next; });
  }, [persist]);

  const deleteRecurring = useCallback((id: string) => {
    setRecurringPayments((prev) => { const next = prev.filter((r) => r.id !== id); persist(KEYS.recurring, next); return next; });
  }, [persist]);

  const addGoal = useCallback((g: Omit<Goal, "id">) => {
    const newG: Goal = { ...g, id: genId() };
    setGoals((prev) => { const next = [...prev, newG]; persist(KEYS.goals, next); return next; });
  }, [persist]);

  const updateGoalProgress = useCallback((id: string, amount: number) => {
    setGoals((prev) => { const next = prev.map((g) => { if (g.id !== id) return g; const n = Math.min(g.targetAmount, g.currentAmount + amount); return { ...g, currentAmount: n, completed: n >= g.targetAmount }; }); persist(KEYS.goals, next); return next; });
  }, [persist]);

  const deleteGoal = useCallback((id: string) => {
    setGoals((prev) => { const next = prev.filter((g) => g.id !== id); persist(KEYS.goals, next); return next; });
  }, [persist]);

  const addAsset = useCallback((a: Omit<Asset, "id">) => {
    const newA: Asset = { ...a, id: genId() };
    setAssets((prev) => { const next = [...prev, newA]; persist(KEYS.assets, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Asset", entityName: a.name, description: `Asset added: ${a.name} — ETB ${a.value.toLocaleString()}`, timestamp: today(), branch: a.branch });
  }, [persist, addLog]);

  const updateAsset = useCallback((id: string, updates: Partial<Omit<Asset, "id">>) => {
    setAssets((prev) => { const next = prev.map((a) => a.id === id ? { ...a, ...updates } : a); persist(KEYS.assets, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "edited", entityType: "Asset", entityName: updates.name ?? "Asset", description: `Asset updated`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const deleteAsset = useCallback((id: string) => {
    setAssets((prev) => { const next = prev.filter((a) => a.id !== id); persist(KEYS.assets, next); return next; });
  }, [persist]);

  const addCategory = useCallback((name: string): boolean => {
    const trimmed = name.trim();
    if (!trimmed) return false;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) return false;
    const next = [...categories, trimmed];
    setCategories(next); persist(KEYS.categories, next);
    return true;
  }, [categories, persist]);

  const updateCategory = useCallback((oldName: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const next = categories.map((c) => c === oldName ? trimmed : c);
    setCategories(next); persist(KEYS.categories, next);
    setTransactions((prev) => {
      const updated = prev.map((t) => t.category === oldName ? { ...t, category: trimmed } : t);
      persist(KEYS.transactions, updated); return updated;
    });
  }, [categories, persist]);

  const deleteCategory = useCallback((name: string) => {
    const next = categories.filter((c) => c !== name);
    setCategories(next); persist(KEYS.categories, next);
  }, [categories, persist]);

  const addReceivable = useCallback((r: Omit<Receivable, "id" | "outstanding" | "status" | "createdDate" | "collections">) => {
    const newR: Receivable = { ...r, id: genId(), outstanding: r.amount, status: "outstanding", createdDate: today(), collections: [] };
    setReceivables((prev) => { const next = [newR, ...prev]; persist(KEYS.receivables, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Receivable", entityName: r.customerName, description: `Receivable ETB ${r.amount.toLocaleString()} from ${r.customerName}`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const collectReceivable = useCallback((id: string, amount: number, walletId: string, note?: string, userName = "User"): boolean => {
    const rec = receivables.find((r) => r.id === id);
    if (!rec || rec.outstanding <= 0 || amount <= 0) return false;
    const collected = Math.min(amount, rec.outstanding);
    const ok = addTransaction({ type: "income", amount: collected, walletId, category: rec.category || "Service Income", reason: `Collection from ${rec.customerName}${note ? " — " + note : ""}`, date: today(), createdBy: userName });
    if (!ok) return false;
    const col: ReceivableCollection = { id: genId(), amount: collected, date: today(), walletId, note };
    setReceivables((prev) => {
      const next = prev.map((r) => {
        if (r.id !== id) return r;
        const newOutstanding = Math.max(0, r.outstanding - collected);
        const newStatus: ReceivableStatus = newOutstanding === 0 ? "collected" : "partial";
        return { ...r, outstanding: newOutstanding, status: newStatus, collections: [...r.collections, col] };
      });
      persist(KEYS.receivables, next); return next;
    });
    addLog({ actor: userName, actorRole: "Admin", action: "paid", entityType: "Receivable", entityName: rec.customerName, description: `Collected ETB ${collected.toLocaleString()} from ${rec.customerName}`, timestamp: today(), branch: "Main Branch" });
    return true;
  }, [receivables, addTransaction, persist, addLog]);

  const writeOffReceivable = useCallback((id: string) => {
    setReceivables((prev) => {
      const next = prev.map((r) => r.id === id ? { ...r, status: "written_off" as ReceivableStatus } : r);
      persist(KEYS.receivables, next); return next;
    });
    addLog({ actor: "User", actorRole: "Admin", action: "edited", entityType: "Receivable", entityName: "Receivable", description: `Receivable written off`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const deleteReceivable = useCallback((id: string) => {
    setReceivables((prev) => { const next = prev.filter((r) => r.id !== id); persist(KEYS.receivables, next); return next; });
  }, [persist]);

  // ── Daily auto-backup on startup ─────────────────────────────────────────
  useEffect(() => {
    const autoBackup = async () => {
      const dateKey = new Date().toISOString().slice(0, 10);
      const existing = await AsyncStorage.getItem(`@pluszone/backup_${dateKey}`);
      if (existing) return;
      const [w, t, e, l, r, g, a, cats, rec, cal, dist] = await Promise.all([
        AsyncStorage.getItem(KEYS.wallets), AsyncStorage.getItem(KEYS.transactions),
        AsyncStorage.getItem(KEYS.equbs), AsyncStorage.getItem(KEYS.loans),
        AsyncStorage.getItem(KEYS.recurring), AsyncStorage.getItem(KEYS.goals),
        AsyncStorage.getItem(KEYS.assets), AsyncStorage.getItem(KEYS.categories),
        AsyncStorage.getItem(KEYS.receivables), AsyncStorage.getItem(KEYS.calendarEvents),
        AsyncStorage.getItem(KEYS.distributions),
      ]);
      const data = {
        wallets: w ? JSON.parse(w) : [], transactions: t ? JSON.parse(t) : [],
        equbs: e ? JSON.parse(e) : [], loans: l ? JSON.parse(l) : [],
        recurringPayments: r ? JSON.parse(r) : [], goals: g ? JSON.parse(g) : [],
        assets: a ? JSON.parse(a) : [], categories: cats ? JSON.parse(cats) : DEFAULT_CATEGORIES,
        receivables: rec ? JSON.parse(rec) : [], calendarEvents: cal ? JSON.parse(cal) : [],
        distributions: dist ? JSON.parse(dist) : [], createdAt: new Date().toISOString(),
      };
      await AsyncStorage.setItem(`@pluszone/backup_${dateKey}`, JSON.stringify(data));
      const indexRaw = await AsyncStorage.getItem("@pluszone/backup_index");
      const index: string[] = indexRaw ? JSON.parse(indexRaw) : [];
      if (!index.includes(dateKey)) {
        const updated = [dateKey, ...index].slice(0, 30);
        await AsyncStorage.setItem("@pluszone/backup_index", JSON.stringify(updated));
      }
    };
    const timer = setTimeout(autoBackup, 6000);
    return () => clearTimeout(timer);
  }, []);

  const createBackup = useCallback(async (): Promise<string> => {
    const dateKey = new Date().toISOString().slice(0, 10);
    const backupKey = `@pluszone/backup_${dateKey}`;
    const data = {
      wallets, transactions, equbs, loans, recurringPayments, goals,
      assets, categories, receivables, calendarEvents, distributions,
      createdAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(backupKey, JSON.stringify(data));
    const indexRaw = await AsyncStorage.getItem("@pluszone/backup_index");
    const index: string[] = indexRaw ? JSON.parse(indexRaw) : [];
    if (!index.includes(dateKey)) {
      const updated = [dateKey, ...index].slice(0, 30);
      await AsyncStorage.setItem("@pluszone/backup_index", JSON.stringify(updated));
    }
    return dateKey;
  }, [wallets, transactions, equbs, loans, recurringPayments, goals, assets, categories, receivables, calendarEvents, distributions]);

  const listBackups = useCallback(async (): Promise<string[]> => {
    const indexRaw = await AsyncStorage.getItem("@pluszone/backup_index");
    return indexRaw ? JSON.parse(indexRaw) : [];
  }, []);

  const restoreBackup = useCallback(async (dateKey: string): Promise<boolean> => {
    const raw = await AsyncStorage.getItem(`@pluszone/backup_${dateKey}`);
    if (!raw) return false;
    try {
      const d = JSON.parse(raw);
      async function applySlice(key: string, setter: React.Dispatch<React.SetStateAction<unknown[]>>, val: unknown[] | undefined) {
        if (!val) return;
        setter(val);
        await AsyncStorage.setItem(key, JSON.stringify(val));
      }
      await Promise.all([
        applySlice(KEYS.wallets, setWallets as React.Dispatch<React.SetStateAction<unknown[]>>, d.wallets),
        applySlice(KEYS.transactions, setTransactions as React.Dispatch<React.SetStateAction<unknown[]>>, d.transactions),
        applySlice(KEYS.equbs, setEqubs as React.Dispatch<React.SetStateAction<unknown[]>>, d.equbs),
        applySlice(KEYS.loans, setLoans as React.Dispatch<React.SetStateAction<unknown[]>>, d.loans),
        applySlice(KEYS.recurring, setRecurringPayments as React.Dispatch<React.SetStateAction<unknown[]>>, d.recurringPayments),
        applySlice(KEYS.goals, setGoals as React.Dispatch<React.SetStateAction<unknown[]>>, d.goals),
        applySlice(KEYS.assets, setAssets as React.Dispatch<React.SetStateAction<unknown[]>>, d.assets),
        applySlice(KEYS.categories, setCategories as React.Dispatch<React.SetStateAction<unknown[]>>, d.categories),
        applySlice(KEYS.receivables, setReceivables as React.Dispatch<React.SetStateAction<unknown[]>>, d.receivables),
        applySlice(KEYS.calendarEvents, setCalendarEvents as React.Dispatch<React.SetStateAction<unknown[]>>, d.calendarEvents),
        applySlice(KEYS.distributions, setDistributions as React.Dispatch<React.SetStateAction<unknown[]>>, d.distributions),
      ]);
      return true;
    } catch { return false; }
  }, []);

  const addCalendarEvent = useCallback((e: Omit<CalendarEvent, "id">) => {
    const newE: CalendarEvent = { ...e, id: genId() };
    setCalendarEvents((prev) => { const next = [...prev, newE]; persist(KEYS.calendarEvents, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Calendar Event", entityName: e.title, description: `Event: ${e.title}`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const updateCalendarEvent = useCallback((id: string, updates: Partial<Omit<CalendarEvent, "id">>) => {
    setCalendarEvents((prev) => { const next = prev.map((e) => e.id === id ? { ...e, ...updates } : e); persist(KEYS.calendarEvents, next); return next; });
  }, [persist]);

  const deleteCalendarEvent = useCallback((id: string) => {
    setCalendarEvents((prev) => { const next = prev.filter((e) => e.id !== id); persist(KEYS.calendarEvents, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "deleted", entityType: "Calendar Event", entityName: "Event", description: `Calendar event deleted`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const runDistribution = useCallback((params: { periodLabel: string; periodStart: string; periodEnd: string; partners: DistributionPartnerShare[]; note?: string }): DistributionSnapshot => {
    const { periodLabel, periodStart, periodEnd, partners, note } = params;
    const start = new Date(periodStart);
    const end = new Date(periodEnd);
    const periodTxs = transactions.filter((t) => {
      const d = new Date(t.date);
      return d >= start && d <= end;
    });
    const totalIncome = periodTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const totalExpense = periodTxs.filter((t) => t.type === "expense" || t.type === "recurring").reduce((s, t) => s + t.amount, 0);
    const totalDistributable = Math.max(0, totalIncome - totalExpense);
    const partnerCount = partners.length || 1;
    const perPartnerShare = Math.floor((totalDistributable / partnerCount) * 100) / 100;
    const partnerShares = partners.map((p) => ({ ...p, share: perPartnerShare }));
    const snapshot: DistributionSnapshot = { id: genId(), periodLabel, periodStart, periodEnd, totalDistributable, totalIncome, totalExpense, partnerCount, perPartnerShare, partnerShares, computedAt: today(), note };
    setDistributions((prev) => { const next = [snapshot, ...prev]; persist(KEYS.distributions, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Distribution", entityName: periodLabel, description: `Distribution computed: ETB ${totalDistributable.toLocaleString()} across ${partnerCount} partners`, timestamp: today(), branch: "Main Branch" });
    return snapshot;
  }, [transactions, persist, addLog]);

  const getEqubEndDate = useCallback((equb: Equb): string => {
    return computeEqubEndDate(equb.startDate, equb.members, equb.interval);
  }, []);

  const getOutstandingReceivables = useCallback((): number => {
    return receivables.filter((r) => r.status === "outstanding" || r.status === "partial").reduce((s, r) => s + r.outstanding, 0);
  }, [receivables]);

  const getTotalBalance = useCallback(() => wallets.reduce((s, w) => s + w.balance, 0), [wallets]);

  const _monthTxs = useCallback((month: number, year: number) =>
    transactions.filter((t) => { const d = new Date(t.date); return d.getMonth() === month && d.getFullYear() === year; }),
    [transactions]);

  const getMonthlyIncome = useCallback(() => {
    const now = new Date();
    return _monthTxs(now.getMonth(), now.getFullYear())
      .filter((t) => t.type === "income" || t.type === "credit_sale" || t.type === "equb_payout" || t.type === "loan_received")
      .reduce((s, t) => s + t.amount, 0);
  }, [_monthTxs]);

  const getMonthlyExpense = useCallback(() => {
    const now = new Date();
    return _monthTxs(now.getMonth(), now.getFullYear())
      .filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring")
      .reduce((s, t) => s + t.amount, 0);
  }, [_monthTxs]);

  const getLastMonthData = useCallback(() => {
    const now = new Date();
    const lm = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const ly = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const txs = _monthTxs(lm, ly);
    return {
      income: txs.filter((t) => t.type === "income" || t.type === "credit_sale" || t.type === "equb_payout" || t.type === "loan_received").reduce((s, t) => s + t.amount, 0),
      expense: txs.filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring").reduce((s, t) => s + t.amount, 0),
    };
  }, [_monthTxs]);

  const getYearToDate = useCallback(() => {
    const year = new Date().getFullYear();
    const txs = transactions.filter((t) => new Date(t.date).getFullYear() === year);
    const income = txs.filter((t) => t.type === "income" || t.type === "credit_sale" || t.type === "equb_payout" || t.type === "loan_received").reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring").reduce((s, t) => s + t.amount, 0);
    return { income, expense, profit: income - expense };
  }, [transactions]);

  const getHealthScore = useCallback(() => {
    const income = getMonthlyIncome();
    const expense = getMonthlyExpense();
    const total = getTotalBalance();
    if (income === 0 && total === 0) return 0;
    const profitRatio = income > 0 ? Math.min((income - expense) / income, 1) : 0;
    const balanceScore = Math.min(total / 500000, 1);
    return Math.max(0, Math.min(100, Math.round((profitRatio * 0.65 + balanceScore * 0.35) * 100)));
  }, [getMonthlyIncome, getMonthlyExpense, getTotalBalance]);

  const getWeeklyAverageIncome = useCallback(() => {
    const now = new Date();
    const income = _monthTxs(now.getMonth(), now.getFullYear())
      .filter((t) => t.type === "income")
      .reduce((s, t) => s + t.amount, 0);
    return Math.round(income / 4.3);
  }, [_monthTxs]);

  const getWeeklyData = useCallback(() => {
    const labels: string[] = [];
    const income: number[] = [];
    const expense: number[] = [];
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      labels.push(dayNames[d.getDay()]);
      const dayTxs = transactions.filter((t) => { const td = new Date(t.date); return td.getDate() === d.getDate() && td.getMonth() === d.getMonth() && td.getFullYear() === d.getFullYear(); });
      income.push(dayTxs.filter((t) => t.type === "income" || t.type === "credit_sale" || t.type === "equb_payout" || t.type === "loan_received").reduce((s, t) => s + t.amount, 0));
      expense.push(dayTxs.filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring").reduce((s, t) => s + t.amount, 0));
    }
    return { labels, income, expense };
  }, [transactions]);

  const getUpcomingPayments = useCallback((): UpcomingPayment[] => {
    const upcoming: UpcomingPayment[] = [];
    const now = new Date();
    recurringPayments.filter((r) => r.active).forEach((r) => {
      const due = new Date(r.nextDue);
      const daysLeft = Math.ceil((due.getTime() - now.getTime()) / 86400000);
      if (daysLeft <= 30) upcoming.push({ id: r.id, name: r.name, amount: r.amount, type: "recurring", dueDate: r.nextDue, daysLeft: Math.max(0, daysLeft) });
    });
    equbs.filter((e) => e.active && e.currentRound <= e.members).forEach((e) => {
      const interval = e.interval === "weekly" ? 7 : e.interval === "every_10_days" ? 10 : e.interval === "every_15_days" ? 15 : 30;
      const lastPay = e.payments.length ? new Date(e.payments[e.payments.length - 1].date) : new Date(e.startDate);
      const nextDue = new Date(lastPay.getTime() + interval * 86400000);
      const daysLeft = Math.ceil((nextDue.getTime() - now.getTime()) / 86400000);
      if (daysLeft <= 14) upcoming.push({ id: e.id, name: e.name, amount: e.contribution, type: "equb", dueDate: nextDue.toISOString(), daysLeft: Math.max(0, daysLeft) });
    });
    loans.filter((l) => l.active).forEach((l) => {
      const due = new Date(l.dueDate);
      const daysLeft = Math.ceil((due.getTime() - now.getTime()) / 86400000);
      if (daysLeft <= 60) upcoming.push({ id: l.id, name: `Loan — ${l.lender}`, amount: l.remaining, type: "loan", dueDate: l.dueDate, daysLeft: Math.max(0, daysLeft) });
    });
    receivables.filter((r) => (r.status === "outstanding" || r.status === "partial") && r.dueDate).forEach((r) => {
      const due = new Date(r.dueDate!);
      const daysLeft = Math.ceil((due.getTime() - now.getTime()) / 86400000);
      if (daysLeft <= 30) upcoming.push({ id: r.id, name: `Receivable — ${r.customerName}`, amount: r.outstanding, type: "receivable", dueDate: r.dueDate!, daysLeft: Math.max(0, daysLeft) });
    });
    return upcoming.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [recurringPayments, equbs, loans, receivables]);

  const getTopCategories = useCallback((limit = 5) => {
    const now = new Date();
    const map: Record<string, number> = {};
    transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() &&
        (t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment");
    }).forEach((t) => { map[t.category] = (map[t.category] ?? 0) + t.amount; });
    const total = Object.values(map).reduce((s, v) => s + v, 0) || 1;
    return Object.entries(map)
      .map(([category, amount]) => ({ category, amount, percent: Math.round((amount / total) * 100) }))
      .sort((a, b) => b.amount - a.amount).slice(0, limit);
  }, [transactions]);

  return (
    <DataContext.Provider value={{
      wallets, transactions, equbs, loans, recurringPayments, goals, assets, activityLogs, categories,
      receivables, calendarEvents,
      addWallet, updateWallet, deleteWallet, getWallet,
      addTransaction, updateTransaction, deleteTransaction,
      addEqub, payEqubRound,
      addLoan, payLoan,
      addRecurring, deleteRecurring,
      addGoal, updateGoalProgress, deleteGoal,
      addAsset, updateAsset, deleteAsset,
      addCategory, updateCategory, deleteCategory,
      addReceivable, collectReceivable, writeOffReceivable, deleteReceivable,
      distributions, runDistribution,
      addCalendarEvent, updateCalendarEvent, deleteCalendarEvent,
      getTotalBalance, getMonthlyIncome, getMonthlyExpense,
      getLastMonthData, getYearToDate,
      getHealthScore, getWeeklyData, getWeeklyAverageIncome, getUpcomingPayments, getTopCategories,
      getEqubEndDate, getOutstandingReceivables,
      createBackup, listBackups, restoreBackup,
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
