import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/DataContext";
import { useTheme, type ThemeColors } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useState } from "react";
import {
  Alert, FlatList, KeyboardAvoidingView, Modal,
  Platform, Pressable, StyleSheet, Text, TextInput, View,
} from "react-native";

export default function CategoriesScreen() {
  const { c } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { categories, addCategory, updateCategory, deleteCategory } = useData();
  const { canManageCategories, isSuperAdmin } = useAuth();
  const [showAdd, setShowAdd] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");

  const handleAdd = () => {
    if (!inputValue.trim()) return;
    const ok = addCategory(inputValue.trim());
    if (!ok) { Alert.alert("Duplicate", "This category already exists."); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setInputValue(""); setShowAdd(false);
  };

  const handleEdit = () => {
    if (!editingName || !inputValue.trim()) return;
    updateCategory(editingName, inputValue.trim());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setInputValue(""); setEditingName(null);
  };

  const handleDelete = (name: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Delete Category", `Remove "${name}"?\n\nTransactions using it will keep the name.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { deleteCategory(name); } },
    ]);
  };

  const openEdit = (name: string) => {
    setEditingName(name);
    setInputValue(name);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      {/* Summary */}
      <View style={[styles.summaryCard, { backgroundColor: c.card, borderColor: c.border }]}>
        <Text style={[styles.summaryCount, { color: c.primary }]}>{categories.length}</Text>
        <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>Categories defined</Text>
        <Text style={[styles.summaryHint, { color: c.textMuted }]}>Used when creating transactions</Text>
      </View>

      <FlatList
        data={[...categories].sort((a, b) => a.localeCompare(b))}
        keyExtractor={(item) => item}
        renderItem={({ item }) => (
          <View style={[styles.item, { backgroundColor: c.card, borderColor: c.border }]}>
            <View style={[styles.itemIcon, { backgroundColor: c.primaryLight }]}>
              <Feather name="tag" size={14} color={c.primary} />
            </View>
            <Text style={[styles.itemName, { color: c.text }]}>{item}</Text>
            {canManageCategories() && (
              <View style={styles.itemActions}>
                <Pressable
                  onPress={() => openEdit(item)}
                  style={[styles.actionBtn, { backgroundColor: c.primaryLight }]}
                >
                  <Feather name="edit-2" size={13} color={c.primary} />
                </Pressable>
                {isSuperAdmin() && (
                  <Pressable
                    onPress={() => handleDelete(item)}
                    style={[styles.actionBtn, { backgroundColor: c.expenseLight }]}
                  >
                    <Feather name="trash-2" size={13} color={c.expense} />
                  </Pressable>
                )}
              </View>
            )}
          </View>
        )}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100, gap: 8, paddingTop: 12 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="tag" size={40} color={c.textMuted} />
            <Text style={[styles.emptyText, { color: c.textMuted }]}>No categories yet</Text>
          </View>
        }
      />

      {/* Add FAB */}
      {canManageCategories() && (
        <Pressable
          style={[styles.fab, { backgroundColor: c.primary }]}
          onPress={() => { setInputValue(""); setShowAdd(true); }}
        >
          <Feather name="plus" size={22} color={c.primaryForeground} />
        </Pressable>
      )}

      {/* Add Modal */}
      <Modal visible={showAdd} transparent animationType="fade" onRequestClose={() => setShowAdd(false)}>
        <Pressable style={styles.overlay} onPress={() => setShowAdd(false)} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.dialog}>
          <View style={[styles.dialogCard, { backgroundColor: c.card }]}>
            <Text style={[styles.dialogTitle, { color: c.text }]}>New Category</Text>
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

      {/* Edit Modal */}
      <Modal visible={!!editingName} transparent animationType="fade" onRequestClose={() => setEditingName(null)}>
        <Pressable style={styles.overlay} onPress={() => setEditingName(null)} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.dialog}>
          <View style={[styles.dialogCard, { backgroundColor: c.card }]}>
            <Text style={[styles.dialogTitle, { color: c.text }]}>Rename Category</Text>
            <Text style={[styles.dialogSub, { color: c.textMuted }]}>All transactions using "{editingName}" will be updated.</Text>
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
    summaryCard: { marginHorizontal: 16, marginTop: 12, marginBottom: 4, borderRadius: 16, padding: 16, borderWidth: 1, alignItems: "center" },
    summaryCount: { fontSize: 36, fontWeight: "800" as const },
    summaryLabel: { fontSize: 14, fontWeight: "600" as const, marginTop: 4 },
    summaryHint: { fontSize: 12, marginTop: 4 },
    item: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, padding: 12, borderWidth: 1 },
    itemIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    itemName: { flex: 1, fontSize: 14, fontWeight: "500" as const },
    itemActions: { flexDirection: "row", gap: 8 },
    actionBtn: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
    emptyText: { fontSize: 15 },
    fab: { position: "absolute", right: 20, bottom: 30, width: 54, height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    overlay: { flex: 1, backgroundColor: "#00000066" },
    dialog: { position: "absolute", left: 20, right: 20, top: "40%" },
    dialogCard: { borderRadius: 20, padding: 24 },
    dialogTitle: { fontSize: 18, fontWeight: "700" as const, marginBottom: 6 },
    dialogSub: { fontSize: 13, marginBottom: 16 },
    input: { borderRadius: 12, paddingHorizontal: 14, height: 48, fontSize: 15, borderWidth: 1, marginTop: 12 },
    dialogBtns: { flexDirection: "row", gap: 10, marginTop: 16 },
    dialogBtn: { flex: 1, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1 },
    dialogBtnText: { fontSize: 15, fontWeight: "600" as const },
  });
}
