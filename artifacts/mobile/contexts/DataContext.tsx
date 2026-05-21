import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type TransactionType =
  | "income" | "expense" | "transfer"
  | "equb_payment" | "equb_payout"
  | "loan_payment" | "loan_received" | "recurring";

export type WalletType = "cash" | "bank" | "mobile_money" | "savings";
export type EqubInterval = "weekly" | "monthly" | "every_10_days" | "every_15_days";
export type LoanType = "friend" | "family" | "partner" | "bank";
export type GoalType = "savings" | "revenue" | "profit" | "expense_reduction" | "custom";
export type AssetCondition = "excellent" | "good" | "fair" | "poor";

export interface Wallet {
  id: string; name: string; type: WalletType;
  balance: number; color: string; icon: string;
}
export interface Transaction {
  id: string; type: TransactionType; amount: number;
  walletId: string; toWalletId?: string;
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
  type: "equb" | "loan" | "recurring"; dueDate: string; daysLeft: number;
}

interface DataContextType {
  wallets: Wallet[];
  transactions: Transaction[];
  equbs: Equb[];
  loans: Loan[];
  recurringPayments: RecurringPayment[];
  goals: Goal[];
  assets: Asset[];
  activityLogs: ActivityLog[];
  addWallet: (w: Omit<Wallet, "id">) => void;
  updateWallet: (id: string, w: Partial<Wallet>) => void;
  deleteWallet: (id: string) => void;
  getWallet: (id: string) => Wallet | undefined;
  addTransaction: (tx: Omit<Transaction, "id">) => boolean;
  deleteTransaction: (id: string) => void;
  addEqub: (e: Omit<Equb, "id" | "payments" | "currentRound">) => void;
  payEqubRound: (equbId: string, walletId: string, won: boolean, payoutWalletId?: string, userName?: string) => boolean;
  addLoan: (l: Omit<Loan, "id" | "remaining" | "payments">) => void;
  payLoan: (loanId: string, amount: number, walletId: string, userName?: string) => boolean;
  addRecurring: (r: Omit<RecurringPayment, "id">) => void;
  deleteRecurring: (id: string) => void;
  addGoal: (g: Omit<Goal, "id">) => void;
  updateGoalProgress: (id: string, amount: number) => void;
  deleteGoal: (id: string) => void;
  addAsset: (a: Omit<Asset, "id">) => void;
  deleteAsset: (id: string) => void;
  getTotalBalance: () => number;
  getMonthlyIncome: () => number;
  getMonthlyExpense: () => number;
  getHealthScore: () => number;
  getWeeklyData: () => { income: number[]; expense: number[]; labels: string[] };
  getUpcomingPayments: () => UpcomingPayment[];
}

