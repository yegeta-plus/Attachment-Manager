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
  getLastMonthData: () => { income: number; expense: number };
  getYearToDate: () => { income: number; expense: number; profit: number };
  getHealthScore: () => number;
  getWeeklyData: () => { income: number[]; expense: number[]; labels: string[] };
  getUpcomingPayments: () => UpcomingPayment[];
  getTopCategories: (limit?: number) => { category: string; amount: number; percent: number }[];
}

function genId() { return Date.now().toString() + Math.random().toString(36).substr(2, 9); }
function today() { return new Date().toISOString(); }
function daysFromNow(n: number) { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString(); }
function daysAgo(n: number) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); }
function monthsAgo(n: number, day = 15) {
  const d = new Date(); d.setMonth(d.getMonth() - n); d.setDate(day); return d.toISOString();
}

// ── SEED DATA ─────────────────────────────────────────────────────────────────
const SEED_WALLETS: Wallet[] = [
  { id: "w1", name: "Cash (HQ)", type: "cash", balance: 85250, color: "#22C55E", icon: "dollar-sign" },
  { id: "w2", name: "CBE Business", type: "bank", balance: 425500, color: "#3B82F6", icon: "credit-card" },
  { id: "w3", name: "Awash Bank", type: "bank", balance: 158750, color: "#F5A623", icon: "briefcase" },
  { id: "w4", name: "Telebirr", type: "mobile_money", balance: 42300, color: "#A78BFA", icon: "smartphone" },
  { id: "w5", name: "Wegagen Bank", type: "savings", balance: 95800, color: "#06B6D4", icon: "archive" },
];

