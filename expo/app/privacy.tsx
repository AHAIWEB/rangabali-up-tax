import { Link } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
        paddingHorizontal: 20,
      }}
    >
      <Link href="/" asChild>
        <Pressable accessibilityRole="link" className="mb-8 min-h-[44px] justify-center">
          <Text className="font-semibold text-primary">ফিরে যান</Text>
        </Pressable>
      </Link>

      <View className="mb-8 gap-2">
        <Text className="text-sm font-semibold text-primary">RangabaliUP Tax</Text>
        <Text variant="title">গোপনীয়তা নীতি</Text>
        <Text className="text-muted-foreground">কর্মী অ্যাকাউন্ট ও ইউনিয়ন-সেবার তথ্য কীভাবে ব্যবহৃত হয়</Text>
      </View>

      <View className="gap-6">
        <View className="gap-2">
          <Text variant="subtitle">এই সংস্করণে যে তথ্য নেওয়া হয়</Text>
          <Text className="text-muted-foreground">
            কর্মী অ্যাকাউন্টের জন্য ইমেইল ও পাসওয়ার্ড দিয়ে সাইন ইন করা হয়। আবেদন করলে আপনার নাম এবং ঐচ্ছিক মোবাইল নম্বর,
            অনুমোদনের অবস্থা, দায়িত্ব এবং নির্ধারিত কাজের এলাকা কর্মী প্রোফাইলে রাখা হয়। পাসওয়ার্ড অ্যাকাউন্ট সেবা
            যাচাই করে; এটি কর্মী প্রোফাইলের সাধারণ তথ্য হিসেবে দেখানো হয় না।
          </Text>
        </View>

        <View className="gap-2">
          <Text variant="subtitle">কেন ব্যবহার হয়</Text>
          <Text className="text-muted-foreground">
            সাইন ইন যাচাই, কর্মীর আবেদন পর্যালোচনা এবং অনুমোদিত কর্মীকে তার দায়িত্ব অনুযায়ী প্রবেশাধিকার দিতে এই তথ্য
            ব্যবহার হয়। অনুমোদন না হওয়া পর্যন্ত নাগরিক, ভোটার, হোল্ডিং বা আর্থিক তথ্য দেখানো হয় না।
          </Text>
        </View>

        <View className="gap-2">
          <Text variant="subtitle">কোথায় থাকে ও কে দেখতে পারে</Text>
          <Text className="text-muted-foreground">
            কর্মী প্রোফাইল ও দায়িত্বের তথ্য Lovable Cloud-এ রাখা হয়। অ্যান্ড্রয়েডে সাইন-ইন সেশন ফোনের নিরাপদ সংরক্ষণে
            এনক্রিপ্ট করে রাখা হয়। একজন কর্মী নিজের অনুমোদনের অবস্থা, দায়িত্ব ও এলাকা দেখতে পারেন; অন্য কর্মীর তথ্য
            কেবল অনুমোদিত প্রশাসক পরিচালনা করতে পারেন।
          </Text>
        </View>

        <View className="gap-2">
          <Text variant="subtitle">নাগরিক ও আর্থিক রেকর্ড</Text>
          <Text className="text-muted-foreground">
            নাগরিক, ভোটার, হোল্ডিং, কর ও হিসাবের মডিউল এখনও এই প্রথম সংস্করণে যোগ করা হয়নি। সেগুলো চালু হলে কোন তথ্য
            নেওয়া হবে, কারা দেখতে পারবেন এবং অফলাইনে কীভাবে রাখা হবে—সেই বিবরণ নীতি ও অ্যাপের সংশ্লিষ্ট স্ক্রিনে
            জানানো হবে।
          </Text>
        </View>

        <View className="gap-2">
          <Text variant="subtitle">সহায়তা</Text>
          <Text className="text-muted-foreground">
            আপনার কর্মী অ্যাকাউন্ট বা তথ্য নিয়ে প্রশ্ন থাকলে ইউনিয়ন অফিসের দায়িত্বপ্রাপ্ত প্রশাসকের সঙ্গে যোগাযোগ করুন।
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}