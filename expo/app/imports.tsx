import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ListSkeleton, LoadFailed, ScreenHeader } from "@/components/records-ui";
import { Text } from "@/components/ui/Text";
import { listImports, reviewImport, type ListImportsOutput } from "@/lib/api.gen";
import { bn, dateBn } from "@/lib/format";
import { programLabel } from "@/lib/programs";
import { useStaffPermissions } from "@/lib/staff-access";

type Upload = ListImportsOutput["imports"][number];
const statusLabels: Record<string, string> = {
  pending: "অনুমোদনের অপেক্ষায়",
  approved: "অনুমোদিত",
  rejected: "প্রত্যাখ্যাত",
};

export default function ImportsScreen() {
  const insets = useSafeAreaInsets();
  const permissions = useStaffPermissions();
  const [uploads, setUploads] = useState<Upload[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setUploads((await listImports()).imports);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function review(upload: Upload, decision: "approved" | "rejected") {
    if (actingId) return;
    setActingId(upload.id);
    setMessage("");
    try {
      const result = await reviewImport({ id: upload.id, decision });
      setMessage(
        decision === "approved" ? `${bn(result.insertedRows)} জন তালিকায় যোগ হয়েছে।` : "আপলোডটি প্রত্যাখ্যান করা হয়েছে।",
      );
      await load();
    } catch {
      setMessage("সিদ্ধান্ত সংরক্ষণ হয়নি। আবার চেষ্টা করুন।");
    } finally {
      setActingId(null);
    }
  }

  return (
    <FlatList
      className="flex-1 bg-background"
      data={uploads ?? []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32, paddingHorizontal: 20 }}
      ListHeaderComponent={
        <View>
          <ScreenHeader title="আপলোড অনুমোদন" subtitle="জমা হওয়া শিট দেখে অনুমোদন দিন" />
          {failed ? <LoadFailed message="আপলোডের তালিকা আনা যায়নি।" onRetry={() => void load()} /> : null}
          {!uploads && !failed ? <ListSkeleton /> : null}
          {message ? <Text className="mb-item font-medium text-primary">{message}</Text> : null}
        </View>
      }
      renderItem={({ item, index }) => (
        <View className={`gap-inline py-inset ${index > 0 ? "border-t-hairline border-border" : ""}`}>
          <Text className="font-semibold">{item.fileName}</Text>
          <Text className="text-sm text-muted-foreground">
            {programLabel(item.program)}, {dateBn(item.createdAt)}
          </Text>
          <Text className="text-sm">
            যোগ হবে {bn(item.validRows)}, ডুপ্লিকেট {bn(item.duplicateRows)}, বাদ {bn(item.invalidRows)}
          </Text>
          <Text className="text-sm font-semibold text-primary">
            {statusLabels[item.status] ?? "অন্যান্য"}
            {item.insertedRows !== null ? `: ${bn(item.insertedRows)} জন যোগ হয়েছে` : ""}
          </Text>
          {item.status === "pending" && permissions.canAdmin ? (
            <View className="mt-stack flex-row gap-item">
              <Pressable
                accessibilityRole="button"
                disabled={actingId !== null}
                className="min-h-[48px] flex-1 items-center justify-center rounded-control bg-primary active:opacity-80"
                onPress={() => void review(item, "approved")}
              >
                <Text className="font-semibold text-primary-foreground">
                  {actingId === item.id ? "হচ্ছে…" : "অনুমোদন"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={actingId !== null}
                className="min-h-[48px] flex-1 items-center justify-center rounded-control bg-secondary active:opacity-80"
                onPress={() => void review(item, "rejected")}
              >
                <Text className="font-semibold text-secondary-foreground">প্রত্যাখ্যান</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      )}
      ListEmptyComponent={
        uploads && !failed ? (
          <Text className="py-group text-muted-foreground">
            এখনো কোনো শিট জমা হয়নি। সুবিধাভোগী তালিকা থেকে শিট আপলোড করলে এখানে দেখা যাবে।
          </Text>
        ) : undefined
      }
    />
  );
}
