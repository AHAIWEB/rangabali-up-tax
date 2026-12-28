import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChoiceChips, ListSkeleton, LoadFailed, ScreenHeader } from "@/components/records-ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { ApiError, createBeneficiary, deleteBeneficiary, getBeneficiary, updateBeneficiary } from "@/lib/api.gen";
import { bn, WARDS } from "@/lib/format";
import { isProgram, programLabel, type Program } from "@/lib/programs";
import { useStaffPermissions } from "@/lib/staff-access";
import { useThemeColors } from "@/lib/theme";

const wardOptions = WARDS.map((ward) => ({ value: ward, label: `${bn(ward)} নং` }));

export default function BeneficiaryScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ id: string; program?: string }>();
  const isNew = params.id === "new";
  const permissions = useStaffPermissions();
  const [program, setProgram] = useState<Program | null>(isProgram(params.program) ? params.program : null);
  const [version, setVersion] = useState(1);
  const [loaded, setLoaded] = useState(isNew);
  const [loadFailed, setLoadFailed] = useState(false);
  const [name, setName] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [nidNo, setNidNo] = useState("");
  const [mobile, setMobile] = useState("");
  const [ward, setWard] = useState<number | null>(null);
  const [village, setVillage] = useState("");
  const [cardNo, setCardNo] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [message, setMessage] = useState("");

  function load() {
    setLoadFailed(false);
    getBeneficiary({ id: params.id })
      .then((item) => {
        if (item.program !== "__unknown__") setProgram(item.program);
        setVersion(item.version);
        setName(item.name);
        setGuardianName(item.guardianName ?? "");
        setNidNo(item.nidNo ?? "");
        setMobile(item.mobile ?? "");
        setWard(item.ward);
        setVillage(item.village ?? "");
        setCardNo(item.cardNo ?? "");
        setNotes(item.notes ?? "");
        setLoaded(true);
      })
      .catch(() => setLoadFailed(true));
  }

  useEffect(() => {
    if (!isNew) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function save() {
    if (busy) return;
    if (!name.trim()) return setMessage("নাম লিখুন।");
    if (ward === null) return setMessage("ওয়ার্ড নির্বাচন করুন।");
    setBusy(true);
    setMessage("");
    const fields = {
      name: name.trim(),
      guardianName: guardianName.trim() || null,
      nidNo: nidNo.trim() || null,
      mobile: mobile.trim() || null,
      ward,
      village: village.trim() || null,
      cardNo: cardNo.trim() || null,
      notes: notes.trim() || null,
    };
    try {
      if (isNew) {
        if (!program) return setMessage("তালিকা নির্বাচন করা হয়নি। ফিরে গিয়ে আবার চেষ্টা করুন।");
        await createBeneficiary({ program, ...fields });
      } else {
        await updateBeneficiary({ id: params.id, expectedVersion: version, ...fields });
      }
      router.back();
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setMessage(
        status === 409
          ? "এই NID এই তালিকায় আগে থেকেই আছে।"
          : status === 412
            ? "অন্য কেউ এই তথ্য বদলেছে, অথবা এটি বদলানোর অনুমতি আপনার নেই। ফিরে গিয়ে নতুন করে খুলুন।"
            : status === 403
              ? "এই ওয়ার্ডে তথ্য যোগ করার অনুমতি আপনার নেই।"
              : "সংরক্ষণ হয়নি। ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন।",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await deleteBeneficiary({ id: params.id });
      router.back();
    } catch {
      setMessage("মুছে ফেলা যায়নি। এই কাজের অনুমতি শুধু অ্যাডমিনের আছে।");
      setConfirmingDelete(false);
    } finally {
      setBusy(false);
    }
  }

  const field = (label: string, value: string, onChange: (text: string) => void, extra?: object) => (
    <View className="gap-stack">
      <Text className="font-medium">{label}</Text>
      <Input value={value} onChangeText={onChange} accessibilityLabel={label} {...extra} />
    </View>
  );

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32, paddingHorizontal: 20 }}
      >
        <ScreenHeader
          title={isNew ? "নতুন সুবিধাভোগী" : "সুবিধাভোগীর তথ্য"}
          {...(program ? { subtitle: programLabel(program) } : {})}
        />
        {loadFailed ? <LoadFailed message="তথ্য আনা যায়নি।" onRetry={load} /> : null}
        {!loaded && !loadFailed ? <ListSkeleton /> : null}
        {loaded ? (
          <View className="gap-inset">
            {field("নাম *", name, setName)}
            {field("পিতা/স্বামীর নাম", guardianName, setGuardianName)}
            {field("NID/জন্মনিবন্ধন নম্বর", nidNo, setNidNo, { keyboardType: "number-pad" })}
            {field("মোবাইল নম্বর", mobile, setMobile, { keyboardType: "phone-pad" })}
            <View className="gap-stack">
              <Text className="font-medium">ওয়ার্ড *</Text>
              <ChoiceChips options={wardOptions} value={ward} onChange={setWard} />
            </View>
            {field("গ্রাম", village, setVillage)}
            {field("কার্ড/বই নম্বর", cardNo, setCardNo)}
            {field("মন্তব্য", notes, setNotes)}

            {!isNew && permissions.canAdmin ? (
              confirmingDelete ? (
                <View className="gap-item rounded-card bg-secondary p-inset">
                  <Text className="font-semibold">এই সুবিধাভোগীকে তালিকা থেকে মুছবেন?</Text>
                  <Text className="text-sm text-secondary-foreground">মুছে ফেলা তথ্য পরিবর্তনের ইতিহাসে থেকে যাবে।</Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    className="min-h-[48px] items-center justify-center rounded-control bg-destructive active:opacity-80"
                    onPress={() => void remove()}
                  >
                    <Text className="font-semibold text-destructive-foreground">হ্যাঁ, মুছে ফেলুন</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    className="min-h-[44px] items-center justify-center active:opacity-70"
                    onPress={() => setConfirmingDelete(false)}
                  >
                    <Text className="font-semibold text-secondary-foreground">বাতিল</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  className="min-h-[44px] items-center justify-center active:opacity-70"
                  onPress={() => setConfirmingDelete(true)}
                >
                  <Text className="font-semibold text-destructive">তালিকা থেকে মুছুন</Text>
                </Pressable>
              )
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      {loaded && permissions.canEnterRecords ? (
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
              <Text className="font-semibold text-primary-foreground">সংরক্ষণ করুন</Text>
            )}
          </Pressable>
        </View>
      ) : (
        <View style={{ height: insets.bottom }} />
      )}
    </KeyboardAvoidingView>
  );
}