const SEED_TRANSACTIONS: Transaction[] = [
  // ── Current month (within last 21 days = stays in current month) ──
  { id: "t01", type: "income", amount: 85000, walletId: "w2", category: "Product Sales", reason: "Bulk electronics order — Bole District client", date: daysAgo(2), createdBy: "Abebe Girma" },
  { id: "t02", type: "expense", amount: 45000, walletId: "w2", category: "Salaries", reason: "Monthly staff payroll — 9 employees", date: daysAgo(3), createdBy: "Tigist Haile" },
  { id: "t03", type: "expense", amount: 18500, walletId: "w2", category: "Rent", reason: "Main HQ monthly rent — Bole Road", date: daysAgo(5), createdBy: "Tigist Haile" },
  { id: "t04", type: "income", amount: 28000, walletId: "w2", category: "Service Revenue", reason: "IT consultancy & setup fee", date: daysAgo(6), createdBy: "Abebe Girma" },
  { id: "t05", type: "expense", amount: 12000, walletId: "w1", category: "Procurement", reason: "Office supplies & accessories batch", date: daysAgo(7), createdBy: "Dawit Tesfaye" },
  { id: "t06", type: "income", amount: 35000, walletId: "w3", category: "Consulting", reason: "Business strategy advisory — Awash client", date: daysAgo(9), createdBy: "Abebe Girma" },
  { id: "t07", type: "expense", amount: 2800, walletId: "w4", category: "IT & Internet", reason: "Fiber internet + cloud services", date: daysAgo(10), createdBy: "Tigist Haile" },
  { id: "t08", type: "transfer", amount: 50000, walletId: "w2", toWalletId: "w1", category: "Transfer", reason: "Cash reserve top-up — operations", date: daysAgo(11), createdBy: "Abebe Girma" },
  { id: "t09", type: "expense", amount: 1800, walletId: "w2", category: "Utilities", reason: "Electricity bill — main branch", date: daysAgo(12), createdBy: "Tigist Haile" },
  { id: "t10", type: "income", amount: 65000, walletId: "w2", category: "Product Sales", reason: "E-commerce batch — online store orders", date: daysAgo(13), createdBy: "Dawit Tesfaye" },
  { id: "t11", type: "expense", amount: 3500, walletId: "w2", category: "Security", reason: "Monthly guard & security system fee", date: daysAgo(13), createdBy: "Tigist Haile" },
  { id: "t12", type: "expense", amount: 8000, walletId: "w1", category: "Transport", reason: "Delivery vehicles fuel + driver allowance", date: daysAgo(14), createdBy: "Dawit Tesfaye" },
  { id: "t13", type: "expense", amount: 650, walletId: "w2", category: "Utilities", reason: "Water bill — main branch", date: daysAgo(15), createdBy: "Tigist Haile" },
  { id: "t14", type: "income", amount: 42500, walletId: "w1", category: "Product Sales", reason: "Walk-in retail sales — electronics", date: daysAgo(16), createdBy: "Dawit Tesfaye" },
  { id: "t15", type: "expense", amount: 8000, walletId: "w2", category: "Rent", reason: "North branch rent — Piassa", date: daysAgo(17), createdBy: "Tigist Haile" },
  { id: "t16", type: "income", amount: 15000, walletId: "w4", category: "Service Revenue", reason: "Mobile payment integration project", date: daysAgo(18), createdBy: "Abebe Girma" },
  { id: "t17", type: "expense", amount: 5500, walletId: "w2", category: "Marketing", reason: "Social media campaigns & print materials", date: daysAgo(19), createdBy: "Tigist Haile" },
  { id: "t18", type: "expense", amount: 18000, walletId: "w2", category: "Procurement", reason: "Electronic components restocking", date: daysAgo(20), createdBy: "Dawit Tesfaye" },

  // ── Last month (days 25–55) ──
  { id: "t19", type: "income", amount: 72000, walletId: "w2", category: "Product Sales", reason: "Corporate client bulk purchase", date: daysAgo(25), createdBy: "Abebe Girma" },
  { id: "t20", type: "expense", amount: 45000, walletId: "w2", category: "Salaries", reason: "Previous month payroll", date: daysAgo(28), createdBy: "Tigist Haile" },
  { id: "t21", type: "income", amount: 24000, walletId: "w3", category: "Service Revenue", reason: "Software development milestone payment", date: daysAgo(30), createdBy: "Abebe Girma" },
  { id: "t22", type: "expense", amount: 18500, walletId: "w2", category: "Rent", reason: "Main branch rent — previous month", date: daysAgo(32), createdBy: "Tigist Haile" },
  { id: "t23", type: "income", amount: 48000, walletId: "w2", category: "Product Sales", reason: "Retail outlet sales — high season", date: daysAgo(35), createdBy: "Dawit Tesfaye" },
  { id: "t24", type: "expense", amount: 14000, walletId: "w1", category: "Procurement", reason: "Consumables & packaging materials", date: daysAgo(36), createdBy: "Tigist Haile" },
  { id: "t25", type: "equb_payment", amount: 5000, walletId: "w2", category: "Equb", reason: "Staff Monthly Equb — Round 5", date: daysAgo(40), createdBy: "Abebe Girma" },
  { id: "t26", type: "income", amount: 32000, walletId: "w3", category: "Consulting", reason: "Financial audit advisory fee", date: daysAgo(42), createdBy: "Abebe Girma" },
  { id: "t27", type: "loan_payment", amount: 15000, walletId: "w2", category: "Loan", reason: "CBE business loan monthly installment", date: daysAgo(45), createdBy: "Abebe Girma" },
  { id: "t28", type: "expense", amount: 9500, walletId: "w2", category: "Utilities", reason: "All utilities — previous month", date: daysAgo(48), createdBy: "Tigist Haile" },
  { id: "t29", type: "income", amount: 18500, walletId: "w4", category: "Service Revenue", reason: "App development maintenance contract", date: daysAgo(50), createdBy: "Abebe Girma" },
  { id: "t30", type: "expense", amount: 22000, walletId: "w2", category: "Procurement", reason: "New product line import — batch 3", date: daysAgo(52), createdBy: "Dawit Tesfaye" },

  // ── Two months ago (days 60–80) ──
  { id: "t31", type: "income", amount: 68000, walletId: "w2", category: "Product Sales", reason: "Q1 clearance sale — high volume", date: daysAgo(62), createdBy: "Abebe Girma" },
  { id: "t32", type: "expense", amount: 45000, walletId: "w2", category: "Salaries", reason: "Payroll — two months ago", date: daysAgo(65), createdBy: "Tigist Haile" },
  { id: "t33", type: "income", amount: 29000, walletId: "w3", category: "Service Revenue", reason: "Network infrastructure project", date: daysAgo(68), createdBy: "Abebe Girma" },
  { id: "t34", type: "equb_payment", amount: 5000, walletId: "w2", category: "Equb", reason: "Staff Monthly Equb — Round 4", date: daysAgo(70), createdBy: "Abebe Girma" },
  { id: "t35", type: "income", amount: 55000, walletId: "w2", category: "Product Sales", reason: "Enterprise device procurement deal", date: daysAgo(72), createdBy: "Dawit Tesfaye" },
  { id: "t36", type: "loan_payment", amount: 15000, walletId: "w2", category: "Loan", reason: "CBE business loan installment", date: daysAgo(75), createdBy: "Abebe Girma" },
  { id: "t37", type: "expense", amount: 35000, walletId: "w2", category: "Procurement", reason: "Inventory restocking — full catalog", date: daysAgo(78), createdBy: "Tigist Haile" },
];

