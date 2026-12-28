import { useCallback, useEffect, useState } from "react";
import { Link } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  listPendingStaffApprovals,
  reviewStaffApplication,
  type ListPendingStaffApprovalsOutput,
} from "@/lib/api.gen";
import { Text } from "@/components/ui/Text";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Application = ListPendingStaffApprovalsOutput["applications"][number];

export default function StaffApprovalsScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const auth = useSession();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const result = await listPendingStaffApprovals();
      setApplications(result.applications);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auth.session) void loadApplications();
    else {
      setApplications([]);
      setLoading(false);
    }
  }, [auth.session, loadApplications]);

  async function review(application: Application, decision: "approved" | "rejected") {
    if (actingId) return;
    setActingId(application.id);
    setActionError(false);
    try {
      await reviewStaffApplication({ staffId: application.id, decision });
      setApplications((current) => current.filter(({ id }) => id !== application.id));
      setRejectingId(null);
    } catch {
      setActionError(true);
    } finally {
      setActingId(null);
    }
  }

  const contentStyle = {
    paddingTop: insets.top + 16,
    paddingBottom: insets.bottom + 32,
    paddingHorizontal: 20,
  };

  return (
    <FlatList
      className="flex-1 bg-background"
      contentContainerStyle={contentStyle}
      data={auth.session ? applications : []}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <View className="border-b border-border py-5">
          <Text variant="subtitle">{item.fullName || "নাম দেওয়া হয়নি"}</Text>
          <Text className="mt-1 text-muted-foreground">{item.email || "ইমেইল পাওয়া যায়নি"}</Text>
          {item.phone ? <Text className="mt-1 text-muted-foreground">{item.phone}</Text> : null}
          <Text className="mt-2 text-sm text-muted-foreground">
            আবেদন: {new Date(item.submittedAt).toLocaleDateString("bn-BD")}
          </Text>

          {rejectingId === item.id ? (
            <View className="mt-4 gap-3 rounded-card bg-secondary p-4">
              <Text className="font-semibold">এই আবেদন প্রত্যাখ্যান করবেন?</Text>
              <Text className="text-sm text-secondary-foreground">প্রত্যাখ্যান করা আবেদনটি এই তালিকা থেকে সরে যাবে।</Text>
              <Pressable
                accessibilityRole="button"
                disabled={actingId !== null}
                className="min-h-[48px] items-center justify-center rounded-control bg-destructive active:opacity-80"
                onPress={() => void review(item, "rejected")}
              >
                <Text className="font-semibold text-destructive-foreground">
                  {actingId === item.id ? "পাঠানো হচ্ছে…" : "হ্যাঁ, প্রত্যাখ্যান করুন"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={actingId !== null}
                className="min-h-[44px] items-center justify-center rounded-control active:bg-background"
                onPress={() => setRejectingId(null)}
              >
                <Text className="font-semibold text-secondary-foreground">বাতিল</Text>
              </Pressable>
            </View>
          ) : (
            <View className="mt-4 flex-row gap-3">
              <Pressable
                accessibilityRole="button"
                disabled={actingId !== null}
                className="min-h-[48px] flex-1 items-center justify-center rounded-control bg-primary active:opacity-80"
                onPress={() => void review(item, "approved")}
              >
                <Text className="font-semibold text-primary-foreground">
                  {actingId === item.id ? "পাঠানো হচ্ছে…" : "অনুমোদন"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={actingId !== null}
                className="min-h-[48px] flex-1 items-center justify-center rounded-control bg-secondary active:opacity-80"
                onPress={() => setRejectingId(item.id)}
              >
                <Text className="font-semibold text-secondary-foreground">প্রত্যাখ্যান</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
      ListHeaderComponent={
        <View>
          <Link href="/" asChild>
            <Pressable accessibilityRole="link" className="mb-6 min-h-[44px] justify-center">
              <Text className="font-semibold text-primary">ফিরে যান</Text>
            </Pressable>
          </Link>
          <Text className="mb-2 text-sm font-semibold text-primary">RangabaliUP Tax</Text>
          <Text variant="title">কর্মী আবেদন</Text>
          <Text className="mt-2 mb-6 text-muted-foreground">কর্মীর পরিচয় দেখে আবেদন অনুমোদন বা প্রত্যাখ্যান করুন।</Text>
          {auth.loading ? <View className="mb-4 h-20 rounded-card bg-muted" /> : null}
          {!auth.loading && !auth.session ? (
            <View className="gap-3 rounded-card bg-secondary p-4">
              <Text className="font-semibold">প্রবেশ প্রয়োজন</Text>
              <Text className="text-secondary-foreground">আবেদন দেখতে অনুমোদিত প্রশাসক হিসেবে সাইন ইন করুন।</Text>
              <Link href="/" asChild>
                <Pressable accessibilityRole="link" className="min-h-[44px] justify-center">
                  <Text className="font-semibold text-primary">সাইন ইন</Text>
                </Pressable>
              </Link>
            </View>
          ) : null}
          {actionError ? (
            <View className="mb-4 flex-row items-center gap-2">
              <SymbolView {...symbolProps("exclamationmark.triangle.fill")} size={20} tintColor={colors.destructive} />
              <Text className="flex-1 text-destructive">আবেদনের সিদ্ধান্ত সংরক্ষণ হয়নি। আবার চেষ্টা করুন।</Text>
            </View>
          ) : null}
          {loadError ? (
            <View className="mb-4 gap-3 rounded-card bg-secondary p-4">
              <Text className="text-secondary-foreground">আবেদন তালিকা পাওয়া যায়নি।</Text>
              <Pressable
                accessibilityRole="button"
                className="min-h-[44px] justify-center"
                onPress={() => void loadApplications()}
              >
                <Text className="font-semibold text-primary">আবার চেষ্টা করুন</Text>
              </Pressable>
            </View>
          ) : null}
          {loading && auth.session ? (
            <View className="gap-3">
              <View className="h-5 w-48 rounded-control bg-muted" />
              <View className="h-5 w-64 rounded-control bg-muted" />
              <View className="h-12 rounded-control bg-muted" />
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        !loading && !loadError && auth.session ? (
          <Text className="py-8 text-muted-foreground">এখন কোনো অপেক্ষমাণ আবেদন নেই।</Text>
        ) : undefined
      }
    />
  );
}