function genId() {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

function today() { return new Date().toISOString(); }
function daysFromNow(n: number) {
  const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString();
}
function daysAgo(n: number) {
  const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString();
}

const SEED_WALLETS: Wallet[] = [
  { id: "w1", name: "Cash", type: "cash", balance: 45250, color: "#22C55E", icon: "dollar-sign" },
  { id: "w2", name: "CBE", type: "bank", balance: 125500, color: "#3B82F6", icon: "credit-card" },
  { id: "w3", name: "Telebirr", type: "mobile_money", balance: 18750, color: "#A78BFA", icon: "smartphone" },
  { id: "w4", name: "E-birr", type: "mobile_money", balance: 9200, color: "#F5A623", icon: "zap" },
];

const SEED_TRANSACTIONS: Transaction[] = [
  { id: "t1", type: "income", amount: 45000, walletId: "w2", category: "Sales", reason: "Monthly revenue", date: daysAgo(2), createdBy: "Abebe Girma" },
  { id: "t2", type: "expense", amount: 8000, walletId: "w2", category: "Rent", reason: "Office rent - July", date: daysAgo(3), createdBy: "Tigist Haile" },
  { id: "t3", type: "expense", amount: 1500, walletId: "w3", category: "Internet", reason: "Monthly internet", date: daysAgo(5), createdBy: "Tigist Haile" },
  { id: "t4", type: "income", amount: 12000, walletId: "w1", category: "Service", reason: "Consultation fee", date: daysAgo(7), createdBy: "Abebe Girma" },
  { id: "t5", type: "transfer", amount: 20000, walletId: "w2", toWalletId: "w1", category: "Transfer", reason: "Cash withdrawal", date: daysAgo(8), createdBy: "Abebe Girma" },
  { id: "t6", type: "expense", amount: 3500, walletId: "w1", category: "Salary", reason: "Staff salary advance", date: daysAgo(10), createdBy: "Tigist Haile" },
  { id: "t7", type: "income", amount: 28000, walletId: "w2", category: "Sales", reason: "Product sales - batch 2", date: daysAgo(12), createdBy: "Dawit Tesfaye" },
  { id: "t8", type: "expense", amount: 5200, walletId: "w2", category: "Supplies", reason: "Office supplies", date: daysAgo(14), createdBy: "Tigist Haile" },
];

const SEED_EQUBS: Equb[] = [
  {
    id: "e1", name: "Monthly Equb", members: 5, contribution: 5000,
    startDate: daysAgo(60), interval: "monthly", currentRound: 3,
    active: true,
    payments: [
      { id: "ep1", round: 1, walletId: "w2", date: daysAgo(60), won: false },
      { id: "ep2", round: 2, walletId: "w2", date: daysAgo(30), won: false },
    ],
  },
  {
    id: "e2", name: "Weekly Savings", members: 8, contribution: 1000,
    startDate: daysAgo(28), interval: "weekly", currentRound: 4,
    active: true, payments: [
      { id: "ep3", round: 1, walletId: "w1", date: daysAgo(28), won: false },
      { id: "ep4", round: 2, walletId: "w1", date: daysAgo(21), won: false },
      { id: "ep5", round: 3, walletId: "w1", date: daysAgo(14), won: false },
    ],
  },
];

const SEED_LOANS: Loan[] = [
  {
    id: "l1", type: "bank", amount: 50000, remaining: 35000,
    lender: "CBE Bank", dueDate: daysFromNow(90),
    walletId: "w2", active: true,
    payments: [
      { id: "lp1", amount: 8000, date: daysAgo(60), walletId: "w2" },
      { id: "lp2", amount: 7000, date: daysAgo(30), walletId: "w2" },
    ],
  },
  {
    id: "l2", type: "friend", amount: 10000, remaining: 5000,
    lender: "Kebede Alemu", dueDate: daysFromNow(30),
    walletId: "w1", active: true,
    payments: [{ id: "lp3", amount: 5000, date: daysAgo(15), walletId: "w1" }],
  },
];

const SEED_RECURRING: RecurringPayment[] = [
  { id: "r1", name: "Office Rent", amount: 8000, walletId: "w2", category: "Rent", interval: "monthly", advanceMonths: 0, lastPaid: daysAgo(20), active: true, nextDue: daysFromNow(10) },
  { id: "r2", name: "Internet", amount: 1500, walletId: "w3", category: "Utilities", interval: "monthly", advanceMonths: 2, lastPaid: daysAgo(5), active: true, nextDue: daysFromNow(55) },
  { id: "r3", name: "Electricity", amount: 650, walletId: "w2", category: "Utilities", interval: "monthly", advanceMonths: 0, lastPaid: daysAgo(25), active: true, nextDue: daysFromNow(5) },
];

const SEED_GOALS: Goal[] = [
  { id: "g1", name: "New Equipment", type: "savings", targetAmount: 100000, currentAmount: 65000, color: "#00D4AA", completed: false, deadline: daysFromNow(60) },
  { id: "g2", name: "Monthly Revenue Target", type: "revenue", targetAmount: 150000, currentAmount: 85000, color: "#F5A623", completed: false },
];

const SEED_ASSETS: Asset[] = [
  { id: "a1", name: "PlayStation 5", value: 45000, condition: "good", branch: "Main Branch", purchaseDate: daysAgo(180) },
  { id: "a2", name: "65\" Smart TV", value: 35000, condition: "excellent", branch: "Main Branch", purchaseDate: daysAgo(90) },
  { id: "a3", name: "Office Furniture Set", value: 22000, condition: "good", branch: "Main Branch", purchaseDate: daysAgo(365) },
];

const SEED_LOGS: ActivityLog[] = [
  { id: "al1", actor: "Abebe Girma", actorRole: "Super Admin", action: "created", entityType: "Transaction", entityName: "Sales income", description: "Created income transaction of ETB 45,000", timestamp: daysAgo(2), branch: "Main Branch" },
  { id: "al2", actor: "Tigist Haile", actorRole: "Admin", action: "created", entityType: "Transaction", entityName: "Office Rent", description: "Created expense of ETB 8,000 for rent", timestamp: daysAgo(3), branch: "Main Branch" },
  { id: "al3", actor: "Abebe Girma", actorRole: "Super Admin", action: "paid", entityType: "Equb", entityName: "Monthly Equb", description: "Paid round 2 of Monthly Equb, ETB 5,000", timestamp: daysAgo(30), branch: "Main Branch" },
];

const KEYS = {
  wallets: "@pluszone/wallets",
  transactions: "@pluszone/transactions",
  equbs: "@pluszone/equbs",
  loans: "@pluszone/loans",
  recurring: "@pluszone/recurring",
  goals: "@pluszone/goals",
  assets: "@pluszone/assets",
  logs: "@pluszone/logs",
  seeded: "@pluszone/seeded",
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

  useEffect(() => {
    const load = async () => {
      const seeded = await AsyncStorage.getItem(KEYS.seeded);
      if (!seeded) {
        await Promise.all([
          AsyncStorage.setItem(KEYS.wallets, JSON.stringify(SEED_WALLETS)),
          AsyncStorage.setItem(KEYS.transactions, JSON.stringify(SEED_TRANSACTIONS)),
          AsyncStorage.setItem(KEYS.equbs, JSON.stringify(SEED_EQUBS)),
          AsyncStorage.setItem(KEYS.loans, JSON.stringify(SEED_LOANS)),
          AsyncStorage.setItem(KEYS.recurring, JSON.stringify(SEED_RECURRING)),
          AsyncStorage.setItem(KEYS.goals, JSON.stringify(SEED_GOALS)),
          AsyncStorage.setItem(KEYS.assets, JSON.stringify(SEED_ASSETS)),
          AsyncStorage.setItem(KEYS.logs, JSON.stringify(SEED_LOGS)),
          AsyncStorage.setItem(KEYS.seeded, "1"),
        ]);
        setWallets(SEED_WALLETS);
        setTransactions(SEED_TRANSACTIONS);
        setEqubs(SEED_EQUBS);
        setLoans(SEED_LOANS);
        setRecurringPayments(SEED_RECURRING);
        setGoals(SEED_GOALS);
        setAssets(SEED_ASSETS);
        setActivityLogs(SEED_LOGS);
      } else {
        const [w, t, e, l, r, g, a, logs] = await Promise.all([
          AsyncStorage.getItem(KEYS.wallets),
          AsyncStorage.getItem(KEYS.transactions),
          AsyncStorage.getItem(KEYS.equbs),
          AsyncStorage.getItem(KEYS.loans),
          AsyncStorage.getItem(KEYS.recurring),
          AsyncStorage.getItem(KEYS.goals),
          AsyncStorage.getItem(KEYS.assets),
          AsyncStorage.getItem(KEYS.logs),
        ]);
        if (w) setWallets(JSON.parse(w));
        if (t) setTransactions(JSON.parse(t));
        if (e) setEqubs(JSON.parse(e));
        if (l) setLoans(JSON.parse(l));
        if (r) setRecurringPayments(JSON.parse(r));
        if (g) setGoals(JSON.parse(g));
        if (a) setAssets(JSON.parse(a));
        if (logs) setActivityLogs(JSON.parse(logs));
      }
    };
    load();
  }, []);

  const persist = useCallback((key: string, data: unknown) => {
    AsyncStorage.setItem(key, JSON.stringify(data));
  }, []);

  const addLog = useCallback((log: Omit<ActivityLog, "id">) => {
    const entry: ActivityLog = { ...log, id: genId() };
    setActivityLogs((prev) => {
      const next = [entry, ...prev];
      persist(KEYS.logs, next);
      return next;
    });
  }, [persist]);

  const getWallet = useCallback((id: string) => wallets.find((w) => w.id === id), [wallets]);

  const addWallet = useCallback((w: Omit<Wallet, "id">) => {
    const newW: Wallet = { ...w, id: genId() };
    setWallets((prev) => { const next = [...prev, newW]; persist(KEYS.wallets, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Wallet", entityName: w.name, description: `Created wallet ${w.name}`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const updateWallet = useCallback((id: string, w: Partial<Wallet>) => {
    setWallets((prev) => {
      const next = prev.map((x) => x.id === id ? { ...x, ...w } : x);
      persist(KEYS.wallets, next);
      return next;
    });
  }, [persist]);

  const deleteWallet = useCallback((id: string) => {
    setWallets((prev) => { const next = prev.filter((x) => x.id !== id); persist(KEYS.wallets, next); return next; });
  }, [persist]);

  const addTransaction = useCallback((tx: Omit<Transaction, "id">): boolean => {
    const sourceWallet = wallets.find((w) => w.id === tx.walletId);
    if (!sourceWallet) return false;
    if ((tx.type === "expense" || tx.type === "transfer" || tx.type === "equb_payment" || tx.type === "loan_payment" || tx.type === "recurring") && sourceWallet.balance < tx.amount) {
      return false;
    }
    const newTx: Transaction = { ...tx, id: genId() };
    setTransactions((prev) => { const next = [newTx, ...prev]; persist(KEYS.transactions, next); return next; });
    setWallets((prev) => {
      const next = prev.map((w) => {
        if (w.id === tx.walletId) {
          const delta = (tx.type === "income" || tx.type === "equb_payout" || tx.type === "loan_received") ? tx.amount : -tx.amount;
          if (tx.type === "transfer") return { ...w, balance: w.balance - tx.amount };
          return { ...w, balance: w.balance + delta };
        }
        if (tx.toWalletId && w.id === tx.toWalletId && tx.type === "transfer") {
          return { ...w, balance: w.balance + tx.amount };
        }
        return w;
      });
      persist(KEYS.wallets, next);
      return next;
    });
    addLog({ actor: tx.createdBy, actorRole: "User", action: "created", entityType: "Transaction", entityName: tx.category, description: `${tx.type} of ETB ${tx.amount.toLocaleString()} — ${tx.reason}`, timestamp: today(), branch: "Main Branch" });
    return true;
  }, [wallets, persist, addLog]);

  const deleteTransaction = useCallback((id: string) => {
    const tx = transactions.find((t) => t.id === id);
    if (!tx) return;
    setTransactions((prev) => { const next = prev.filter((t) => t.id !== id); persist(KEYS.transactions, next); return next; });
    setWallets((prev) => {
      const next = prev.map((w) => {
        if (w.id === tx.walletId) {
          const delta = (tx.type === "income" || tx.type === "equb_payout" || tx.type === "loan_received") ? -tx.amount : tx.amount;
          if (tx.type === "transfer") return { ...w, balance: w.balance + tx.amount };
          return { ...w, balance: w.balance + delta };
        }
        if (tx.toWalletId && w.id === tx.toWalletId && tx.type === "transfer") {
          return { ...w, balance: w.balance - tx.amount };
        }
        return w;
      });
      persist(KEYS.wallets, next);
      return next;
    });
  }, [transactions, persist]);

  const addEqub = useCallback((e: Omit<Equb, "id" | "payments" | "currentRound">) => {
    const newE: Equb = { ...e, id: genId(), currentRound: 1, payments: [] };
    setEqubs((prev) => { const next = [...prev, newE]; persist(KEYS.equbs, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Equb", entityName: e.name, description: `Created Equb ${e.name} with ${e.members} members`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const payEqubRound = useCallback((equbId: string, walletId: string, won: boolean, payoutWalletId?: string, userName = "User"): boolean => {
    const equb = equbs.find((e) => e.id === equbId);
    const wallet = wallets.find((w) => w.id === walletId);
    if (!equb || !wallet || wallet.balance < equb.contribution) return false;
    const netPool = (equb.members - 1) * equb.contribution;
    addTransaction({ type: "equb_payment", amount: equb.contribution, walletId, category: "Equb", reason: `${equb.name} - Round ${equb.currentRound}`, date: today(), createdBy: userName });
    if (won && payoutWalletId) {
      addTransaction({ type: "equb_payout", amount: netPool, walletId: payoutWalletId, category: "Equb", reason: `${equb.name} - Payout Round ${equb.currentRound}`, date: today(), createdBy: userName });
    }
    const payment: EqubPayment = { id: genId(), round: equb.currentRound, walletId, date: today(), won, payoutWalletId };
    setEqubs((prev) => {
      const next = prev.map((e) =>
        e.id === equbId ? { ...e, currentRound: e.currentRound + 1, payments: [...e.payments, payment] } : e
      );
      persist(KEYS.equbs, next);
      return next;
    });
    addLog({ actor: userName, actorRole: "Admin", action: "paid", entityType: "Equb", entityName: equb.name, description: `Paid round ${equb.currentRound} of ${equb.name}, ETB ${equb.contribution.toLocaleString()}`, timestamp: today(), branch: "Main Branch" });
    return true;
  }, [equbs, wallets, addTransaction, persist, addLog]);

  const addLoan = useCallback((l: Omit<Loan, "id" | "remaining" | "payments">) => {
    const newL: Loan = { ...l, id: genId(), remaining: l.amount, payments: [] };
    setLoans((prev) => { const next = [...prev, newL]; persist(KEYS.loans, next); return next; });
    addTransaction({ type: "loan_received", amount: l.amount, walletId: l.walletId, category: "Loan", reason: `Loan from ${l.lender}`, date: today(), createdBy: "User" });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Loan", entityName: `Loan from ${l.lender}`, description: `Added ${l.type} loan of ETB ${l.amount.toLocaleString()} from ${l.lender}`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog, addTransaction]);

  const payLoan = useCallback((loanId: string, amount: number, walletId: string, userName = "User"): boolean => {
    const loan = loans.find((l) => l.id === loanId);
    const wallet = wallets.find((w) => w.id === walletId);
    if (!loan || !wallet || wallet.balance < amount) return false;
    addTransaction({ type: "loan_payment", amount, walletId, category: "Loan", reason: `Payment for loan from ${loan.lender}`, date: today(), createdBy: userName });
    const payment: LoanPayment = { id: genId(), amount, date: today(), walletId };
    setLoans((prev) => {
      const next = prev.map((l) => {
        if (l.id !== loanId) return l;
        const newRemaining = Math.max(0, l.remaining - amount);
        return { ...l, remaining: newRemaining, payments: [...l.payments, payment], active: newRemaining > 0 };
      });
      persist(KEYS.loans, next);
      return next;
    });
    addLog({ actor: userName, actorRole: "Admin", action: "paid", entityType: "Loan", entityName: `Loan from ${loan.lender}`, description: `Paid ETB ${amount.toLocaleString()} towards loan from ${loan.lender}`, timestamp: today(), branch: "Main Branch" });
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
    setGoals((prev) => {
      const next = prev.map((g) => {
        if (g.id !== id) return g;
        const newAmount = Math.min(g.targetAmount, g.currentAmount + amount);
        return { ...g, currentAmount: newAmount, completed: newAmount >= g.targetAmount };
      });
      persist(KEYS.goals, next);
      return next;
    });
  }, [persist]);

  const deleteGoal = useCallback((id: string) => {
    setGoals((prev) => { const next = prev.filter((g) => g.id !== id); persist(KEYS.goals, next); return next; });
  }, [persist]);

  const addAsset = useCallback((a: Omit<Asset, "id">) => {
    const newA: Asset = { ...a, id: genId() };
    setAssets((prev) => { const next = [...prev, newA]; persist(KEYS.assets, next); return next; });
  }, [persist]);

  const deleteAsset = useCallback((id: string) => {
    setAssets((prev) => { const next = prev.filter((a) => a.id !== id); persist(KEYS.assets, next); return next; });
  }, [persist]);

  const getTotalBalance = useCallback(() =>
    wallets.reduce((sum, w) => sum + w.balance, 0), [wallets]);

  const getMonthlyIncome = useCallback(() => {
    const now = new Date(); const month = now.getMonth(); const year = now.getFullYear();
    return transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === month && d.getFullYear() === year &&
        (t.type === "income" || t.type === "equb_payout" || t.type === "loan_received");
    }).reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const getMonthlyExpense = useCallback(() => {
    const now = new Date(); const month = now.getMonth(); const year = now.getFullYear();
    return transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === month && d.getFullYear() === year &&
        (t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring");
    }).reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const getHealthScore = useCallback(() => {
    const income = getMonthlyIncome();
    const expense = getMonthlyExpense();
    const total = getTotalBalance();
    if (income === 0 && total === 0) return 50;
    const profitRatio = income > 0 ? Math.min((income - expense) / income, 1) : 0;
    const balanceScore = Math.min(total / 200000, 1);
    const score = Math.round((profitRatio * 0.6 + balanceScore * 0.4) * 100);
    return Math.max(10, Math.min(100, score));
  }, [getMonthlyIncome, getMonthlyExpense, getTotalBalance]);

  const getWeeklyData = useCallback(() => {
    const labels: string[] = [];
    const income: number[] = [];
    const expense: number[] = [];
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      labels.push(dayNames[d.getDay()]);
      const dateStr = d.toDateString();
      const dayTxs = transactions.filter((t) => new Date(t.date).toDateString() === dateStr);
      income.push(dayTxs.filter((t) => t.type === "income" || t.type === "equb_payout").reduce((s, t) => s + t.amount, 0));
      expense.push(dayTxs.filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment").reduce((s, t) => s + t.amount, 0));
    }
    return { income, expense, labels };
  }, [transactions]);

  const getUpcomingPayments = useCallback((): UpcomingPayment[] => {
    const payments: UpcomingPayment[] = [];
    const now = new Date();
    equbs.filter((e) => e.active).forEach((e) => {
      const daysLeft = Math.ceil((new Date(e.startDate).getTime() + e.currentRound * 30 * 86400000 - now.getTime()) / 86400000);
      if (daysLeft <= 30) payments.push({ id: e.id, name: e.name, amount: e.contribution, type: "equb", dueDate: new Date(now.getTime() + daysLeft * 86400000).toISOString(), daysLeft: Math.max(0, daysLeft) });
    });
    loans.filter((l) => l.active).forEach((l) => {
      const daysLeft = Math.ceil((new Date(l.dueDate).getTime() - now.getTime()) / 86400000);
      if (daysLeft <= 60) payments.push({ id: l.id, name: `Loan - ${l.lender}`, amount: Math.round(l.remaining / 3), type: "loan", dueDate: l.dueDate, daysLeft: Math.max(0, daysLeft) });
    });
    recurringPayments.filter((r) => r.active).forEach((r) => {
      const daysLeft = Math.ceil((new Date(r.nextDue).getTime() - now.getTime()) / 86400000);
      if (daysLeft <= 30) payments.push({ id: r.id, name: r.name, amount: r.amount, type: "recurring", dueDate: r.nextDue, daysLeft: Math.max(0, daysLeft) });
    });
    return payments.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [equbs, loans, recurringPayments]);

  return (
    <DataContext.Provider value={{
      wallets, transactions, equbs, loans, recurringPayments, goals, assets, activityLogs,
      addWallet, updateWallet, deleteWallet, getWallet,
      addTransaction, deleteTransaction,
      addEqub, payEqubRound,
      addLoan, payLoan,
      addRecurring, deleteRecurring,
      addGoal, updateGoalProgress, deleteGoal,
      addAsset, deleteAsset,
      getTotalBalance, getMonthlyIncome, getMonthlyExpense,
      getHealthScore, getWeeklyData, getUpcomingPayments,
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