const SEED_EQUBS: Equb[] = [
  {
    id: "e1", name: "Staff Monthly Equb", members: 10, contribution: 5000,
    startDate: daysAgo(150), interval: "monthly", currentRound: 6, active: true,
    payments: [
      { id: "ep1", round: 1, walletId: "w2", date: daysAgo(150), won: false },
      { id: "ep2", round: 2, walletId: "w2", date: daysAgo(120), won: false },
      { id: "ep3", round: 3, walletId: "w2", date: daysAgo(90), won: false },
      { id: "ep4", round: 4, walletId: "w2", date: daysAgo(60), won: false },
      { id: "ep5", round: 5, walletId: "w2", date: daysAgo(30), won: true, payoutWalletId: "w2" },
    ],
  },
  {
    id: "e2", name: "Partner Weekly Equb", members: 6, contribution: 2500,
    startDate: daysAgo(77), interval: "weekly", currentRound: 12, active: true,
    payments: [
      { id: "ep6", round: 1, walletId: "w1", date: daysAgo(77), won: false },
      { id: "ep7", round: 2, walletId: "w1", date: daysAgo(70), won: false },
      { id: "ep8", round: 3, walletId: "w1", date: daysAgo(63), won: false },
      { id: "ep9", round: 4, walletId: "w1", date: daysAgo(56), won: false },
      { id: "ep10", round: 5, walletId: "w1", date: daysAgo(49), won: false },
      { id: "ep11", round: 6, walletId: "w1", date: daysAgo(42), won: false },
      { id: "ep12", round: 7, walletId: "w1", date: daysAgo(35), won: false },
      { id: "ep13", round: 8, walletId: "w1", date: daysAgo(28), won: true, payoutWalletId: "w1" },
      { id: "ep14", round: 9, walletId: "w1", date: daysAgo(21), won: false },
      { id: "ep15", round: 10, walletId: "w1", date: daysAgo(14), won: false },
      { id: "ep16", round: 11, walletId: "w1", date: daysAgo(7), won: false },
    ],
  },
  {
    id: "e3", name: "Board Quarterly Equb", members: 4, contribution: 25000,
    startDate: daysAgo(90), interval: "monthly", currentRound: 3, active: true,
    payments: [
      { id: "ep17", round: 1, walletId: "w2", date: daysAgo(90), won: false },
      { id: "ep18", round: 2, walletId: "w2", date: daysAgo(60), won: false },
    ],
  },
];

