import { useCallback, useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChoiceChips, Field, ListSkeleton, LoadFailed, ScreenHeader } from "@/components/records-ui";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import {
  ApiError,
  createTaxAssessment,
  getHolding,
  recordTaxPayment,
  type GetHoldingOutput,
  type RecordTaxPaymentInput,
} from "@/lib/api.gen";
import { bn, currentFiscalYear, dateBn, parseAmount, taka } from "@/lib/format";
import { useStaffPermissions } from "@/lib/staff-access";
import { useThemeColors } from "@/lib/theme";

type Method = NonNullable<RecordTaxPaymentInput["method"]>;

const usageLabels: Record<string, string> = {
  residential: "আবাসিক",
  commercial: "বাণিজ্যিক",
  agricultural: "কৃষি",
  industrial: "শিল্প",
  religious: "ধর্মীয়",
  educational: "শিক্ষা",
  other: "অন্যান্য",
};
const methodOptions: readonly { value: Method; label: string }[] = [
  { value: "cash", label: "নগদ" },
  { value: "bank", label: "ব্যাংক" },
  { value: "mobile_banking", label: "মোবাইল ব্যাংকিং" },
];
const methodLabels: Record<string, string> = { cash: "নগদ", bank: "ব্যাংক", mobile_banking: "মোবাইল ব্যাংকিং" };

function AmountRow({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between py-inline">
      <Text className={strong ? "font-semibold" : "text-muted-foreground"}>{label}</Text>
      <Text className={strong ? "font-semibold" : ""}>{taka(value)}</Text>
    </View>
  );
}

