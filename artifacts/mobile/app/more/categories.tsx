import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/Toast";
import { useData } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useState } from "react";
import {
  Alert, KeyboardAvoidingView, Modal,
  Platform, Pressable, SectionList, StyleSheet, Text, TextInput, View,
} from "react-native";

type GroupKey = "revenue" | "expense" | "system" | "custom";

const SYSTEM_CATS = new Set(["Equb", "Loan", "Transfer"]);

const GROUP_DEF: { key: GroupKey; label: string; icon: "arrow-down-left" | "arrow-up-right" | "settings" | "tag"; cats: string[] }[] = [
  {
    key: "revenue", label: "Revenue", icon: "arrow-down-left",
    cats: ["Product Sales", "Service Revenue", "Consulting"],
  },
  {
    key: "expense", label: "Expense", icon: "arrow-up-right",
    cats: ["Salaries", "Rent", "Procurement", "IT & Internet", "Utilities", "Transport", "Marketing", "Insurance", "Security"],
  },
  {
    key: "system", label: "System", icon: "settings",
    cats: ["Equb", "Loan", "Transfer"],
  },
];

const KNOWN_CATS = new Set(GROUP_DEF.flatMap((g) => g.cats));

export default function CategoriesScreen() {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { categories, addCategory, updateCategory, deleteCategory } = useData();
  const { canManageCategories, isSuperAdmin } = useAuth();
  const { showToast, ToastEl } = useToast();

  const [showAdd, setShowAdd] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");

  const handleAdd = () => {
    if (!inputValue.trim()) return;
    const ok = addCategory(inputValue.trim());
    if (!ok) { Alert.alert("Duplicate", "This category already exists."); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showToast("Category added");
    setInputValue(""); setShowAdd(false);
  };

  const handleEdit = () => {
    if (!editingName || !inputValue.trim()) return;
    if (inputValue.trim() === editingName) { setEditingName(null); return; }
    updateCategory(editingName, inputValue.trim());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showToast(`Renamed to "${inputValue.trim()}"`);
    setInputValue(""); setEditingName(null);
  };

  const handleDelete = (name: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      "Delete Category",
      `Remove "${name}"?\n\nTransactions using it will keep the name.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete", style: "destructive",
          onPress: () => {
            deleteCategory(name);
            showToast(`"${name}" deleted`, "error");
          },
        },
      ]
    );
  };

  const openEdit = (name: string) => {
    setEditingName(name);
    setInputValue(name);
  };

  const customCats = categories.filter((c) => !KNOWN_CATS.has(c)).sort((a, b) => a.localeCompare(b));

  const sections = useMemo(() => {
    const result = GROUP_DEF.map((g) => ({
      key: g.key,
      title: g.label,
      icon: g.icon,
      data: g.cats.filter((cat) => categories.includes(cat)),
      editable: g.key !== "system",
    })).filter((s) => s.data.length > 0);
    if (customCats.length > 0) {
      result.push({ key: "custom" as GroupKey, title: "Custom", icon: "tag" as const, data: customCats, editable: true });
    }
    return result;
  }, [categories, customCats]);

  const groupColors: Record<GroupKey, { icon: string; bg: string }> = {
    revenue: { icon: c.income, bg: c.incomeLight },
    expense: { icon: c.expense, bg: c.expenseLight },
    system: { icon: c.textSecondary, bg: c.cardElevated },
    custom: { icon: c.primary, bg: c.primaryLight },
  };

  const renderItem = ({ item, section }: { item: string; section: typeof sections[number] }) => {
    const gColor = groupColors[section.key as GroupKey];
    const isSystem = SYSTEM_CATS.has(item);
    const canEdit = canManageCategories() && section.editable && !isSystem;
    const canDel = isSuperAdmin() && section.editable && !isSystem;
    return (
      <View style={[styles.item, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={[styles.itemIcon, { backgroundColor: gColor.bg }]}>
          <Feather name={section.icon} size={13} color={gColor.icon} />
        </View>
        <Text style={[styles.itemName, { color: c.text }]}>{item}</Text>
        {isSystem && (
          <View style={[styles.lockBadge, { backgroundColor: c.cardElevated }]}>
            <Feather name="lock" size={10} color={c.textMuted} />
          </View>
        )}
        {(canEdit || canDel) && (
          <View style={styles.itemActions}>
            {canEdit && (
              <Pressable
                onPress={() => openEdit(item)}
                style={[styles.actionBtn, { backgroundColor: c.primaryLight }]}
              >
                <Feather name="edit-2" size={12} color={c.primary} />
              </Pressable>
            )}
            {canDel && (
              <Pressable
                onPress={() => handleDelete(item)}
                style={[styles.actionBtn, { backgroundColor: c.expenseLight }]}
              >
                <Feather name="trash-2" size={12} color={c.expense} />
              </Pressable>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderSectionHeader = ({ section }: { section: typeof sections[number] }) => {
    const gColor = groupColors[section.key as GroupKey];
    return (
      <View style={[styles.sectionHeader, { backgroundColor: c.background }]}>
        <View style={[styles.sectionIconBox, { backgroundColor: gColor.bg }]}>
          <Feather name={section.icon} size={13} color={gColor.icon} />
        </View>
        <Text style={[styles.sectionTitle, { color: gColor.icon }]}>{section.title}</Text>
        <View style={[styles.sectionCount, { backgroundColor: gColor.bg }]}>
          <Text style={[styles.sectionCountText, { color: gColor.icon }]}>{section.data.length}</Text>
        </View>
        {section.key === "system" && (
          <Text style={[styles.systemNote, { color: c.textMuted }]}>read-only</Text>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {ToastEl}
      <View style={[styles.summaryCard, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={styles.summaryRow}>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={[styles.summaryNum, { color: c.primary }]}>{categories.length}</Text>
            <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Total</Text>
          </View>
          <View style={[styles.summaryDiv, { backgroundColor: c.border }]} />
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={[styles.summaryNum, { color: c.income }]}>{sections.find((s) => s.key === "revenue")?.data.length ?? 0}</Text>
            <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Revenue</Text>
          </View>
          <View style={[styles.summaryDiv, { backgroundColor: c.border }]} />
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={[styles.summaryNum, { color: c.expense }]}>{sections.find((s) => s.key === "expense")?.data.length ?? 0}</Text>
            <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Expense</Text>
          </View>
          <View style={[styles.summaryDiv, { backgroundColor: c.border }]} />
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={[styles.summaryNum, { color: c.primary }]}>{customCats.length}</Text>
            <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Custom</Text>
          </View>
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120, paddingTop: 4 }}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="tag" size={40} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>No categories yet</Text>
          </View>
        }
        SectionSeparatorComponent={() => <View style={{ height: 8 }} />}
        ItemSeparatorComponent={() => <View style={{ height: 6 }} />}
        renderSectionFooter={() => <View style={{ height: 4 }} />}
      />

      {canManageCategories() && (
        <Pressable
          style={[styles.fab, { backgroundColor: c.primary }]}
          onPress={() => { setInputValue(""); setShowAdd(true); }}
        >
          <Feather name="plus" size={22} color={c.primaryForeground} />
        </Pressable>
      )}

      <Modal visible={showAdd} transparent animationType="fade" onRequestClose={() => setShowAdd(false)}>
        <Pressable style={styles.overlay} onPress={() => setShowAdd(false)} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.dialog}>
          <View style={[styles.dialogCard, { backgroundColor: c.card }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: c.primaryLight }]}>
                <Feather name="tag" size={16} color={c.primary} />
              </View>
              <View>
                <Text style={[styles.dialogTitle, { color: c.text }]}>New Category</Text>
                <Text style={[styles.dialogSub, { color: c.textMuted }]}>Added to Custom group</Text>
              </View>
            </View>
            <TextInput
              style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
              value={inputValue}
              onChangeText={setInputValue}
              placeholder="e.g. Commission, Fuel..."
              placeholderTextColor={c.textMuted}
              autoFocus
              onSubmitEditing={handleAdd}
            />
            <View style={styles.dialogBtns}>
              <Pressable style={[styles.dialogBtn, { borderColor: c.border }]} onPress={() => setShowAdd(false)}>
                <Text style={[styles.dialogBtnText, { color: c.textSecondary }]}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.dialogBtn, { backgroundColor: c.primary, borderColor: c.primary }]} onPress={handleAdd}>
                <Text style={[styles.dialogBtnText, { color: c.primaryForeground }]}>Add</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={!!editingName} transparent animationType="fade" onRequestClose={() => setEditingName(null)}>
        <Pressable style={styles.overlay} onPress={() => setEditingName(null)} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.dialog}>
          <View style={[styles.dialogCard, { backgroundColor: c.card }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: c.primaryLight }]}>
                <Feather name="edit-2" size={16} color={c.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.dialogTitle, { color: c.text }]}>Rename Category</Text>
                <Text style={[styles.dialogSub, { color: c.textMuted }]} numberOfLines={1}>"{editingName}"</Text>
              </View>
            </View>
            <TextInput
              style={[styles.input, { backgroundColor: c.cardElevated, color: c.text, borderColor: c.border }]}
              value={inputValue}
              onChangeText={setInputValue}
              autoFocus
              onSubmitEditing={handleEdit}
            />
            <View style={styles.dialogBtns}>
              <Pressable style={[styles.dialogBtn, { borderColor: c.border }]} onPress={() => setEditingName(null)}>
                <Text style={[styles.dialogBtnText, { color: c.textSecondary }]}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.dialogBtn, { backgroundColor: c.primary, borderColor: c.primary }]} onPress={handleEdit}>
                <Text style={[styles.dialogBtnText, { color: c.primaryForeground }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    summaryCard: { marginHorizontal: 16, marginTop: 12, marginBottom: 4, borderRadius: 16, padding: 16, borderWidth: 1 },
    summaryRow: { flexDirection: "row", alignItems: "center" },
    summaryDiv: { width: 1, height: 36, marginHorizontal: 4 },
    summaryNum: { fontSize: 22, fontWeight: "800" as const },
    summaryLabel: { fontSize: 11, marginTop: 2 },
    sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 16, paddingBottom: 8 },
    sectionIconBox: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    sectionTitle: { fontSize: 13, fontWeight: "700" as const, letterSpacing: 0.3, flex: 1 },
    sectionCount: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
    sectionCountText: { fontSize: 11, fontWeight: "700" as const },
    systemNote: { fontSize: 11 },
    item: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, padding: 12, borderWidth: 1 },
    itemIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    itemName: { flex: 1, fontSize: 14, fontWeight: "500" as const },
    lockBadge: { width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center" },
    itemActions: { flexDirection: "row", gap: 6 },
    actionBtn: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
    emptyText: { fontSize: 15 },
    fab: { position: "absolute", right: 20, bottom: 30, width: 54, height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    overlay: { flex: 1, backgroundColor: "#00000066" },
    dialog: { position: "absolute", left: 20, right: 20, top: "35%" },
    dialogCard: { borderRadius: 20, padding: 20 },
    dialogHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
    dialogIconBox: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    dialogTitle: { fontSize: 17, fontWeight: "700" as const },
    dialogSub: { fontSize: 12, marginTop: 2 },
    input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginBottom: 16 },
    dialogBtns: { flexDirection: "row", gap: 10 },
    dialogBtn: { flex: 1, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1 },
    dialogBtnText: { fontSize: 15, fontWeight: "600" as const },
  });
}