const SEED_LOANS: Loan[] = [
  {
    id: "l1", type: "bank", amount: 500000, remaining: 350000,
    lender: "CBE Business Loan", dueDate: daysFromNow(540),
    walletId: "w2", active: true,
    payments: [
      { id: "lp1", amount: 50000, date: daysAgo(90), walletId: "w2" },
      { id: "lp2", amount: 50000, date: daysAgo(60), walletId: "w2" },
      { id: "lp3", amount: 25000, date: daysAgo(30), walletId: "w2" },
      { id: "lp4", amount: 25000, date: daysAgo(7), walletId: "w2" },
    ],
  },
  {
    id: "l2", type: "partner", amount: 80000, remaining: 30000,
    lender: "Yohannes Bekele", dueDate: daysFromNow(45),
    walletId: "w3", active: true,
    payments: [
      { id: "lp5", amount: 25000, date: daysAgo(60), walletId: "w3" },
      { id: "lp6", amount: 25000, date: daysAgo(20), walletId: "w3" },
    ],
  },
  {
    id: "l3", type: "family", amount: 25000, remaining: 25000,
    lender: "Alem Worku (Sister)", dueDate: daysFromNow(90),
    walletId: "w1", active: true, payments: [],
  },
];

const SEED_RECURRING: RecurringPayment[] = [
  { id: "r1", name: "HQ Office Rent", amount: 18500, walletId: "w2", category: "Rent", interval: "monthly", advanceMonths: 0, lastPaid: daysAgo(22), active: true, nextDue: daysFromNow(8) },
  { id: "r2", name: "North Branch Rent", amount: 8000, walletId: "w2", category: "Rent", interval: "monthly", advanceMonths: 0, lastPaid: daysAgo(17), active: true, nextDue: daysFromNow(13) },
  { id: "r3", name: "Fiber Internet & Cloud", amount: 2800, walletId: "w4", category: "IT & Internet", interval: "monthly", advanceMonths: 2, lastPaid: daysAgo(10), active: true, nextDue: daysFromNow(50) },
  { id: "r4", name: "Electricity (Main)", amount: 1800, walletId: "w2", category: "Utilities", interval: "monthly", advanceMonths: 0, lastPaid: daysAgo(12), active: true, nextDue: daysFromNow(18) },
  { id: "r5", name: "Security Services", amount: 3500, walletId: "w2", category: "Security", interval: "monthly", advanceMonths: 0, lastPaid: daysAgo(13), active: true, nextDue: daysFromNow(17) },
  { id: "r6", name: "Water & Sanitation", amount: 650, walletId: "w2", category: "Utilities", interval: "monthly", advanceMonths: 0, lastPaid: daysAgo(15), active: true, nextDue: daysFromNow(15) },
  { id: "r7", name: "Staff Medical Insurance", amount: 12000, walletId: "w2", category: "Insurance", interval: "monthly", advanceMonths: 0, lastPaid: daysAgo(5), active: true, nextDue: daysFromNow(25) },
];

const SEED_GOALS: Goal[] = [
  { id: "g1", name: "Piassa Branch Expansion", type: "savings", targetAmount: 300000, currentAmount: 185000, color: "#00D4AA", completed: false, deadline: daysFromNow(90) },
  { id: "g2", name: "Annual Revenue 2M", type: "revenue", targetAmount: 2000000, currentAmount: 1250000, color: "#F5A623", completed: false, deadline: daysFromNow(210) },
  { id: "g3", name: "Emergency Cash Reserve", type: "savings", targetAmount: 200000, currentAmount: 120000, color: "#3B82F6", completed: false },
  { id: "g4", name: "Fleet Vehicle Purchase", type: "savings", targetAmount: 500000, currentAmount: 75000, color: "#A78BFA", completed: false, deadline: daysFromNow(365) },
  { id: "g5", name: "Staff Training Fund", type: "custom", targetAmount: 50000, currentAmount: 32000, color: "#22C55E", completed: false },
];

