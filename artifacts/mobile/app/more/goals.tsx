import { useAuth } from "@/contexts/AuthContext";
import DateFilterBar, { DatePreset, getDateRange, inDateRange } from "@/components/DateFilterBar";
import { useData, type Goal, type GoalType } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function fmt(n: number) { return `ETB ${n.toLocaleString("en-US")}`; }

const GOAL_COLORS = ["#00D4AA", "#F5A623", "#3B82F6", "#A78BFA", "#22C55E", "#EF4444", "#EC4899"];
const GOAL_TYPES: { label: string; value: GoalType }[] = [
  { label: "Savings", value: "savings" }, { label: "Revenue", value: "revenue" },
  { label: "Profit", value: "profit" }, { label: "Expense Cut", value: "expense_reduction" },
  { label: "Custom", value: "custom" },
];

function GoalCard({ goal, onAddFunds, onDelete }: { goal: Goal; onAddFunds: () => void; onDelete: () => void }) {
  const { c } = useTheme();
  const progress = Math.min(goal.currentAmount / goal.targetAmount, 1);
  return (
    <Pressable style={[styles.card, { borderColor: goal.color + "44" }]} onLongPress={onDelete}>
      <LinearGradient colors={[goal.color + "22", goal.color + "08"]} style={styles.cardGrad}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.goalName, { color: c.text }]}>{goal.name}</Text>
            <Text style={[styles.goalType, { color: c.textSecondary }]}>{goal.type.replace("_", " ")}</Text>
          </View>
          {goal.completed ? (
            <View style={[styles.badge, { backgroundColor: c.incomeLight }]}>
              <Feather name="check-circle" size={12} color={c.income} />
              <Text style={[styles.badgeText, { color: c.income }]}>Achieved!</Text>
            </View>
          ) : goal.deadline ? (
            <View style={[styles.badge, { backgroundColor: goal.color + "22" }]}>
              <Feather name="calendar" size={11} color={goal.color} />
              <Text style={[styles.badgeText, { color: goal.color }]}>
                {new Date(goal.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={[styles.amountsRow, { borderTopColor: "#FFFFFF11" }]}>
          <View><Text style={[styles.amountLabel, { color: c.textMuted }]}>Current</Text><Text style={[styles.amountValue, { color: goal.color }]}>{fmt(goal.currentAmount)}</Text></View>
          <View style={[styles.divider, { backgroundColor: "#FFFFFF11" }]} />
          <View><Text style={[styles.amountLabel, { color: c.textMuted }]}>Target</Text><Text style={[styles.amountValue, { color: c.text }]}>{fmt(goal.targetAmount)}</Text></View>
          <View style={[styles.divider, { backgroundColor: "#FFFFFF11" }]} />
          <View><Text style={[styles.amountLabel, { color: c.textMuted }]}>Left</Text><Text style={[styles.amountValue, { color: c.expense }]}>{fmt(Math.max(0, goal.targetAmount - goal.currentAmount))}</Text></View>
        </View>
        <View style={[styles.progressBar, { backgroundColor: "#FFFFFF22" }]}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` as `${number}%`, backgroundColor: goal.color }]} />
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={[styles.progressLabel, { color: c.textMuted }]}>{Math.round(progress * 100)}% complete</Text>
          {!goal.completed && (
            <Pressable onPress={onAddFunds} style={[styles.addFundsBtn, { backgroundColor: goal.color + "22", borderColor: goal.color + "44" }]}>
              <Feather name="plus" size={12} color={goal.color} />
              <Text style={[styles.addFundsText, { color: goal.color }]}>Add Funds</Text>
            </Pressable>
          )}
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function AddFundsModal({ visible, goal, onClose }: { visible: boolean; goal: Goal | null; onClose: () => void }) {
  const { c } = useTheme();
  const { updateGoalProgress } = useData();
  const [amount, setAmount] = useState("");
  if (!goal) return null;
  const handleAdd = () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { Alert.alert("Invalid Amount"); return; }
    updateGoalProgress(goal.id, amt);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setAmount(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>Add to "{goal.name}"</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <View style={[styles.infoBox, { backgroundColor: goal.color + "22" }]}>
          <Text style={[styles.infoLabel, { color: c.textSecondary }]}>Remaining to target</Text>
          <Text style={[styles.infoValue, { color: goal.color }]}>{fmt(Math.max(0, goal.targetAmount - goal.currentAmount))}</Text>
        </View>
        <Text style={[styles.label, { color: c.textSecondary }]}>Amount (ETB)</Text>
        <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={c.textMuted} autoFocus />
        <Pressable onPress={handleAdd} style={styles.saveBtn}>
          <LinearGradient colors={[goal.color, goal.color + "CC"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Text style={styles.saveBtnText}>Add Funds</Text>
          </LinearGradient>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AddGoalModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const { addGoal } = useData();
  const [name, setName] = useState(""); const [type, setType] = useState<GoalType>("savings"); const [target, setTarget] = useState(""); const [colorIdx, setColorIdx] = useState(0);
  const handleSave = () => {
    if (!name || !target) { Alert.alert("Fill all fields"); return; }
    addGoal({ name, type, targetAmount: parseFloat(target), currentAmount: 0, color: GOAL_COLORS[colorIdx], completed: false });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName(""); setTarget(""); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.sheet, { backgroundColor: c.card }]}>
        <View style={[styles.handle, { backgroundColor: c.border }]} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: c.text }]}>New Goal</Text>
          <Pressable onPress={onClose}><Feather name="x" size={22} color={c.textSecondary} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Goal Name</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={name} onChangeText={setName} placeholder="e.g. Buy new equipment" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Goal Type</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" as const, gap: 8, marginBottom: 16 }}>
            {GOAL_TYPES.map((t) => (
              <Pressable key={t.value} onPress={() => setType(t.value)}
                style={[styles.chip, { backgroundColor: c.cardElevated, borderColor: c.border }, type === t.value && { backgroundColor: GOAL_COLORS[colorIdx] + "33", borderColor: GOAL_COLORS[colorIdx] }]}>
                <Text style={[styles.chipText, { color: c.textSecondary }, type === t.value && { color: GOAL_COLORS[colorIdx] }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textSecondary }]}>Target Amount (ETB)</Text>
          <TextInput style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]} value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="100000" placeholderTextColor={c.textMuted} />
          <Text style={[styles.label, { color: c.textSecondary }]}>Color</Text>
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 20 }}>
            {GOAL_COLORS.map((col, i) => (
              <Pressable key={col} onPress={() => setColorIdx(i)} style={[styles.colorDot, { backgroundColor: col }, colorIdx === i && styles.colorDotSelected]} />
            ))}
          </View>
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <LinearGradient colors={[GOAL_COLORS[colorIdx], GOAL_COLORS[colorIdx] + "CC"]} style={styles.saveBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.saveBtnText}>Create Goal</Text>
            </LinearGradient>
          </Pressable>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function GoalsScreen() {
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { goals, deleteGoal } = useData();
  const { canManageFinancials, canDelete } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const [addingFunds, setAddingFunds] = useState<Goal | null>(null);
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const dateRange = useMemo(() => getDateRange(datePreset), [datePreset]);
  const filtered = useMemo(() =>
    goals.filter((g) => !g.deadline || inDateRange(g.deadline, dateRange) || datePreset === "all"),
    [goals, dateRange, datePreset]
  );

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <DateFilterBar selected={datePreset} onChange={setDatePreset} resultCount={filtered.length} style={{ marginTop: 8 }} />
      <FlatList
        data={filtered}
        keyExtractor={(g) => g.id}
        renderItem={({ item }) => (
          <GoalCard goal={item}
            onAddFunds={() => setAddingFunds(item)}
            onDelete={() => {
              if (!canDelete()) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              Alert.alert("Delete Goal", `Delete "${item.name}"?`, [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: () => deleteGoal(item.id) },
              ]);
            }}
          />
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 80 + bottomPad, gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="target" size={40} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>No goals yet</Text>
          </View>
        }
      />
      {canManageFinancials() && (
        <Pressable onPress={() => setShowAdd(true)} style={[styles.fab, { bottom: 24 + bottomPad }]}>
          <LinearGradient colors={["#F5A623", "#E67E22"]} style={styles.fabGrad}>
            <Feather name="plus" size={22} color="#fff" />
          </LinearGradient>
        </Pressable>
      )}
      <AddGoalModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <AddFundsModal visible={!!addingFunds} goal={addingFunds} onClose={() => setAddingFunds(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: 16, overflow: "hidden", borderWidth: 1 },
  cardGrad: { padding: 18 },
  goalName: { fontSize: 17, fontWeight: "700" as const },
  goalType: { fontSize: 12, marginTop: 2, textTransform: "capitalize" as const },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: "600" as const },
  amountsRow: { flexDirection: "row", marginTop: 14, paddingTop: 14, borderTopWidth: 1, alignItems: "center" },
  amountLabel: { fontSize: 11, marginBottom: 4 },
  amountValue: { fontSize: 13, fontWeight: "700" as const },
  divider: { width: 1, height: 32, marginHorizontal: 12 },
  progressBar: { height: 8, borderRadius: 4, marginTop: 14, overflow: "hidden" },
  progressFill: { height: 8, borderRadius: 4 },
  progressLabel: { fontSize: 12, marginTop: 6 },
  addFundsBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, marginTop: 6 },
  addFundsText: { fontSize: 12, fontWeight: "600" as const },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15 },
  fab: { position: "absolute", right: 20, borderRadius: 16, overflow: "hidden" },
  fabGrad: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, backgroundColor: "#00000088" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" as const, marginBottom: 16 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontWeight: "700" as const },
  infoBox: { borderRadius: 12, padding: 14, marginBottom: 16 },
  infoLabel: { fontSize: 12 },
  infoValue: { fontSize: 20, fontWeight: "800" as const, marginTop: 4 },
  label: { fontSize: 13, fontWeight: "600" as const, marginBottom: 8 },
  input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
  colorDot: { width: 30, height: 30, borderRadius: 15 },
  colorDotSelected: { transform: [{ scale: 1.25 }], borderWidth: 3, borderColor: "#fff" },
  saveBtn: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  saveBtnGrad: { height: 52, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#fff" },
});