export default function HoldingScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const permissions = useStaffPermissions();
  const [data, setData] = useState<GetHoldingOutput | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const [collectFor, setCollectFor] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [method, setMethod] = useState<Method>("cash");

  const [assessing, setAssessing] = useState(false);
  const [fiscalYear, setFiscalYear] = useState(currentFiscalYear());
  const [assessedText, setAssessedText] = useState("");
  const [previousDueText, setPreviousDueText] = useState("");
  const [discountText, setDiscountText] = useState("");

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await getHolding({ id }));
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const assessed = parseAmount(assessedText);
  const previousDue = previousDueText.trim() ? parseAmount(previousDueText) : 0;
  const discount = discountText.trim() ? parseAmount(discountText) : 0;
  const payablePreview =
    assessed !== null && previousDue !== null && discount !== null ? assessed + previousDue - discount : null;

  async function saveAssessment() {
    if (busy) return;
    const year = fiscalYear.replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit))).trim();
    if (!/^\d{4}-\d{4}$/.test(year)) return setMessage("অর্থবছর ২০২৬-২০২৭ এর মতো লিখুন।");
    if (assessed === null) return setMessage("নির্ধারিত করের পরিমাণ লিখুন।");
    if (previousDue === null || discount === null) return setMessage("বকেয়া ও ছাড়ের ঘরে শুধু সংখ্যা লিখুন।");
    if (payablePreview !== null && payablePreview < 0) return setMessage("ছাড় মোট করের চেয়ে বেশি হতে পারে না।");
    setBusy(true);
    setMessage("");
    try {
      await createTaxAssessment({ holdingId: id, fiscalYear: year, assessedTax: assessed, previousDue, discount });
      setAssessing(false);
      setAssessedText("");
      setPreviousDueText("");
      setDiscountText("");
      await load();
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setMessage(
        status === 409
          ? "এই অর্থবছরের কর আগে থেকেই নির্ধারিত আছে।"
          : status === 403
            ? "কর নির্ধারণের অনুমতি আপনার নেই।"
            : "কর নির্ধারণ সংরক্ষণ হয়নি। আবার চেষ্টা করুন।",
      );
    } finally {
      setBusy(false);
    }
  }

  async function savePayment(assessmentId: string, due: number) {
    if (busy) return;
    const amount = parseAmount(amountText);
    if (amount === null || amount <= 0) return setMessage("আদায়ের পরিমাণ লিখুন।");
    if (amount > due) return setMessage(`বকেয়া ${taka(due)}; এর বেশি আদায় করা যাবে না।`);
    setBusy(true);
    setMessage("");
    try {
      const payment = await recordTaxPayment({ assessmentId, amount, method });
      setCollectFor(null);
      setAmountText("");
      setMessage(`রশিদ নং ${payment.receiptNo} তৈরি হয়েছে।`);
      await load();
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setMessage(
        status === 400
          ? "পরিমাণটি বকেয়ার চেয়ে বেশি। তালিকা নতুন করে দেখে আবার চেষ্টা করুন।"
          : status === 403
            ? "কর আদায়ের অনুমতি আপনার নেই।"
            : "আদায় সংরক্ষণ হয়নি। আবার চেষ্টা করুন।",
      );
    } finally {
      setBusy(false);
    }
  }

  const holding = data?.holding;

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <FlatList
        data={data?.payments ?? []}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom + 32,
          paddingHorizontal: 20,
        }}
        ListHeaderComponent={
          <View>
            <ScreenHeader
              title={holding?.taxpayerName ?? "হোল্ডিং"}
              {...(holding ? { subtitle: `হোল্ডিং নং ${bn(holding.holdingNo)}, ${bn(holding.ward)} নং ওয়ার্ড` } : {})}
            />
            {failed ? <LoadFailed message="হোল্ডিংয়ের তথ্য আনা যায়নি।" onRetry={() => void load()} /> : null}
            {!data && !failed ? <ListSkeleton /> : null}
            {data && holding ? (
              <View>
                <Text className="text-sm text-muted-foreground">মোট বকেয়া</Text>
                <Text className={`text-4xl font-bold ${data.totalDue > 0 ? "text-destructive" : "text-foreground"}`}>
                  {taka(data.totalDue)}
                </Text>

                <View className="mt-group">
                  <Field label="পিতা/স্বামী" value={holding.guardianName} />
                  <Field label="মোবাইল" value={holding.mobile ? bn(holding.mobile) : null} />
                  <Field label="NID/জন্মনিবন্ধন" value={holding.identityNo ? bn(holding.identityNo) : null} />
                  <Field label="গ্রাম" value={holding.village} />
                  <Field
                    label="ঘরের ধরন ও ব্যবহার"
                    value={`${holding.houseType}, ${usageLabels[holding.usageType] ?? "অন্যান্য"}`}
                  />
                </View>

                <Text variant="subtitle" className="mt-group mb-stack">
                  অর্থবছরভিত্তিক কর
                </Text>
                {data.assessments.length === 0 ? (
                  <Text className="text-muted-foreground">এই হোল্ডিংয়ের কর এখনো নির্ধারণ করা হয়নি।</Text>
                ) : null}
                <View className="gap-item">
                  {data.assessments.map((assessment) => (
                    <View key={assessment.id} className="rounded-card bg-card p-inset">
                      <Text className="mb-stack font-semibold text-primary">অর্থবছর {bn(assessment.fiscalYear)}</Text>
                      <AmountRow label="নির্ধারিত কর" value={assessment.assessedTax} />
                      <AmountRow label="পূর্বের বকেয়া" value={assessment.previousDue} />
                      <AmountRow label="ছাড়/সমন্বয়" value={assessment.discount} />
                      <AmountRow label="মোট প্রদেয়" value={assessment.payable} strong />
                      <AmountRow label="পরিশোধিত" value={assessment.paid} />
                      <AmountRow label="বকেয়া" value={assessment.due} strong />

                      {collectFor === assessment.id ? (
                        <View className="mt-item gap-item">
                          <Input
                            value={amountText}
                            onChangeText={setAmountText}
                            keyboardType="decimal-pad"
                            placeholder="আদায়ের পরিমাণ"
                            accessibilityLabel="আদায়ের পরিমাণ"
                          />
                          <ChoiceChips options={methodOptions} value={method} onChange={setMethod} />
                          <Pressable
                            accessibilityRole="button"
                            disabled={busy}
                            className="min-h-[48px] items-center justify-center rounded-control bg-primary active:opacity-80"
                            onPress={() => void savePayment(assessment.id, assessment.due)}
                          >
                            {busy ? (
                              <ActivityIndicator color={colors.primaryForeground} />
                            ) : (
                              <Text className="font-semibold text-primary-foreground">আদায় নিশ্চিত করুন</Text>
                            )}
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            className="min-h-[44px] items-center justify-center active:opacity-70"
                            onPress={() => setCollectFor(null)}
                          >
                            <Text className="font-semibold text-muted-foreground">বাতিল</Text>
                          </Pressable>
                        </View>
                      ) : permissions.canCollect && assessment.due > 0 ? (
                        <Pressable
                          accessibilityRole="button"
                          className="mt-item min-h-[48px] items-center justify-center rounded-control bg-secondary active:opacity-80"
                          onPress={() => {
                            setCollectFor(assessment.id);
                            setAmountText(String(assessment.due));
                            setMessage("");
                          }}
                        >
                          <Text className="font-semibold text-secondary-foreground">কর আদায় করুন</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ))}
                </View>

                {message ? <Text className="mt-item font-medium text-primary">{message}</Text> : null}

                {assessing ? (
                  <View className="mt-inset gap-item rounded-card bg-card p-inset">
                    <Text className="font-semibold">নতুন কর নির্ধারণ</Text>
                    <Input value={fiscalYear} onChangeText={setFiscalYear} placeholder="২০২৬-২০২৭" accessibilityLabel="অর্থবছর" />
                    <Input
                      value={assessedText}
                      onChangeText={setAssessedText}
                      keyboardType="decimal-pad"
                      placeholder="নির্ধারিত কর"
                      accessibilityLabel="নির্ধারিত কর"
                    />
                    <Input
                      value={previousDueText}
                      onChangeText={setPreviousDueText}
                      keyboardType="decimal-pad"
                      placeholder="পূর্বের বকেয়া (না থাকলে ফাঁকা)"
                      accessibilityLabel="পূর্বের বকেয়া"
                    />
                    <Input
                      value={discountText}
                      onChangeText={setDiscountText}
                      keyboardType="decimal-pad"
                      placeholder="ছাড়/সমন্বয় (না থাকলে ফাঁকা)"
                      accessibilityLabel="ছাড় বা সমন্বয়"
                    />
                    {payablePreview !== null ? <AmountRow label="মোট প্রদেয়" value={payablePreview} strong /> : null}
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      className="min-h-[48px] items-center justify-center rounded-control bg-primary active:opacity-80"
                      onPress={() => void saveAssessment()}
                    >
                      {busy ? (
                        <ActivityIndicator color={colors.primaryForeground} />
                      ) : (
                        <Text className="font-semibold text-primary-foreground">কর নির্ধারণ সংরক্ষণ করুন</Text>
                      )}
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      className="min-h-[44px] items-center justify-center active:opacity-70"
                      onPress={() => setAssessing(false)}
                    >
                      <Text className="font-semibold text-muted-foreground">বাতিল</Text>
                    </Pressable>
                  </View>
                ) : permissions.canEnterRecords ? (
                  <Pressable
                    accessibilityRole="button"
                    className="mt-inset min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
                    onPress={() => {
                      setAssessing(true);
                      setMessage("");
                    }}
                  >
                    <Text className="font-semibold text-primary-foreground">কর নির্ধারণ করুন</Text>
                  </Pressable>
                ) : null}

                <Text variant="subtitle" className="mt-group mb-stack">
                  রশিদ
                </Text>
                {data.payments.length === 0 ? (
                  <Text className="text-muted-foreground">কর আদায় হলে রশিদগুলো এখানে দেখা যাবে।</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item, index }) => (
          <View className={`flex-row items-center gap-item py-item ${index > 0 ? "border-t-hairline border-border" : ""}`}>
            <View className="flex-1">
              <Text className="font-semibold">{item.receiptNo}</Text>
              <Text className="mt-inline text-sm text-muted-foreground">
                {dateBn(item.paidOn)}, {methodLabels[item.method] ?? "অন্যান্য"}
              </Text>
            </View>
            <Text className="font-semibold">{taka(item.amount)}</Text>
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}
