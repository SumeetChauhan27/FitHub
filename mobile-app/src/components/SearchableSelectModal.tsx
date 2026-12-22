import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, TOUCH } from "../theme/tokens";

export interface SelectOptionItem {
  id: string;
  label: string;
  subtitle?: string;
  groupLabel?: string;
  badge?: string;
  searchText?: string;
}

interface Props {
  visible: boolean;
  title: string;
  searchPlaceholder?: string;
  items: SelectOptionItem[];
  selectedId?: string | null;
  loading?: boolean;
  errorText?: string;
  emptyMessage?: string;
  helperBanner?: string;
  onRetry?: () => void;
  onSelect: (item: SelectOptionItem) => void;
  onClose: () => void;
}

export const SearchableSelectModal: React.FC<Props> = ({
  visible,
  title,
  searchPlaceholder = "Search...",
  items,
  selectedId,
  loading = false,
  errorText = "",
  emptyMessage = "No matching options found.",
  helperBanner = "",
  onRetry,
  onSelect,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      if (item.label.toLowerCase().includes(q)) return true;
      if (item.id.toLowerCase().includes(q)) return true;
      if (item.subtitle && item.subtitle.toLowerCase().includes(q)) return true;
      if (item.groupLabel && item.groupLabel.toLowerCase().includes(q)) return true;
      if (item.searchText && item.searchText.toLowerCase().includes(q)) return true;
      return false;
    });
  }, [items, query]);

  function handleClose() {
    setQuery("");
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) + 8 }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <TouchableOpacity
              onPress={handleClose}
              hitSlop={TOUCH.a11yHitSlop}
              accessibilityRole="button"
              accessibilityLabel={`Close ${title}`}
              style={styles.closeBtn}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {!!helperBanner && (
            <View style={styles.helperBox}>
              <Text style={styles.helperText}>{helperBanner}</Text>
            </View>
          )}

          <View style={styles.searchWrap}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor={COLORS.muted}
              autoCorrect={false}
              autoCapitalize="none"
              accessibilityLabel={searchPlaceholder}
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => setQuery("")}
                hitSlop={TOUCH.a11yHitSlop}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={styles.clearSearchBtn}
              >
                <Text style={{ color: COLORS.muted, fontWeight: "700", fontSize: 13 }}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>

          {loading ? (
            <View style={styles.centerState}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.stateText}>Loading options...</Text>
            </View>
          ) : errorText ? (
            <View style={styles.centerState}>
              <Text style={[styles.stateText, { color: COLORS.rose }]}>{errorText}</Text>
              {onRetry && (
                <TouchableOpacity style={styles.retryBtn} onPress={onRetry}>
                  <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 12 }}>Retry</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={18}
              maxToRenderPerBatch={24}
              windowSize={7}
              style={{ maxHeight: 360 }}
              ListEmptyComponent={
                <View style={styles.centerState}>
                  <Text style={styles.stateText}>{emptyMessage}</Text>
                </View>
              }
              renderItem={({ item }) => {
                const isSelected = (selectedId || "").toLowerCase() === item.id.toLowerCase();
                return (
                  <TouchableOpacity
                    onPress={() => {
                      setQuery("");
                      onSelect(item);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${item.label}${item.badge ? `, ${item.badge}` : ""}${isSelected ? ", selected" : ""}`}
                    style={[styles.row, isSelected && styles.rowSelected]}
                  >
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <Text style={styles.rowLabel}>{item.label}</Text>
                        {!!item.groupLabel && (
                          <Text style={styles.groupTag}>{item.groupLabel}</Text>
                        )}
                      </View>
                      {!!item.subtitle && <Text style={styles.rowSub}>{item.subtitle}</Text>}
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      {!!item.badge && <Text style={styles.badgeText}>{item.badge}</Text>}
                      <Text style={{ color: isSelected ? COLORS.primary : COLORS.muted, fontWeight: "900", fontSize: 14 }}>
                        {isSelected ? "✓" : ""}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: "86%",
    borderTopWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.glassBorder,
    alignSelf: "center",
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    flex: 1,
  },
  closeBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: {
    color: COLORS.muted,
    fontSize: 18,
    fontWeight: "700",
  },
  helperBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(10, 132, 255, 0.25)",
  },
  helperText: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 16,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    color: COLORS.text,
    fontSize: 14,
  },
  clearSearchBtn: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.glassSurface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    minHeight: 52,
  },
  rowSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  rowLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  rowSub: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  groupTag: {
    color: COLORS.emerald,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  badgeText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "800",
  },
  centerState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
    gap: 10,
  },
  stateText: {
    color: COLORS.muted,
    fontSize: 13,
    textAlign: "center",
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
