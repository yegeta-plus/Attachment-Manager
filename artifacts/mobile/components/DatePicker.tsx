import { useTheme } from "@/contexts/ThemeContext";
import { Feather } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Modal, Pressable, StyleSheet, Text, View,
} from "react-native";

const DAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

interface Props {
  value: string;
  onChange: (iso: string) => void;
  label?: string;
  maxDaysBack?: number;
  minDate?: string;
}

export default function DatePicker({ value, onChange, label, maxDaysBack, minDate }: Props) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => {
    const d = new Date(value);
    return isNaN(d.getTime()) ? new Date() : d;
  }, [value]);

  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());

  const today = new Date();
  today.setHours(23, 59, 59, 999);

  const minLimit = useMemo(() => {
    if (minDate) return new Date(minDate);
    if (maxDaysBack !== undefined) {
      const d = new Date();
      d.setDate(d.getDate() - maxDaysBack);
      d.setHours(0, 0, 0, 0);
      return d;
    }
    return null;
  }, [maxDaysBack, minDate]);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();

  const cells: (number | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isDisabled = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    if (d > today) return true;
    if (minLimit && d < minLimit) return true;
    return false;
  };

  const isSelected = (day: number) => {
    return (
      selectedDate.getFullYear() === viewYear &&
      selectedDate.getMonth() === viewMonth &&
      selectedDate.getDate() === day
    );
  };

  const isToday = (day: number) =>
    new Date().getFullYear() === viewYear &&
    new Date().getMonth() === viewMonth &&
    new Date().getDate() === day;

  const selectDay = (day: number) => {
    if (isDisabled(day)) return;
    const d = new Date(viewYear, viewMonth, day, 12, 0, 0);
    onChange(d.toISOString().slice(0, 10));
    setOpen(false);
  };

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    const now = new Date();
    if (viewYear > now.getFullYear() || (viewYear === now.getFullYear() && viewMonth >= now.getMonth())) return;
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };

  const formatted = useMemo(() => {
    return selectedDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }, [selectedDate]);

  return (
    <>
      {label && <Text style={[styles.label, { color: c.textSecondary }]}>{label}</Text>}
      <Pressable
        onPress={() => { setViewYear(selectedDate.getFullYear()); setViewMonth(selectedDate.getMonth()); setOpen(true); }}
        style={[styles.trigger, { backgroundColor: c.cardElevated, borderColor: c.border }]}
      >
        <Feather name="calendar" size={16} color={c.primary} />
        <Text style={[styles.triggerText, { color: c.text }]}>{formatted}</Text>
        <Feather name="chevron-down" size={14} color={c.textMuted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)} />
        <View style={styles.pickerWrap} pointerEvents="box-none">
          <View style={[styles.card, { backgroundColor: c.card }]}>
            <View style={styles.monthNav}>
              <Pressable onPress={prevMonth} style={[styles.navBtn, { backgroundColor: c.cardElevated }]}>
                <Feather name="chevron-left" size={18} color={c.text} />
              </Pressable>
              <Text style={[styles.monthTitle, { color: c.text }]}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>
              <Pressable onPress={nextMonth} style={[styles.navBtn, { backgroundColor: c.cardElevated }]}>
                <Feather name="chevron-right" size={18} color={c.text} />
              </Pressable>
            </View>

            <View style={styles.dayHeader}>
              {DAYS_SHORT.map((d) => (
                <Text key={d} style={[styles.dayLabel, { color: c.textMuted }]}>{d}</Text>
              ))}
            </View>

            <View style={styles.grid}>
              {cells.map((day, i) => {
                if (!day) return <View key={`empty-${i}`} style={styles.cell} />;
                const disabled = isDisabled(day);
                const selected = isSelected(day);
                const todayDay = isToday(day);
                return (
                  <Pressable
                    key={day}
                    onPress={() => selectDay(day)}
                    style={[
                      styles.cell,
                      selected && { backgroundColor: c.primary, borderRadius: 10 },
                      !selected && todayDay && { borderWidth: 1.5, borderColor: c.primary, borderRadius: 10 },
                      disabled && { opacity: 0.25 },
                    ]}
                  >
                    <Text style={[
                      styles.dayNum,
                      { color: disabled ? c.textMuted : selected ? "#fff" : todayDay ? c.primary : c.text },
                      selected && { fontWeight: "700" },
                    ]}>
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable onPress={() => setOpen(false)} style={[styles.closeBtn, { backgroundColor: c.cardElevated }]}>
              <Text style={[styles.closeBtnText, { color: c.textSecondary }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "600", marginBottom: 8 },
  trigger: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 14,
    height: 48, marginBottom: 16,
  },
  triggerText: { flex: 1, fontSize: 15 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "#00000077" },
  pickerWrap: {
    position: "absolute", left: 20, right: 20, top: "20%",
  },
  card: { borderRadius: 24, padding: 20, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 20, elevation: 10 },
  monthNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  navBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  monthTitle: { fontSize: 16, fontWeight: "700" },
  dayHeader: { flexDirection: "row", marginBottom: 6 },
  dayLabel: { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "14.28%", aspectRatio: 1, alignItems: "center", justifyContent: "center" },
  dayNum: { fontSize: 14 },
  closeBtn: { marginTop: 12, borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  closeBtnText: { fontSize: 14, fontWeight: "600" },
});
