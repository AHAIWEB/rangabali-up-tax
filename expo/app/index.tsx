import { useEffect, useState } from "react";
import { SymbolView } from "expo-symbols";
import * as Linking from "expo-linking";
import { Link } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { deleteMyStaffAccount, getMyStaffAccess, type GetMyStaffAccessOutput } from "@/lib/api.gen";
import { AccountHelp } from "@/components/account-help";
import { StaffHome } from "@/components/staff-home";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { signIn, signOut, useSession } from "@/lib/supabase-auth";
import { supabase } from "@/integrations/supabase/client";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Access = GetMyStaffAccessOutput;

const roleLabels: Partial<Record<Access["roles"][number], string>> = {
  super_admin: "সুপার অ্যাডমিন",
  admin: "অ্যাডমিন",
  data_entry_operator: "তথ্য এন্ট্রি অপারেটর",
  accountant: "হিসাবরক্ষক",
  viewer_inspector: "পরিদর্শক",
  __unknown__: "অন্যান্য দায়িত্ব",
};

function safeAuthMessage(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (code === "email_not_confirmed") return "সাইন ইন করার আগে ইমেইলের যাচাই লিংকটি খুলুন।";
    if (code === "invalid_credentials") return "ইমেইল বা পাসওয়ার্ড মেলেনি। আবার চেষ্টা করুন।";
    if (code === "user_already_exists") return "এই ইমেইলে আগে থেকেই একটি অ্যাকাউন্ট আছে। সাইন ইন করুন।";
  }
  return "এখন কাজটি করা যায়নি। ইন্টারনেট পরীক্ষা করে আবার চেষ্টা করুন।";
}

