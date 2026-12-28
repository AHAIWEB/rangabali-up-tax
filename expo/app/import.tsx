import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip, ChoiceChips, ScreenHeader } from "@/components/records-ui";
import { Text } from "@/components/ui/Text";
import { ApiError, previewImport, submitImport, type PreviewImportOutput, type SubmitImportOutput } from "@/lib/api.gen";
import { bn, WARDS } from "@/lib/format";
import { pickSheet } from "@/lib/pick";
import { isProgram, programLabel } from "@/lib/programs";
import { useThemeColors } from "@/lib/theme";

type Mapping = PreviewImportOutput["suggestedMapping"];
type Field = keyof Mapping;

const FIELDS: readonly { key: Field; label: string }[] = [
  { key: "name", label: "নাম *" },
  { key: "guardianName", label: "পিতা/স্বামীর নাম" },
  { key: "nidNo", label: "NID নম্বর" },
  { key: "mobile", label: "মোবাইল" },
  { key: "ward", label: "ওয়ার্ড" },
  { key: "village", label: "গ্রাম" },
  { key: "cardNo", label: "কার্ড/বই নম্বর" },
  { key: "notes", label: "মন্তব্য" },
];
const wardOptions = WARDS.map((ward) => ({ value: ward, label: `${bn(ward)} নং` }));

export default function ImportScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ program?: string }>();
  const program = isProgram(params.program) ? params.program : "old_age";
  const [defaultWard, setDefaultWard] = useState<number | null>(null);
  const [preview, setPreview] = useState<PreviewImportOutput | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [summary, setSummary] = useState<SubmitImportOutput | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function chooseFile() {
    if (busy) return;
    setMessage("");
    try {
      const file = await pickSheet();
      if (!file) return;
      setBusy(true);
      const result = await previewImport({
        program,
        fileName: file.name,
        fileBase64: file.base64,
        ...(defaultWard === null ? {} : { defaultWard }),
      });
      setPreview(result);
      setMapping(result.suggestedMapping);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setMessage(
        status === 415
          ? "শুধু Excel (xlsx), CSV বা JSON ফাইল আপলোড করা যায়।"
          : status === 413
            ? "ফাইলে ৫,০০০-এর বেশি সারি আছে। ভাগ করে আপলোড করুন।"
            : status === 403
              ? "শিট আপলোডের অনুমতি আপনার নেই।"
              : "ফাইলটি পড়া যায়নি। ফাইল ঠিক আছে কি না দেখে আবার চেষ্টা করুন।",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!preview || busy) return;
    if (mapping.name === undefined) return setMessage("কোন কলামে নাম আছে তা বেছে দিন।");
    setBusy(true);
    setMessage("");
    try {
      setSummary(await submitImport({ id: preview.batchId, mapping: { ...mapping, name: mapping.name } }));
    } catch {
      setMessage("আপলোড জমা হয়নি। আবার চেষ্টা করুন।");
    } finally {
      setBusy(false);
    }
  }

  function setField(field: Field, index: number | null) {
    setMapping((current) => {
      const next = { ...current };
      if (index === null) delete next[field];
      else next[field] = index;
      return next;
    });
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32, paddingHorizontal: 20 }}>
        <ScreenHeader title="শিট আপলোড" subtitle={programLabel(program)} />

        {summary ? (
          <View className="gap-item">
            <Text variant="subtitle">অনুমোদনের জন্য জমা হয়েছে</Text>
            <Text>মোট সারি: {bn(summary.totalRows)}</Text>
            <Text>যোগ হবে: {bn(summary.validRows)}</Text>
            <Text>ডুপ্লিকেট (বাদ যাবে): {bn(summary.duplicateRows)}</Text>
            <Text>নাম বা ওয়ার্ড নেই (বাদ যাবে): {bn(summary.invalidRows)}</Text>
            <Text className="text-muted-foreground">অ্যাডমিন অনুমোদন দিলে নামগুলো তালিকায় যোগ হবে।</Text>
          </View>
        ) : preview ? (
          <View className="gap-inset">
            <Text className="text-muted-foreground">
              {bn(preview.totalRows)} টি সারি পাওয়া গেছে। প্রতিটি তথ্যের জন্য শিটের সঠিক কলাম বেছে দিন।
            </Text>
            {FIELDS.map(({ key, label }) => (
              <View key={key} className="gap-stack">
                <Text className="font-medium">{label}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-stack">
                    <Chip label="নেই" selected={mapping[key] === undefined} onPress={() => setField(key, null)} />
                    {preview.headers.map((header, index) => (
                      <Chip
                        key={`${key}-${index}`}
                        label={header}
                        selected={mapping[key] === index}
                        onPress={() => setField(key, index)}
                      />
                    ))}
                  </View>
                </ScrollView>
                {mapping[key] !== undefined ? (
                  <Text className="text-sm text-muted-foreground">
                    যেমন: {preview.sampleRows.map((row) => row[mapping[key] ?? 0] || "—").join(", ")}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : (
          <View className="gap-inset">
            <Text className="text-muted-foreground">
              Excel (xlsx), CSV বা JSON ফাইল বেছে নিন। শিটে ওয়ার্ডের কলাম না থাকলে নিচে ওয়ার্ড বেছে দিন।
            </Text>
            <View className="gap-stack">
              <Text className="font-medium">শিটের ওয়ার্ড (ঐচ্ছিক)</Text>
              <ChoiceChips options={wardOptions} value={defaultWard} onChange={setDefaultWard} />
            </View>
          </View>
        )}
      </ScrollView>
      <View className="gap-stack bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
        {message ? <Text className="text-destructive">{message}</Text> : null}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
          onPress={() => (summary ? router.back() : preview ? void submit() : void chooseFile())}
        >
          {busy ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text className="font-semibold text-primary-foreground">
              {summary ? "তালিকায় ফিরুন" : preview ? "যাচাই করে জমা দিন" : "ফাইল বেছে নিন"}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
