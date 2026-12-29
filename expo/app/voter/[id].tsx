import { useCallback, useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, ListSkeleton, LoadFailed, ScreenHeader } from "@/components/records-ui";
import { Text } from "@/components/ui/Text";
import { getVoter, type GetVoterOutput } from "@/lib/api.gen";
import { bn, dateBn } from "@/lib/format";
import { useStaffPermissions } from "@/lib/staff-access";

export default function VoterScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const permissions = useStaffPermissions();
  const [voter, setVoter] = useState<GetVoterOutput | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setVoter(await getVoter({ id }));
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: 32,
          paddingHorizontal: 20,
        }}
      >
        <ScreenHeader title={voter?.name ?? "ভোটার"} {...(voter ? { subtitle: `ভোটার নং ${bn(voter.voterNo)}` } : {})} />
        {failed ? <LoadFailed message="ভোটারের তথ্য আনা যায়নি।" onRetry={() => void load()} /> : null}
        {!voter && !failed ? <ListSkeleton /> : null}
        {voter ? (
          <View>
            <Field label="NID নম্বর" value={voter.nidNo ? bn(voter.nidNo) : "এখনো যুক্ত হয়নি"} />
            {voter.nameEn ? <Field label="ইংরেজি নাম" value={voter.nameEn} /> : null}
            <Field label="পিতা" value={voter.fatherName} />
            <Field label="মাতা" value={voter.motherName} />
            <Field label="জন্ম তারিখ" value={dateBn(voter.birthDate)} />
            <Field label="লিঙ্গ" value={voter.gender} />
            <Field label="ওয়ার্ড" value={`${bn(voter.ward)} নং ওয়ার্ড`} />
            <Field label="গ্রাম/মহল্লা" value={voter.village} />
            <Field label="ঠিকানা" value={voter.address} />
            <Field label="ডাকঘর" value={voter.postOffice ? `${voter.postOffice} ${bn(voter.postcode ?? "")}` : null} />
            <Field label="এলাকা কোড ও ক্রমিক" value={`${bn(voter.areaCode)}, ক্রমিক ${bn(voter.serialNo ?? "—")}`} />

            <Text variant="subtitle" className="mt-group mb-stack">
              হোল্ডিং
            </Text>
            {voter.holdings.length === 0 ? (
              <Text className="text-muted-foreground">এই ভোটারের নামে এখনো কোনো হোল্ডিং যুক্ত হয়নি।</Text>
            ) : (
              voter.holdings.map((holding) => (
                <Pressable
                  key={holding.id}
                  accessibilityRole="button"
                  className="min-h-[48px] justify-center active:opacity-70"
                  onPress={() => router.push({ pathname: "/holding/[id]", params: { id: holding.id } })}
                >
                  <Text className="font-semibold text-primary">হোল্ডিং নং {bn(holding.holdingNo)} খুলুন</Text>
                </Pressable>
              ))
            )}
          </View>
        ) : null}
      </ScrollView>
      {voter && permissions.canEnterRecords ? (
        <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
          <Pressable
            accessibilityRole="button"
            className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
            onPress={() => router.push({ pathname: "/holding/new", params: { voterId: voter.id } })}
          >
            <Text className="font-semibold text-primary-foreground">হোল্ডিং ফরমে তথ্য নিন</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ height: insets.bottom }} />
      )}
    </View>
  );
}