export default function StaffAccessScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const auth = useSession();
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const [access, setAccess] = useState<Access | null>(null);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState(false);
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);

  useEffect(() => {
    const userId = auth.session?.user.id;
    if (!userId) {
      setAccess(null);
      setAccessLoading(false);
      setAccessError(false);
      return;
    }
    let active = true;
    setAccess(null);
    setAccessLoading(true);
    setAccessError(false);
    getMyStaffAccess()
      .then((result) => {
        if (active) setAccess(result);
      })
      .catch(() => {
        if (active) setAccessError(true);
      })
      .finally(() => {
        if (active) setAccessLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auth.session?.user.id]);

  async function submitAccount() {
    if (busy) return;
    setFormError("");
    setConfirmationMessage("");
    if (isCreatingAccount && !fullName.trim()) {
      setFormError("আপনার নাম লিখুন।");
      return;
    }
    if (!email.trim() || !password) {
      setFormError("ইমেইল ও পাসওয়ার্ড লিখুন।");
      return;
    }
    setBusy(true);
    try {
      if (isCreatingAccount) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: fullName.trim(), phone: phone.trim() || null },
            ...(Platform.OS !== "web" ? { emailRedirectTo: Linking.createURL("index") } : {}),
          },
        });
        if (error) throw error;
        if (!data.session) {
          setConfirmationMessage("ইমেইল যাচাইয়ের লিংক পাঠানো হয়েছে। লিংকটি খুলে তারপর সাইন ইন করুন।");
        }
      } else {
        await signIn(email.trim().toLowerCase(), password);
      }
    } catch (error) {
      setFormError(safeAuthMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function exitAccount() {
    setBusy(true);
    try {
      await signOut();
      setAccess(null);
      setFormError("");
    } catch (error) {
      setFormError(safeAuthMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (busy) return;
    setBusy(true);
    setFormError("");
    try {
      await deleteMyStaffAccount({ confirmation: "DELETE_MY_ACCOUNT" });
      await signOut();
      setAccess(null);
      setConfirmationMessage("আপনার কর্মী অ্যাকাউন্ট মুছে ফেলা হয়েছে।");
    } catch (error) {
      setFormError(safeAuthMessage(error));
    } finally {
      setBusy(false);
      setConfirmingDeletion(false);
    }
  }

  const contentStyle = {
    flexGrow: 1,
    paddingTop: insets.top + 24,
    paddingBottom: insets.bottom + 28,
    paddingHorizontal: 20,
  } as const;

  if (auth.loading) {
    return (
      <View className="flex-1 justify-center bg-background px-5" accessibilityLabel="অ্যাকাউন্ট যাচাই হচ্ছে">
        <View className="mb-8 h-5 w-36 rounded-control bg-muted" />
        <View className="mb-3 h-8 w-64 rounded-control bg-muted" />
        <View className="mb-8 h-5 w-52 rounded-control bg-muted" />
        <View className="mb-3 h-14 rounded-control bg-muted" />
        <View className="h-14 rounded-control bg-muted" />
      </View>
    );
  }

  if (auth.session && accessLoading) {
    return (
      <View className="flex-1 justify-center bg-background px-5" accessibilityLabel="কর্মী অনুমোদন যাচাই হচ্ছে">
        <View className="mb-3 h-8 w-56 rounded-control bg-muted" />
        <View className="h-20 rounded-card bg-muted" />
      </View>
    );
  }

  if (auth.session) {
    const profile = access?.profile;
    const status = profile?.approvalStatus;
    const roleNames = (access?.roles ?? []).map((role) => roleLabels[role] ?? "অন্যান্য দায়িত্ব");
    const areaNames = (access?.areas ?? []).map((area) =>
      `${area.unionName}, ${area.upazila}${area.ward === null ? "" : ` · ${area.ward} নং ওয়ার্ড`}`,
    );
    const isApproved = status === "approved" && roleNames.length > 0;
    const hasAdminTools = access?.roles.some((role) => role === "super_admin" || role === "admin") ?? false;

    return (
      <KeyboardAvoidingView
        className="flex-1 bg-background"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
          <View className="mb-10 flex-row items-center gap-3">
            <View className="h-12 w-12 items-center justify-center rounded-card bg-secondary">
              <SymbolView {...symbolProps("building.columns.fill")} size={24} tintColor={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-primary">RangabaliUP Tax</Text>
              <Text className="text-sm text-muted-foreground">রাঙ্গাবালী ইউনিয়ন</Text>
            </View>
          </View>

          {accessError ? (
            <View className="gap-4">
              <Text variant="title">অ্যাকাউন্টের অবস্থা দেখা যাচ্ছে না</Text>
              <Text className="text-muted-foreground">ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।</Text>
              <Pressable
                accessibilityRole="button"
                className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
                onPress={() => {
                  setAccessError(false);
                  setAccessLoading(true);
                  getMyStaffAccess()
                    .then(setAccess)
                    .catch(() => setAccessError(true))
                    .finally(() => setAccessLoading(false));
                }}
              >
                <Text className="font-semibold text-primary-foreground">আবার চেষ্টা করুন</Text>
              </Pressable>
            </View>
          ) : !profile ? (
            <View className="gap-4">
              <Text variant="title">কর্মী প্রোফাইল পাওয়া যায়নি</Text>
              <Text className="text-muted-foreground">অ্যাকাউন্টটি প্রশাসকের কাছে যাচাই করান।</Text>
            </View>
          ) : (
            <View className="gap-5">
              <View className="gap-2">
                <Text className="text-sm font-semibold text-primary">কর্মী প্রবেশ</Text>
                <Text variant="title">{profile.fullName || auth.session.user.email || "কর্মী অ্যাকাউন্ট"}</Text>
                <Text className="text-muted-foreground">
                  {isApproved
                    ? "আপনার অনুমোদিত প্রবেশের তথ্য"
                    : status === "rejected"
                      ? "এই অ্যাকাউন্টের আবেদন অনুমোদিত হয়নি। ইউনিয়ন প্রশাসনের সঙ্গে যোগাযোগ করুন।"
                      : status === "deactivated"
                        ? "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। ইউনিয়ন প্রশাসনের সঙ্গে যোগাযোগ করুন।"
                        : "নাগরিক ও আর্থিক তথ্য দেখতে প্রশাসকের অনুমোদন প্রয়োজন।"}
                </Text>
              </View>

              <View className="gap-3 rounded-card bg-card p-4">
                <View className="flex-row items-center gap-3">
                  <SymbolView {...symbolProps("clock.fill")} size={20} tintColor={colors.primary} />
                  <View className="flex-1">
                    <Text className="text-sm text-muted-foreground">অনুমোদনের অবস্থা</Text>
                    <Text className="font-semibold">
                      {isApproved ? "অনুমোদিত" : status === "rejected" ? "প্রত্যাখ্যাত" : status === "deactivated" ? "নিষ্ক্রিয়" : "পর্যালোচনায়"}
                    </Text>
                  </View>
                </View>
                {roleNames.length > 0 ? (
                  <View className="flex-row items-start gap-3">
                    <SymbolView {...symbolProps("person.badge.key.fill")} size={20} tintColor={colors.primary} />
                    <View className="flex-1">
                      <Text className="text-sm text-muted-foreground">দায়িত্ব</Text>
                      <Text className="font-semibold">{roleNames.join(" · ")}</Text>
                    </View>
                  </View>
                ) : null}
                {areaNames.length > 0 ? (
                  <View className="flex-row items-start gap-3">
                    <SymbolView {...symbolProps("mappin.and.ellipse")} size={20} tintColor={colors.primary} />
                    <View className="flex-1">
                      <Text className="text-sm text-muted-foreground">কাজের এলাকা</Text>
                      <Text className="font-semibold">{areaNames.join("\n")}</Text>
                    </View>
                  </View>
                ) : null}
              </View>

              {isApproved ? (
                <View className="gap-3">
                  <StaffHome />
                  {hasAdminTools ? (
                    <Link href="/approvals" asChild>
                      <Pressable
                        accessibilityRole="link"
                        className="min-h-[52px] justify-center rounded-control bg-secondary px-4 active:opacity-80"
                      >
                        <Text className="font-semibold text-secondary-foreground">কর্মী আবেদন পর্যালোচনা</Text>
                      </Pressable>
                    </Link>
                  ) : null}
                </View>
              ) : null}

              {confirmingDeletion ? (
                <View className="gap-3 rounded-card bg-secondary p-4">
                  <Text variant="subtitle">অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলবেন?</Text>
                  <Text className="text-secondary-foreground">
                    আপনার সাইন-ইন ও কর্মী প্রোফাইল মুছে যাবে। এই কাজ ফিরিয়ে আনা যাবে না।
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    className="min-h-[52px] items-center justify-center rounded-control bg-destructive active:opacity-80"
                    onPress={() => void deleteAccount()}
                  >
                    <Text className="font-semibold text-destructive-foreground">হ্যাঁ, স্থায়ীভাবে মুছুন</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    className="min-h-[44px] items-center justify-center rounded-control active:bg-background"
                    onPress={() => setConfirmingDeletion(false)}
                  >
                    <Text className="font-semibold text-secondary-foreground">বাতিল</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  className="min-h-[44px] items-center justify-center rounded-control active:bg-secondary"
                  onPress={() => setConfirmingDeletion(true)}
                >
                  <Text className="text-sm font-semibold text-destructive">অ্যাকাউন্ট স্থায়ীভাবে মুছুন</Text>
                </Pressable>
              )}

              <Pressable
                accessibilityRole="button"
                disabled={busy}
                className="min-h-[52px] items-center justify-center rounded-control bg-secondary active:opacity-80"
                onPress={() => void exitAccount()}
              >
                <Text className="font-semibold text-secondary-foreground">সাইন আউট</Text>
              </Pressable>
              {formError ? <Text className="text-destructive">{formError}</Text> : null}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[contentStyle, { justifyContent: "center" }]}
        keyboardShouldPersistTaps="handled"
      >
        <View className="mb-10 flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-card bg-primary">
            <SymbolView {...symbolProps("building.columns.fill")} size={24} tintColor={colors.primaryForeground} />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-semibold text-primary">RangabaliUP Tax</Text>
            <Text className="text-sm text-muted-foreground">বাংলা নাগরিক সেবা ও ইউনিয়ন হিসাব</Text>
          </View>
        </View>

        <View className="mb-8 gap-2">
          <Text variant="title">{isCreatingAccount ? "কর্মী অ্যাকাউন্টের আবেদন" : "কর্মী সাইন ইন"}</Text>
          <Text className="text-muted-foreground">
            {isCreatingAccount
              ? "অ্যাকাউন্ট তৈরি হলে প্রশাসক আপনার দায়িত্ব ও এলাকা নির্ধারণ করবেন।"
              : "অনুমোদিত কর্মী অ্যাকাউন্ট দিয়ে প্রবেশ করুন।"}
          </Text>
        </View>

        <View className="gap-4">
          {isCreatingAccount ? (
            <View className="gap-2">
              <Text className="font-medium">পূর্ণ নাম *</Text>
              <Input value={fullName} onChangeText={setFullName} placeholder="আপনার নাম" autoComplete="name" />
            </View>
          ) : null}

          {isCreatingAccount ? (
            <View className="gap-2">
              <Text className="font-medium">মোবাইল নম্বর</Text>
              <Input
                value={phone}
                onChangeText={setPhone}
                placeholder="01XXXXXXXXX"
                keyboardType="phone-pad"
                autoComplete="tel"
              />
            </View>
          ) : null}

          <View className="gap-2">
            <Text className="font-medium">ইমেইল *</Text>
            <Input
              value={email}
              onChangeText={setEmail}
              placeholder="name@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
          </View>

          <View className="gap-2">
            <Text className="font-medium">পাসওয়ার্ড *</Text>
            <Input
              value={password}
              onChangeText={setPassword}
              placeholder="পাসওয়ার্ড"
              secureTextEntry
              autoComplete={isCreatingAccount ? "new-password" : "password"}
              onSubmitEditing={() => void submitAccount()}
              returnKeyType="go"
            />
          </View>

          {formError ? <Text className="text-destructive">{formError}</Text> : null}
          {confirmationMessage ? (
            <View className="rounded-control bg-secondary p-4">
              <Text className="text-secondary-foreground">{confirmationMessage}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            className="mt-2 min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
            onPress={() => void submitAccount()}
          >
            {busy ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <Text className="font-semibold text-primary-foreground">
                {isCreatingAccount ? "আবেদন পাঠান" : "সাইন ইন"}
              </Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            className="min-h-[44px] items-center justify-center rounded-control active:bg-secondary"
            onPress={() => {
              setIsCreatingAccount((current) => !current);
              setFormError("");
              setConfirmationMessage("");
            }}
          >
            <Text className="font-semibold text-primary">
              {isCreatingAccount ? "আগে থেকেই অ্যাকাউন্ট আছে? সাইন ইন" : "কর্মী অ্যাকাউন্টের আবেদন করুন"}
            </Text>
          </Pressable>
          {isCreatingAccount ? null : <AccountHelp email={email} />}
        </View>

        <View className="mt-10 border-t border-border pt-5">
          <Text className="text-center text-sm text-muted-foreground">
            নাগরিক, ভোটার, হোল্ডিং ও আর্থিক তথ্য কেবল অনুমোদিত কর্মীর জন্য।
          </Text>
          <Link href="/privacy" asChild>
            <Pressable
              accessibilityRole="link"
              className="mt-3 min-h-[44px] items-center justify-center rounded-control active:bg-secondary"
            >
              <Text className="font-medium text-primary">গোপনীয়তা নীতি</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
