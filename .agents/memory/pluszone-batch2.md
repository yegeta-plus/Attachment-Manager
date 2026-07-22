---
name: PlusZone feature batch 2
description: Patterns and gotchas from implementing 7 features in PlusZone mobile ERP (July 2026)
---

## Features implemented
1. Scroll-hide filter bar in Transactions (Animated.Value, onScroll on SectionList, `useNativeDriver: false` required for maxHeight interpolation)
2. "Revenue" → "Income" rename (P&L strip + MTD KPI card + DEFAULT_CATEGORIES "Service Revenue" → "Service Income")
3. Daily auto-backup + Backup & Restore screen (`app/more/backup.tsx`; keys `@pluszone/backup_YYYY-MM-DD` + index `@pluszone/backup_index`)
4. Auth guard in `(tabs)/_layout.tsx` — `useAuth()` + `<Redirect href="/login" />` when user is null
5. Theme toggle icon in dashboard header — cycles dark→light→system using `setMode()`
6. Offline indicator + 1-second auto-refresh — `navigator.onLine` + events for web; periodic fetch ping for native; `setInterval` ticker for greeting/date refresh
7. Credit sale (`credit_sale` TransactionType) — records income without touching wallet; auto-creates receivable; `clock` icon; "Credit" filter chip; customer name field in AddTransactionModal

## Key gotchas

**Generic arrow functions in .tsx files**
`const fn = async <T>(...) => {}` fails — JSX parser interprets `<T>` as JSX. Use a named `function` declaration inside the callback or use `<T,>` trailing comma.

**@react-native-community/netinfo crash**
Version 12.0.1 crashes Metro with ENOENT on a `_tmp_NNN` directory. Removed; use `navigator.onLine` (web) + periodic fetch ping (native) instead.

**Animated.View with maxHeight interpolation**
Must use `useNativeDriver: false` — native driver does not support `maxHeight`. Pattern:
```tsx
const anim = useRef(new Animated.Value(1)).current;
<Animated.View style={{ opacity: anim, maxHeight: anim.interpolate({ inputRange: [0,1], outputRange: [0, 260] }), overflow: "hidden" }}>
```

**credit_sale income calculations**
All income aggregation functions in DataContext (getMonthlyIncome, getLastMonthData, getYearToDate, getWeeklyData) needed `|| t.type === "credit_sale"` added to their income filters.

**addReceivable type**
`Receivable` interface does NOT have `addedBy` field. Fields are: customerName, amount, outstanding (omitted), dueDate, category, status (omitted), note, createdDate (omitted), collections (omitted).

**Backup & Restore access**
Gated behind `canManageFinancials()` (admin/superadmin). Auto-backup fires 6 seconds after mount (delayed to let main data load settle). Keeps 30 daily snapshots.

**ThemeMode import**
Must be imported as `type ThemeMode` from `@/contexts/ThemeContext` when used in index.tsx.

**Tab auth guard**
`(tabs)/_layout.tsx` now imports `useAuth` and `Redirect` from expo-router. TabLayout calls `useAuth()` first, returns `<Redirect href="/login" />` if no user.
