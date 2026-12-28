import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChoiceChips, ScreenHeader } from "@/components/records-ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { ApiError, createHolding, getVoter, type CreateHoldingInput } from "@/lib/api.gen";
import { bn, WARDS } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";

type Usage = CreateHoldingInput["usageType"];

const usageOptions: readonly { value: Usage; label: string }[] = [
  { value: "residential", label: "আবাসিক" },
  { value: "commercial", label: "বাণিজ্যিক" },
  { value: "agricultural", label: "কৃষি" },
  { value: "industrial", label: "শিল্প" },
  { value: "religious", label: "ধর্মীয়" },
  { value: "educational", label: "শিক্ষা" },
  { value: "other", label: "অন্যান্য" },
];
const houseOptions = ["পাকা", "আধা-পাকা", "টিনশেড", "কাঁচা"].map((label) => ({ value: label, label }));
const wardOptions = WARDS.map((ward) => ({ value: ward, label: `${bn(ward)} নং` }));

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-stack">
      <Text className="font-medium">{label}</Text>
      {children}
    </View>
  );
}

export default function NewHoldingScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { voterId } = useLocalSearchParams<{ voterId?: string }>();
  const [linkedVoter, setLinkedVoter] = useState<{ id: string; voterNo: string } | null>(null);
  const [ward, setWard] = useState<number | null>(null);
  const [holdingNo, setHoldingNo] = useState("");
  const [taxpayerName, setTaxpayerName] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [identityNo, setIdentityNo] = useState("");
  const [mobile, setMobile] = useState("");
  const [occupation, setOccupation] = useState("");
  const [village, setVillage] = useState("");
  const [roadArea, setRoadArea] = useState("");
  const [currentAddress, setCurrentAddress] = useState("");
  const [houseType, setHouseType] = useState<string | null>(null);
  const [usageType, setUsageType] = useState<Usage>("residential");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!voterId) return;
    let active = true;
    getVoter({ id: voterId })
      .then((voter) => {
        if (!active) return;
        setLinkedVoter({ id: voter.id, voterNo: voter.voterNo });
        setWard(voter.ward);
        setTaxpayerName(voter.name);
        setGuardianName(voter.fatherName ?? "");
        setMotherName(voter.motherName ?? "");
        setVillage(voter.village ?? "");
        setCurrentAddress(voter.address ?? "");
      })
      .catch(() => {
        if (active) setMessage("ভোটারের তথ্য আনা যায়নি। তথ্য নিজে লিখে সংরক্ষণ করতে পারেন।");
      });
    return () => {
      active = false;
    };
  }, [voterId]);

  async function save() {
    if (busy) return;
    if (ward === null) return setMessage("ওয়ার্ড নির্বাচন করুন।");
    if (!holdingNo.trim()) return setMessage("হোল্ডিং নম্বর লিখুন।");
    if (!taxpayerName.trim()) return setMessage("করদাতার নাম লিখুন।");
    if (!guardianName.trim()) return setMessage("পিতা/স্বামীর নাম লিখুন।");
    if (!houseType) return setMessage("ঘরের ধরন নির্বাচন করুন।");
    setBusy(true);
    setMessage("");
    try {
      const holding = await createHolding({
        holdingNo: holdingNo.trim(),
        ward,
        taxpayerName: taxpayerName.trim(),
        guardianName: guardianName.trim(),
        houseType,
        usageType,
        ...(linkedVoter ? { voterId: linkedVoter.id } : {}),
        ...(motherName.trim() ? { motherName: motherName.trim() } : {}),
        ...(identityNo.trim() ? { identityNo: identityNo.trim() } : {}),
        ...(mobile.trim() ? { mobile: mobile.trim() } : {}),
        ...(occupation.trim() ? { occupation: occupation.trim() } : {}),
        ...(village.trim() ? { village: village.trim() } : {}),
        ...(roadArea.trim() ? { roadArea: roadArea.trim() } : {}),
        ...(currentAddress.trim() ? { currentAddress: currentAddress.trim() } : {}),
      });
      router.replace({ pathname: "/holding/[id]", params: { id: holding.id } });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setMessage(
        status === 409
          ? "এই ওয়ার্ডে এই হোল্ডিং নম্বর আগে থেকেই আছে। অন্য নম্বর দিন।"
          : status === 403
            ? "এই ওয়ার্ডে হোল্ডিং যোগ করার অনুমতি আপনার নেই।"
            : "হোল্ডিং সংরক্ষণ হয়নি। ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন।",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32, paddingHorizontal: 20 }}
      >
        <ScreenHeader
          title="নতুন হোল্ডিং"
          {...(linkedVoter ? { subtitle: `ভোটার নং ${bn(linkedVoter.voterNo)} থেকে তথ্য নেওয়া হয়েছে` } : {})}
        />
        <View className="gap-inset">
          <Labeled label="ওয়ার্ড *">
            <ChoiceChips options={wardOptions} value={ward} onChange={setWard} />
          </Labeled>
          <Labeled label="হোল্ডিং নম্বর *">
            <Input value={holdingNo} onChangeText={setHoldingNo} placeholder="যেমন ১২৫" accessibilityLabel="হোল্ডিং নম্বর" />
          </Labeled>
          <Labeled label="করদাতার নাম *">
            <Input value={taxpayerName} onChangeText={setTaxpayerName} accessibilityLabel="করদাতার নাম" />
          </Labeled>
          <Labeled label="পিতা/স্বামীর নাম *">
            <Input value={guardianName} onChangeText={setGuardianName} accessibilityLabel="পিতা/স্বামীর নাম" />
          </Labeled>
          <Labeled label="মাতার নাম">
            <Input value={motherName} onChangeText={setMotherName} accessibilityLabel="মাতার নাম" />
          </Labeled>
          <Labeled label="NID/জন্মনিবন্ধন নম্বর">
            <Input value={identityNo} onChangeText={setIdentityNo} keyboardType="number-pad" accessibilityLabel="NID বা জন্মনিবন্ধন নম্বর" />
          </Labeled>
          <Labeled label="মোবাইল নম্বর">
            <Input value={mobile} onChangeText={setMobile} keyboardType="phone-pad" placeholder="01XXXXXXXXX" accessibilityLabel="মোবাইল নম্বর" />
          </Labeled>
          <Labeled label="পেশা">
            <Input value={occupation} onChangeText={setOccupation} accessibilityLabel="পেশা" />
          </Labeled>
          <Labeled label="গ্রাম">
            <Input value={village} onChangeText={setVillage} accessibilityLabel="গ্রাম" />
          </Labeled>
          <Labeled label="রাস্তা/মৌজা/এলাকা">
            <Input value={roadArea} onChangeText={setRoadArea} accessibilityLabel="রাস্তা, মৌজা বা এলাকা" />
          </Labeled>
          <Labeled label="বর্তমান ঠিকানা">
            <Input value={currentAddress} onChangeText={setCurrentAddress} accessibilityLabel="বর্তমান ঠিকানা" />
          </Labeled>
          <Labeled label="ঘরের ধরন *">
            <ChoiceChips options={houseOptions} value={houseType} onChange={setHouseType} />
          </Labeled>
          <Labeled label="ব্যবহার">
            <ChoiceChips options={usageOptions} value={usageType} onChange={setUsageType} />
          </Labeled>
        </View>
      </ScrollView>
      <View className="gap-stack bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
        {message ? <Text className="text-destructive">{message}</Text> : null}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
          onPress={() => void save()}
        >
          {busy ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text className="font-semibold text-primary-foreground">হোল্ডিং সংরক্ষণ করুন</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
