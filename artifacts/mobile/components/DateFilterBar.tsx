import { useTheme } from "@/contexts/ThemeContext";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

export type DatePreset = "all" | "today" | "week" | "month" | "last_month" | "year";

const PRESETS: { label: string; value: DatePreset }[] = [
  { label: "All Time", value: "all" },
  { label: "Today", value: "today" },
  { label: "This Week", value: "week" },
  { label: "This Month", value: "month" },
  { label: "Last Month", value: "last_month" },
  { label: "This Year", value: "year" },
];

export function getDateRange(preset: DatePreset): { from: Date | null; to: Date | null } {
  const now = new Date();
  switch (preset) {
    case "today": {
      const from = new Date(); from.setHours(0, 0, 0, 0);
      return { from, to: now };
    }
    case "week": {
      const from = new Date(); from.setDate(from.getDate() - 7);
      return { from, to: now };
    }
    case "month": {
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
    }
    case "last_month": {
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const to = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      return { from, to };
    }
    case "year": {
      return { from: new Date(now.getFullYear(), 0, 1), to: now };
    }
    default:
      return { from: null, to: null };
  }
}

export function inDateRange(dateStr: string, range: { from: Date | null; to: Date | null }): boolean {
  if (!range.from && !range.to) return true;
  const d = new Date(dateStr);
  if (range.from && d < range.from) return false;
  if (range.to && d > range.to) return false;
  return true;
}

export function formatRangeLabel(preset: DatePreset): string {
  const now = new Date();
  switch (preset) {
    case "today": return now.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    case "week": return "Last 7 days";
    case "month": return now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    case "last_month": {
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return lm.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    }
    case "year": return `Jan – Dec ${now.getFullYear()}`;
    default: return "All Time";
  }
}

interface Props {
  selected: DatePreset;
  onChange: (p: DatePreset) => void;
  resultCount?: number;
  style?: object;
}

export default function DateFilterBar({ selected, onChange, resultCount, style }: Props) {
  const { c } = useTheme();
  return (
    <View style={style}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        style={{ marginBottom: resultCount !== undefined ? 4 : 10 }}
      >
        {PRESETS.map((p) => {
          const active = selected === p.value;
          return (
            <Pressable
              key={p.value}
              onPress={() => onChange(p.value)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                backgroundColor: active ? c.primaryLight : c.card,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: active ? c.primary : c.border,
              }}
            >
              <Text style={{
                fontSize: 12,
                fontWeight: active ? "700" : "400",
                color: active ? c.primary : c.textSecondary,
              }}>
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {resultCount !== undefined && selected !== "all" && (
        <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
          <Text style={{ fontSize: 11, color: c.textMuted }}>
            {formatRangeLabel(selected)} · {resultCount} result{resultCount !== 1 ? "s" : ""}
          </Text>
        </View>
      )}
    </View>
  );
}
