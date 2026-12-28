import { useState } from "react";
import { router } from "expo-router";
import { Image } from "expo-image";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenHeader } from "@/components/records-ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { ApiError, confirmVoterIdentity, scanIdentityCard, type ScanIdentityCardOutput } from "@/lib/api.gen";
import { bn, dateBn } from "@/lib/format";
import { pickCardImage } from "@/lib/pick";
import { useThemeColors } from "@/lib/theme";

type Match = ScanIdentityCardOutput["matches"][number];

function Check({ label, ok }: { label: string; ok: boolean }) {
  return (
    <Text className={`text-sm ${ok ? "font-semibold text-primary" : "text-muted-foreground"}`}>
      {label}: {ok ? "মিলেছে" : "মেলেনি"}
    </Text>
  );
}

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [result, setResult] = useState<ScanIdentityCardOutput | null>(null);
  const [nidNo, setNidNo] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Match | null>(null);
  const [message, setMessage] = useState("");

  async function scan(source: "camera" | "library") {
    if (busy) return;
    setMessage("");
    try {
      const image = await pickCardImage(source);
      if (!image) {
        if (source === "camera") setMessage("ক্যামেরার অনুমতি দিন অথবা গ্যালারি থেকে ছবি বেছে নিন।");
        return;
      }
      setImageUri(image.uri);
      setResult(null);
      setConfirmed(null);
      setBusy(true);
      const scanned = await scanIdentityCard({ imageBase64: image.base64, mimeType: image.mimeType });
      setResult(scanned);
      setNidNo(scanned.extracted.idNumber);
      setNameEn(scanned.extracted.nameEn);
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setMessage(
        status === 403
          ? "কার্ড স্ক্যানের অনুমতি আপনার নেই।"
          : status === 429
            ? "একসঙ্গে অনেক স্ক্যান হচ্ছে। একটু পরে আবার চেষ্টা করুন।"
            : status === 402
              ? "AI স্ক্যানের ক্রেডিট শেষ হয়ে গেছে। প্রশাসককে জানান।"
              : "কার্ডটি পড়া যায়নি। পরিষ্কার আলোতে আবার ছবি তুলুন।",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirm(match: Match) {
    if (confirmingId) return;
    if (nidNo.trim().length < 8) return setMessage("সংরক্ষণের আগে NID নম্বরটি ঠিক করে লিখুন।");
    setConfirmingId(match.id);
    setMessage("");
    try {
      await confirmVoterIdentity({
        voterId: match.id,
        nidNo: nidNo.trim(),
        ...(nameEn.trim() ? { nameEn: nameEn.trim() } : {}),
      });
      setConfirmed(match);
    } catch {
      setMessage("ভোটারের সঙ্গে যুক্ত করা যায়নি। এই ওয়ার্ডে আপনার অনুমতি আছে কি না দেখুন।");
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32, paddingHorizontal: 20 }}
      >
        <ScreenHeader title="NID স্ক্যান" subtitle="NID, ভোটার স্লিপ বা জন্মনিবন্ধনের ছবি থেকে ভোটার মেলান" />
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            contentFit="contain"
            accessibilityLabel="স্ক্যান করা কার্ডের ছবি"
            style={{ width: "100%", height: 180, borderRadius: 12, marginBottom: 16 }}
          />
        ) : (
          <Text className="mb-inset text-muted-foreground">
            কার্ডের সামনের দিকের পরিষ্কার ছবি দিন। মিল পাওয়া ভোটার দেখে আপনি নিশ্চিত করলে তবেই তথ্য যুক্ত হবে।
          </Text>
        )}

        {busy ? (
          <View className="gap-item py-inset">
            <ActivityIndicator color={colors.primary} />
            <Text className="text-center text-muted-foreground">কার্ড পড়া হচ্ছে, কয়েক সেকেন্ড লাগতে পারে…</Text>
          </View>
        ) : null}

        {confirmed ? (
          <View className="gap-item rounded-card bg-secondary p-inset">
            <Text className="font-semibold">{confirmed.name}-এর সঙ্গে NID যুক্ত হয়েছে</Text>
            <Pressable
              accessibilityRole="button"
              className="min-h-[48px] items-center justify-center rounded-control bg-primary active:opacity-80"
              onPress={() => router.push({ pathname: "/holding/new", params: { voterId: confirmed.id } })}
            >
              <Text className="font-semibold text-primary-foreground">হোল্ডিং ফরমে তথ্য নিন</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              className="min-h-[44px] items-center justify-center active:opacity-70"
              onPress={() => router.push({ pathname: "/voter/[id]", params: { id: confirmed.id } })}
            >
              <Text className="font-semibold text-primary">ভোটারের তথ্য খুলুন</Text>
            </Pressable>
          </View>
        ) : result ? (
          <View className="gap-inset">
            <View className="gap-stack">
              <Text variant="subtitle">কার্ড থেকে পড়া তথ্য</Text>
              <Text>নাম: {result.extracted.nameBn || "—"}</Text>
              <Text>পিতা: {result.extracted.fatherName || "—"}</Text>
              <Text>মাতা: {result.extracted.motherName || "—"}</Text>
              <Text>জন্ম তারিখ: {result.extracted.birthDate ? dateBn(result.extracted.birthDate) : "—"}</Text>
              <Text className="mt-stack font-medium">NID নম্বর (ভুল হলে ঠিক করুন)</Text>
              <Input value={nidNo} onChangeText={setNidNo} keyboardType="number-pad" accessibilityLabel="NID নম্বর" />
              <Text className="font-medium">ইংরেজি নাম</Text>
              <Input value={nameEn} onChangeText={setNameEn} autoCapitalize="characters" accessibilityLabel="ইংরেজি নাম" />
            </View>

            <Text variant="subtitle">মিল পাওয়া ভোটার</Text>
            {result.matches.length === 0 ? (
              <Text className="text-muted-foreground">
                ভোটার তালিকায় মিল পাওয়া যায়নি। ভোটার তথ্য থেকে নাম লিখে খুঁজে দেখুন।
              </Text>
            ) : null}
            {result.matches.map((match) => (
              <View key={match.id} className="gap-inline rounded-card bg-card p-inset">
                <Text className="font-semibold">{match.name}</Text>
                <Text className="text-sm text-muted-foreground">
                  পিতা: {match.fatherName || "—"}, মাতা: {match.motherName || "—"}
                </Text>
                <Text className="text-sm text-muted-foreground">
                  ভোটার নং {bn(match.voterNo)}, ওয়ার্ড {bn(match.ward)}
                </Text>
                <View className="mt-stack flex-row flex-wrap gap-item">
                  <Check label="নাম" ok={match.nameMatches} />
                  <Check label="পিতা" ok={match.fatherMatches} />
                  <Check label="মাতা" ok={match.motherMatches} />
                  <Check label="জন্ম তারিখ" ok={match.birthDateMatches} />
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={confirmingId !== null}
                  className="mt-item min-h-[48px] items-center justify-center rounded-control bg-primary active:opacity-80"
                  onPress={() => void confirm(match)}
                >
                  <Text className="font-semibold text-primary-foreground">
                    {confirmingId === match.id ? "যুক্ত হচ্ছে…" : "এই ভোটারই, NID যুক্ত করুন"}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
      <View className="gap-stack bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
        {message ? <Text className="text-destructive">{message}</Text> : null}
        <View className="flex-row gap-item">
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-secondary active:opacity-80"
            onPress={() => void scan("library")}
          >
            <Text className="font-semibold text-secondary-foreground">গ্যালারি থেকে</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-primary active:opacity-80"
            onPress={() => void scan("camera")}
          >
            <Text className="font-semibold text-primary-foreground">ছবি তুলুন</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
