import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ListSkeleton, LoadFailed, ScreenHeader, WardFilter } from "@/components/records-ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { searchHoldings, type SearchHoldingsOutput } from "@/lib/api.gen";
import { bn, taka } from "@/lib/format";
import { useStaffPermissions } from "@/lib/staff-access";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Holding = SearchHoldingsOutput["holdings"][number];

export default function HoldingsScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const permissions = useStaffPermissions();
  const [query, setQuery] = useState("");
  const [ward, setWard] = useState<number | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async (q: string, selectedWard: number | null, offset: number, quiet = false) => {
    const id = ++requestId.current;
    if (offset > 0) setLoadingMore(true);
    else if (!quiet) setLoading(true);
    setFailed(false);
    try {
      const result = await searchHoldings({
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(selectedWard === null ? {} : { ward: selectedWard }),
        ...(offset ? { offset } : {}),
      });
      if (id !== requestId.current) return;
      setHoldings((current) => (offset === 0 ? result.holdings : [...current, ...result.holdings]));
      setNextOffset(result.nextOffset);
    } catch {
      if (id === requestId.current) setFailed(true);
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(query, ward, 0), query ? 350 : 0);
    return () => clearTimeout(timer);
  }, [query, ward, load]);

  // Coming back from a new holding or a payment shows the fresh list.
  const latest = useRef({ query, ward });
  latest.current = { query, ward };
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void load(latest.current.query, latest.current.ward, 0, true);
    }, [load]),
  );

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <FlatList
        data={loading ? [] : holdings}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: 32,
          paddingHorizontal: 20,
        }}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (nextOffset !== null && !loading && !loadingMore && !failed) void load(query, ward, nextOffset);
        }}
        ListHeaderComponent={
          <View className="gap-item pb-stack">
            <ScreenHeader title="হোল্ডিং ট্যাক্স" subtitle="হোল্ডিং নম্বর, করদাতার নাম, NID বা মোবাইল দিয়ে খুঁজুন" />
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="হোল্ডিং নম্বর বা নাম"
              accessibilityLabel="হোল্ডিং খুঁজুন"
              returnKeyType="search"
              autoCorrect={false}
            />
            <WardFilter value={ward} onChange={setWard} />
            {failed ? <LoadFailed message="হোল্ডিং তালিকা আনা যায়নি।" onRetry={() => void load(query, ward, 0)} /> : null}
            {loading ? <ListSkeleton /> : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <Pressable
            accessibilityRole="button"
            className={`min-h-[64px] flex-row items-center gap-item py-item active:opacity-70 ${index > 0 ? "border-t-hairline border-border" : ""}`}
            onPress={() => router.push({ pathname: "/holding/[id]", params: { id: item.id } })}
          >
            <View className="flex-1">
              <Text className="font-semibold">{item.taxpayerName}</Text>
              <Text className="mt-inline text-sm text-muted-foreground">
                হোল্ডিং নং {bn(item.holdingNo)}, ওয়ার্ড {bn(item.ward)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-sm text-muted-foreground">বকেয়া</Text>
              <Text className={item.totalDue > 0 ? "font-semibold text-destructive" : "font-semibold"}>
                {taka(item.totalDue)}
              </Text>
            </View>
            <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={colors.mutedForeground} />
          </Pressable>
        )}
        ListEmptyComponent={
          !loading && !failed ? (
            <Text className="py-group text-muted-foreground">
              {query || ward !== null
                ? "এই খোঁজে কোনো হোল্ডিং পাওয়া যায়নি।"
                : "এখনো কোনো হোল্ডিং যোগ হয়নি। ভোটার তথ্য থেকে বা নিচের বোতামে প্রথম হোল্ডিং যোগ করুন।"}
            </Text>
          ) : undefined
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} /> : undefined}
      />
      {permissions.canEnterRecords ? (
        <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
          <Pressable
            accessibilityRole="button"
            className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
            onPress={() => router.push("/holding/new")}
          >
            <Text className="font-semibold text-primary-foreground">নতুন হোল্ডিং যোগ করুন</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ height: insets.bottom }} />
      )}
    </KeyboardAvoidingView>
  );
}