const SEED_ASSETS: Asset[] = [
  { id: "a1", name: "PS5 Console (Inventory x8)", value: 360000, condition: "excellent", branch: "Main Branch", purchaseDate: daysAgo(45) },
  { id: "a2", name: '65" QLED Smart TVs (x4)', value: 180000, condition: "excellent", branch: "Main Branch", purchaseDate: daysAgo(30) },
  { id: "a3", name: "MacBook Pro M3 (x3)", value: 150000, condition: "good", branch: "Main Branch", purchaseDate: daysAgo(90) },
  { id: "a4", name: "Office Furniture & Fixtures", value: 85000, condition: "good", branch: "Main Branch", purchaseDate: daysAgo(365) },
  { id: "a5", name: "Security Camera System", value: 42000, condition: "excellent", branch: "Main Branch", purchaseDate: daysAgo(120) },
  { id: "a6", name: "Generator (15 KVA)", value: 95000, condition: "good", branch: "Main Branch", purchaseDate: daysAgo(200) },
  { id: "a7", name: "Point-of-Sale Systems (x5)", value: 65000, condition: "good", branch: "North Branch", purchaseDate: daysAgo(180) },
  { id: "a8", name: "Server & Networking Gear", value: 120000, condition: "excellent", branch: "Main Branch", purchaseDate: daysAgo(60) },
  { id: "a9", name: "North Branch Furniture", value: 38000, condition: "good", branch: "North Branch", purchaseDate: daysAgo(240) },
  { id: "a10", name: "iPhone 15 Pro Max (x12)", value: 144000, condition: "excellent", branch: "Main Branch", purchaseDate: daysAgo(15) },
];

const SEED_LOGS: ActivityLog[] = [
  { id: "al1", actor: "Abebe Girma", actorRole: "Super Admin", action: "created", entityType: "Transaction", entityName: "Product Sales", description: "Recorded ETB 85,000 bulk electronics sale — Bole District client", timestamp: daysAgo(2), branch: "Main Branch" },
  { id: "al2", actor: "Tigist Haile", actorRole: "Admin", action: "created", entityType: "Transaction", entityName: "Salaries", description: "Monthly payroll processed — ETB 45,000 for 9 employees", timestamp: daysAgo(3), branch: "Main Branch" },
  { id: "al3", actor: "Tigist Haile", actorRole: "Admin", action: "created", entityType: "Transaction", entityName: "Office Rent", description: "HQ rent paid — ETB 18,500 for Bole Road premises", timestamp: daysAgo(5), branch: "Main Branch" },
  { id: "al4", actor: "Abebe Girma", actorRole: "Super Admin", action: "created", entityType: "Transaction", entityName: "Service Revenue", description: "IT consultancy fee received — ETB 28,000", timestamp: daysAgo(6), branch: "Main Branch" },
  { id: "al5", actor: "Dawit Tesfaye", actorRole: "Employee", action: "created", entityType: "Transaction", entityName: "Procurement", description: "Office supplies batch purchased — ETB 12,000", timestamp: daysAgo(7), branch: "Main Branch" },
  { id: "al6", actor: "Abebe Girma", actorRole: "Super Admin", action: "transferred", entityType: "Transaction", entityName: "CBE → Cash", description: "ETB 50,000 transferred from CBE to Cash reserve", timestamp: daysAgo(11), branch: "Main Branch" },
  { id: "al7", actor: "Dawit Tesfaye", actorRole: "Employee", action: "created", entityType: "Transaction", entityName: "Product Sales", description: "E-commerce batch processed — ETB 65,000 online orders", timestamp: daysAgo(13), branch: "Online" },
  { id: "al8", actor: "Abebe Girma", actorRole: "Super Admin", action: "paid", entityType: "Equb", entityName: "Staff Monthly Equb", description: "Round 5 paid — ETB 5,000. WON payout: ETB 45,000 received", timestamp: daysAgo(30), branch: "Main Branch" },
  { id: "al9", actor: "Abebe Girma", actorRole: "Super Admin", action: "paid", entityType: "Loan", entityName: "CBE Business Loan", description: "Loan installment — ETB 15,000 towards CBE business loan", timestamp: daysAgo(45), branch: "Main Branch" },
  { id: "al10", actor: "Tigist Haile", actorRole: "Admin", action: "created", entityType: "Asset", entityName: "iPhone 15 Pro Max (x12)", description: "Added ETB 144,000 asset — 12 units for retail inventory", timestamp: daysAgo(15), branch: "Main Branch" },
];
// ──────────────────────────────────────────────────────────────────────────────

