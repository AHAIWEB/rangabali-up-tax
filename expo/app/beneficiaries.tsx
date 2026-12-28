import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip, ListSkeleton, LoadFailed, ScreenHeader, WardFilter } from "@/components/records-ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { listBeneficiaries, type ListBeneficiariesOutput } from "@/lib/api.gen";
import { bn } from "@/lib/format";
import { PROGRAMS, type Program } from "@/lib/programs";
import { useStaffPermissions } from "@/lib/staff-access";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Beneficiary = ListBeneficiariesOutput["beneficiaries"][number];

export default function BeneficiariesScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const permissions = useStaffPermissions();
  const [program, setProgram] = useState<Program>("old_age");
  const [query, setQuery] = useState("");
  const [ward, setWard] = useState<number | null>(null);
  const [items, setItems] = useState<Beneficiary[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async (selected: Program, q: string, selectedWard: number | null, offset: number, quiet = false) => {
    const id = ++requestId.current;
    if (offset > 0) setLoadingMore(true);
    else if (!quiet) setLoading(true);
    setFailed(false);
    try {
      const result = await listBeneficiaries({
        program: selected,
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(selectedWard === null ? {} : { ward: selectedWard }),
        ...(offset ? { offset } : {}),
      });
      if (id !== requestId.current) return;
      setItems((current) => (offset === 0 ? result.beneficiaries : [...current, ...result.beneficiaries]));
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
    const timer = setTimeout(() => void load(program, query, ward, 0), query ? 350 : 0);
    return () => clearTimeout(timer);
  }, [program, query, ward, load]);

  const latest = useRef({ program, query, ward });
  latest.current = { program, query, ward };
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void load(latest.current.program, latest.current.query, latest.current.ward, 0, true);
    }, [load]),
  );

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <FlatList
        data={loading ? [] : items}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32, paddingHorizontal: 20 }}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (nextOffset !== null && !loading && !loadingMore && !failed) void load(program, query, ward, nextOffset);
        }}
        ListHeaderComponent={
          <View className="gap-item pb-stack">
            <ScreenHeader title="সুবিধাভোগী তালিকা" subtitle="ভাতা, ফ্যামিলি কার্ড ও টিসিবি" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View className="flex-row gap-stack">
                {PROGRAMS.map((option) => (
                  <Chip
                    key={option.value}
                    label={option.label}
                    selected={program === option.value}
                    onPress={() => setProgram(option.value)}
                  />
                ))}
              </View>
            </ScrollView>
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder="নাম, NID, মোবাইল বা কার্ড নম্বর"
              accessibilityLabel="সুবিধাভোগী খুঁজুন"
              returnKeyType="search"
              autoCorrect={false}
            />
            <WardFilter value={ward} onChange={setWard} />
            {failed ? (
              <LoadFailed message="তালিকা আনা যায়নি।" onRetry={() => void load(program, query, ward, 0)} />
            ) : null}
            {loading ? <ListSkeleton /> : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <Pressable
            accessibilityRole="button"
            className={`min-h-[64px] flex-row items-center gap-item py-item active:opacity-70 ${index > 0 ? "border-t-hairline border-border" : ""}`}
            onPress={() => router.push({ pathname: "/beneficiary/[id]", params: { id: item.id } })}
          >
            <View className="flex-1">
              <Text className="font-semibold">{item.name}</Text>
              <Text className="mt-inline text-sm text-muted-foreground">
                {item.guardianName ? `পিতা/স্বামী: ${item.guardianName}` : `ওয়ার্ড ${bn(item.ward)}`}
              </Text>
              {item.nidNo ? <Text className="text-sm text-muted-foreground">NID {bn(item.nidNo)}</Text> : null}
            </View>
            <Text className="text-sm text-muted-foreground">{bn(item.ward)} নং</Text>
            <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={colors.mutedForeground} />
          </Pressable>
        )}
        ListEmptyComponent={
          !loading && !failed ? (
            <Text className="py-group text-muted-foreground">
              {query || ward !== null
                ? "এই খোঁজে কাউকে পাওয়া যায়নি।"
                : "এই তালিকায় এখনো কেউ নেই। নিচে থেকে একজন যোগ করুন বা শিট আপলোড করুন।"}
            </Text>
          ) : undefined
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} /> : undefined}
      />
      {permissions.canEnterRecords ? (
        <View className="flex-row gap-item bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
          <Pressable
            accessibilityRole="button"
            className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-secondary active:opacity-80"
            onPress={() => router.push({ pathname: "/import", params: { program } })}
          >
            <Text className="font-semibold text-secondary-foreground">শিট আপলোড</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-primary active:opacity-80"
            onPress={() => router.push({ pathname: "/beneficiary/[id]", params: { id: "new", program } })}
          >
            <Text className="font-semibold text-primary-foreground">নতুন যোগ করুন</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ height: insets.bottom }} />
      )}
    </KeyboardAvoidingView>
  );
}
