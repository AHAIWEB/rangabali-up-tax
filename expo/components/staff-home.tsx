import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/records-ui";
import { Text } from "@/components/ui/Text";
import { getDashboardSummary, type GetDashboardSummaryOutput } from "@/lib/api.gen";
import { bn, taka } from "@/lib/format";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

function ModuleRow({ title, detail, onPress, first }: { title: string; detail: string; onPress: () => void; first?: boolean }) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      className={`min-h-[64px] flex-row items-center gap-item py-item active:opacity-70 ${first ? "" : "border-t-hairline border-border"}`}
      onPress={onPress}
    >
      <View className="flex-1">
        <Text className="font-semibold">{title}</Text>
        <Text className="mt-inline text-sm text-muted-foreground">{detail}</Text>
      </View>
      <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={colors.mutedForeground} />
    </Pressable>
  );
}

/** Today's collection, the total due, and the way into voter and holding records. */
export function StaffHome() {
  const [summary, setSummary] = useState<GetDashboardSummaryOutput | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    getDashboardSummary()
      .then(setSummary)
      .catch(() => setFailed(true));
  }, []);

  useFocusEffect(load);

  return (
    <View>
      <Text className="text-sm text-muted-foreground">আজকের আদায়</Text>
      {summary ? (
        <Text className="text-4xl font-bold text-foreground">{taka(summary.collectedToday)}</Text>
      ) : (
        <View className="my-inline h-10 w-40 rounded-control bg-muted" />
      )}
      <Text className="mt-stack text-muted-foreground">
        {summary ? `মোট বকেয়া ${taka(summary.totalDue)}` : "হিসাব আনা হচ্ছে…"}
      </Text>
      {failed ? (
        <View className="mt-item">
          <LoadFailed message="হিসাবের সারাংশ আনা যায়নি।" onRetry={load} />
        </View>
      ) : null}

      <View className="mt-group">
        <ModuleRow
          first
          title="ভোটার তথ্য"
          detail={summary ? `${bn(summary.voterCount.toLocaleString("en-US"))} জন ভোটার` : "ওয়ার্ডভিত্তিক ভোটার খুঁজুন"}
          onPress={() => router.push("/voters")}
        />
        <ModuleRow
          title="হোল্ডিং ট্যাক্স"
          detail={summary ? `${bn(summary.holdingCount.toLocaleString("en-US"))} টি হোল্ডিং` : "কর নির্ধারণ ও আদায়"}
          onPress={() => router.push("/holdings")}
        />
      </View>
    </View>
  );
}
