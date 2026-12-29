import { useCallback, useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ListSkeleton, LoadFailed, ScreenHeader, WardFilter } from "@/components/records-ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { searchVoters, type SearchVotersOutput } from "@/lib/api.gen";
import { bn } from "@/lib/format";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Voter = SearchVotersOutput["voters"][number];

export default function VotersScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const [query, setQuery] = useState("");
  const [ward, setWard] = useState<number | null>(null);
  const [voters, setVoters] = useState<Voter[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async (q: string, selectedWard: number | null, offset: number) => {
    const id = ++requestId.current;
    if (offset === 0) setLoading(true);
    else setLoadingMore(true);
    setFailed(false);
    try {
      const result = await searchVoters({
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(selectedWard === null ? {} : { ward: selectedWard }),
        ...(offset ? { offset } : {}),
      });
      if (id !== requestId.current) return;
      setVoters((current) => (offset === 0 ? result.voters : [...current, ...result.voters]));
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
    // Wait for a pause in typing before searching.
    const timer = setTimeout(() => void load(query, ward, 0), query ? 350 : 0);
    return () => clearTimeout(timer);
  }, [query, ward, load]);

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <FlatList
        data={loading ? [] : voters}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom + 32,
          paddingHorizontal: 20,
        }}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (nextOffset !== null && !loading && !loadingMore && !failed) void load(query, ward, nextOffset);
        }}
        ListHeaderComponent={
          <View className="gap-item pb-stack">
            <ScreenHeader title="ভোটার তথ্য" subtitle="নাম, পিতা/মাতার নাম, গ্রাম বা ভোটার নম্বর দিয়ে খুঁজুন" />
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="নাম বা ভোটার নম্বর"
              accessibilityLabel="ভোটার খুঁজুন"
              returnKeyType="search"
              autoCorrect={false}
            />
            <WardFilter value={ward} onChange={setWard} />
            <Pressable
              accessibilityRole="button"
              className="min-h-[48px] items-center justify-center rounded-control bg-secondary active:opacity-80"
              onPress={() => router.push("/scan")}
            >
              <Text className="font-semibold text-secondary-foreground">NID স্ক্যান করে ভোটার খুঁজুন</Text>
            </Pressable>
            {failed ? <LoadFailed message="ভোটার তালিকা আনা যায়নি।" onRetry={() => void load(query, ward, 0)} /> : null}
            {loading ? <ListSkeleton /> : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <Pressable
            accessibilityRole="button"
            className={`min-h-[64px] flex-row items-center gap-item py-item active:opacity-70 ${index > 0 ? "border-t-hairline border-border" : ""}`}
            onPress={() => router.push({ pathname: "/voter/[id]", params: { id: item.id } })}
          >
            <View className="flex-1">
              <Text className="font-semibold">{item.name}</Text>
              <Text className="mt-inline text-sm text-muted-foreground">পিতা: {item.fatherName || "—"}</Text>
              <Text className="text-sm text-muted-foreground">
                ভোটার নং {bn(item.voterNo)}, ওয়ার্ড {bn(item.ward)}
              </Text>
              {item.nidNo ? <Text className="text-sm text-muted-foreground">NID {bn(item.nidNo)}</Text> : null}
              {item.holdingNo ? (
                <Text className="mt-inline text-sm font-semibold text-primary">হোল্ডিং নং {bn(item.holdingNo)}</Text>
              ) : null}
            </View>
            <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={colors.mutedForeground} />
          </Pressable>
        )}
        ListEmptyComponent={
          !loading && !failed ? (
            <Text className="py-group text-muted-foreground">এই খোঁজে কোনো ভোটার পাওয়া যায়নি। বানান বা ওয়ার্ড বদলে দেখুন।</Text>
          ) : undefined
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} /> : undefined}
      />
    </KeyboardAvoidingView>
  );
}