const KEYS = {
  wallets: "@pluszone/wallets",
  transactions: "@pluszone/transactions",
  equbs: "@pluszone/equbs",
  loans: "@pluszone/loans",
  recurring: "@pluszone/recurring",
  goals: "@pluszone/goals",
  assets: "@pluszone/assets",
  logs: "@pluszone/logs",
  seeded: "@pluszone/seeded_v4",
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
        setWallets(SEED_WALLETS); setTransactions(SEED_TRANSACTIONS);
        setEqubs(SEED_EQUBS); setLoans(SEED_LOANS);
        setRecurringPayments(SEED_RECURRING); setGoals(SEED_GOALS);
        setAssets(SEED_ASSETS); setActivityLogs(SEED_LOGS);
      } else {
        const [w, t, e, l, r, g, a, logs] = await Promise.all([
          AsyncStorage.getItem(KEYS.wallets), AsyncStorage.getItem(KEYS.transactions),
          AsyncStorage.getItem(KEYS.equbs), AsyncStorage.getItem(KEYS.loans),
          AsyncStorage.getItem(KEYS.recurring), AsyncStorage.getItem(KEYS.goals),
          AsyncStorage.getItem(KEYS.assets), AsyncStorage.getItem(KEYS.logs),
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
    setActivityLogs((prev) => { const next = [entry, ...prev]; persist(KEYS.logs, next); return next; });
  }, [persist]);

  const getWallet = useCallback((id: string) => wallets.find((w) => w.id === id), [wallets]);

  const addWallet = useCallback((w: Omit<Wallet, "id">) => {
    const newW: Wallet = { ...w, id: genId() };
    setWallets((prev) => { const next = [...prev, newW]; persist(KEYS.wallets, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Wallet", entityName: w.name, description: `Created wallet "${w.name}" with ETB ${w.balance.toLocaleString()} initial balance`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const updateWallet = useCallback((id: string, w: Partial<Wallet>) => {
    setWallets((prev) => { const next = prev.map((x) => x.id === id ? { ...x, ...w } : x); persist(KEYS.wallets, next); return next; });
  }, [persist]);

  const deleteWallet = useCallback((id: string) => {
    setWallets((prev) => { const next = prev.filter((x) => x.id !== id); persist(KEYS.wallets, next); return next; });
  }, [persist]);

  const addTransaction = useCallback((tx: Omit<Transaction, "id">): boolean => {
    const sourceWallet = wallets.find((w) => w.id === tx.walletId);
    if (!sourceWallet) return false;
    if ((tx.type === "expense" || tx.type === "transfer" || tx.type === "equb_payment" || tx.type === "loan_payment" || tx.type === "recurring") && sourceWallet.balance < tx.amount) return false;
    const newTx: Transaction = { ...tx, id: genId() };
    setTransactions((prev) => { const next = [newTx, ...prev]; persist(KEYS.transactions, next); return next; });
    setWallets((prev) => {
      const next = prev.map((w) => {
        if (w.id === tx.walletId) {
          const isOut = tx.type === "expense" || tx.type === "equb_payment" || tx.type === "loan_payment" || tx.type === "recurring";
          const isTransfer = tx.type === "transfer";
          if (isTransfer) return { ...w, balance: w.balance - tx.amount };
          return { ...w, balance: w.balance + (isOut ? -tx.amount : tx.amount) };
        }
        if (tx.toWalletId && w.id === tx.toWalletId && tx.type === "transfer") return { ...w, balance: w.balance + tx.amount };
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
          const isOut = tx.type === "expense" || tx.type === "equb_payment" || tx.type === "loan_payment" || tx.type === "recurring";
          if (tx.type === "transfer") return { ...w, balance: w.balance + tx.amount };
          return { ...w, balance: w.balance + (isOut ? tx.amount : -tx.amount) };
        }
        if (tx.toWalletId && w.id === tx.toWalletId && tx.type === "transfer") return { ...w, balance: w.balance - tx.amount };
        return w;
      });
      persist(KEYS.wallets, next);
      return next;
    });
  }, [transactions, persist]);

  const addEqub = useCallback((e: Omit<Equb, "id" | "payments" | "currentRound">) => {
    const newE: Equb = { ...e, id: genId(), currentRound: 1, payments: [] };
    setEqubs((prev) => { const next = [...prev, newE]; persist(KEYS.equbs, next); return next; });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Equb", entityName: e.name, description: `Created Equb "${e.name}" — ${e.members} members, ETB ${e.contribution.toLocaleString()}/round`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog]);

  const payEqubRound = useCallback((equbId: string, walletId: string, won: boolean, payoutWalletId?: string, userName = "User"): boolean => {
    const equb = equbs.find((e) => e.id === equbId);
    const wallet = wallets.find((w) => w.id === walletId);
    if (!equb || !wallet || wallet.balance < equb.contribution) return false;
    const netPool = (equb.members - 1) * equb.contribution;
    addTransaction({ type: "equb_payment", amount: equb.contribution, walletId, category: "Equb", reason: `${equb.name} — Round ${equb.currentRound}`, date: today(), createdBy: userName });
    if (won && payoutWalletId) addTransaction({ type: "equb_payout", amount: netPool, walletId: payoutWalletId, category: "Equb", reason: `${equb.name} — Payout Round ${equb.currentRound}`, date: today(), createdBy: userName });
    const payment: EqubPayment = { id: genId(), round: equb.currentRound, walletId, date: today(), won, payoutWalletId };
    setEqubs((prev) => { const next = prev.map((e) => e.id === equbId ? { ...e, currentRound: e.currentRound + 1, payments: [...e.payments, payment] } : e); persist(KEYS.equbs, next); return next; });
    addLog({ actor: userName, actorRole: "Admin", action: "paid", entityType: "Equb", entityName: equb.name, description: `Round ${equb.currentRound} paid${won ? " — WON payout" : ""}: ETB ${equb.contribution.toLocaleString()}`, timestamp: today(), branch: "Main Branch" });
    return true;
  }, [equbs, wallets, addTransaction, persist, addLog]);

  const addLoan = useCallback((l: Omit<Loan, "id" | "remaining" | "payments">) => {
    const newL: Loan = { ...l, id: genId(), remaining: l.amount, payments: [] };
    setLoans((prev) => { const next = [...prev, newL]; persist(KEYS.loans, next); return next; });
    addTransaction({ type: "loan_received", amount: l.amount, walletId: l.walletId, category: "Loan", reason: `Loan received from ${l.lender}`, date: today(), createdBy: "User" });
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Loan", entityName: `Loan from ${l.lender}`, description: `Added ${l.type} loan — ETB ${l.amount.toLocaleString()} from ${l.lender}`, timestamp: today(), branch: "Main Branch" });
  }, [persist, addLog, addTransaction]);

  const payLoan = useCallback((loanId: string, amount: number, walletId: string, userName = "User"): boolean => {
    const loan = loans.find((l) => l.id === loanId);
    const wallet = wallets.find((w) => w.id === walletId);
    if (!loan || !wallet || wallet.balance < amount) return false;
    addTransaction({ type: "loan_payment", amount, walletId, category: "Loan", reason: `Repayment — ${loan.lender}`, date: today(), createdBy: userName });
    const payment: LoanPayment = { id: genId(), amount, date: today(), walletId };
    setLoans((prev) => { const next = prev.map((l) => { if (l.id !== loanId) return l; const r = Math.max(0, l.remaining - amount); return { ...l, remaining: r, payments: [...l.payments, payment], active: r > 0 }; }); persist(KEYS.loans, next); return next; });
    addLog({ actor: userName, actorRole: "Admin", action: "paid", entityType: "Loan", entityName: `Loan — ${loan.lender}`, description: `ETB ${amount.toLocaleString()} repaid. Remaining: ETB ${Math.max(0, loan.remaining - amount).toLocaleString()}`, timestamp: today(), branch: "Main Branch" });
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
    addLog({ actor: "User", actorRole: "Admin", action: "created", entityType: "Asset", entityName: a.name, description: `Asset added — ${a.name}: ETB ${a.value.toLocaleString()}`, timestamp: today(), branch: a.branch });
  }, [persist, addLog]);

  const deleteAsset = useCallback((id: string) => {
    setAssets((prev) => { const next = prev.filter((a) => a.id !== id); persist(KEYS.assets, next); return next; });
  }, [persist]);

  // ── Analytics ─────────────────────────────────────────────────────────────
  const getTotalBalance = useCallback(() => wallets.reduce((sum, w) => sum + w.balance, 0), [wallets]);

  const _monthTxs = useCallback((month: number, year: number) => {
    return transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === month && d.getFullYear() === year;
    });
  }, [transactions]);

  const getMonthlyIncome = useCallback(() => {
    const now = new Date();
    return _monthTxs(now.getMonth(), now.getFullYear())
      .filter((t) => t.type === "income" || t.type === "equb_payout" || t.type === "loan_received")
      .reduce((sum, t) => sum + t.amount, 0);
  }, [_monthTxs]);

  const getMonthlyExpense = useCallback(() => {
    const now = new Date();
    return _monthTxs(now.getMonth(), now.getFullYear())
      .filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring")
      .reduce((sum, t) => sum + t.amount, 0);
  }, [_monthTxs]);

  const getLastMonthData = useCallback(() => {
    const now = new Date();
    const lm = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const ly = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const txs = _monthTxs(lm, ly);
    const income = txs.filter((t) => t.type === "income" || t.type === "equb_payout" || t.type === "loan_received").reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring").reduce((s, t) => s + t.amount, 0);
    return { income, expense };
  }, [_monthTxs]);

  const getYearToDate = useCallback(() => {
    const year = new Date().getFullYear();
    const yearTxs = transactions.filter((t) => new Date(t.date).getFullYear() === year);
    const income = yearTxs.filter((t) => t.type === "income" || t.type === "equb_payout" || t.type === "loan_received").reduce((s, t) => s + t.amount, 0);
    const expense = yearTxs.filter((t) => t.type === "expense" || t.type === "equb_payment" || t.type === "loan_payment" || t.type === "recurring").reduce((s, t) => s + t.amount, 0);
    return { income, expense, profit: income - expense };
  }, [transactions]);

  const getHealthScore = useCallback(() => {
    const income = getMonthlyIncome();
    const expense = getMonthlyExpense();
    const total = getTotalBalance();
    if (income === 0 && total === 0) return 50;
    const profitRatio = income > 0 ? Math.min((income - expense) / income, 1) : 0;
    const balanceScore = Math.min(total / 500000, 1);
    const score = Math.round((profitRatio * 0.65 + balanceScore * 0.35) * 100);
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
      const dayTxs = transactions.filter((t) => {
        const td = new Date(t.date);
        return td.getDate() === d.getDate() && td.getMonth() === d.getMonth() && td.getFullYear() === d.getFullYear();
      });
      income.push(dayTxs.filter((t) => t.type === "income" || t.type === "equb_payout" || t.type === "loan_received").reduce((s, t) => s + t.amount, 0));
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
    return upcoming.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [recurringPayments, equbs, loans]);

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
      .sort((a, b) => b.amount - a.amount)
      .slice(0, limit);
  }, [transactions]);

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
      getLastMonthData, getYearToDate,
      getHealthScore, getWeeklyData, getUpcomingPayments, getTopCategories,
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
