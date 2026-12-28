import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, ScrollView, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { bn, WARDS } from "@/lib/format";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** Back link, app name and screen title shared by the record screens. */
export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const colors = useThemeColors();
  return (
    <View className="mb-inset">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="ফিরে যান"
        className="mb-stack min-h-[44px] flex-row items-center gap-inline self-start pr-inset active:opacity-70"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      >
        <SymbolView {...symbolProps("chevron.left")} size={20} tintColor={colors.primary} />
        <Text className="font-semibold text-primary">ফিরে যান</Text>
      </Pressable>
      <Text variant="title">{title}</Text>
      {subtitle ? <Text className="mt-inline text-muted-foreground">{subtitle}</Text> : null}
    </View>
  );
}

/** One selectable chip; the selected one is filled with the primary color. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn(
        "min-h-[44px] min-w-[44px] items-center justify-center rounded-control px-inset active:opacity-80",
        selected ? "bg-primary" : "bg-secondary",
      )}
      onPress={onPress}
    >
      <Text className={cn("font-semibold", selected ? "text-primary-foreground" : "text-secondary-foreground")}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Ward filter: "সব" plus wards 1-9 in one scrolling row. */
export function WardFilter({ value, onChange }: { value: number | null; onChange: (ward: number | null) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View className="flex-row gap-stack">
        <Chip label="সব ওয়ার্ড" selected={value === null} onPress={() => onChange(null)} />
        {WARDS.map((ward) => (
          <Chip key={ward} label={`${bn(ward)} নং`} selected={value === ward} onPress={() => onChange(ward)} />
        ))}
      </View>
    </ScrollView>
  );
}

/** A wrapping set of chips for a single choice. */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-stack">
      {options.map((option) => (
        <Chip
          key={String(option.value)}
          label={option.label}
          selected={value === option.value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

/** Label above its value, for record details. */
export function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View className="py-stack">
      <Text className="text-sm text-muted-foreground">{label}</Text>
      <Text className="mt-inline">{value || "—"}</Text>
    </View>
  );
}

/** Message with a retry button for a request that failed. */
export function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View className="gap-item rounded-card bg-secondary p-inset">
      <Text className="text-secondary-foreground">{message}</Text>
      <Pressable accessibilityRole="button" className="min-h-[44px] justify-center active:opacity-70" onPress={onRetry}>
        <Text className="font-semibold text-primary">আবার চেষ্টা করুন</Text>
      </Pressable>
    </View>
  );
}

/** Placeholder rows in the shape of a list while it loads. */
export function ListSkeleton() {
  return (
    <View className="gap-inset py-inset" accessibilityLabel="তথ্য আনা হচ্ছে">
      {[0, 1, 2, 3].map((row) => (
        <View key={row} className="gap-stack">
          <View className="h-5 w-48 rounded-control bg-muted" />
          <View className="h-4 w-64 rounded-control bg-muted" />
        </View>
      ))}
    </View>
  );
}
