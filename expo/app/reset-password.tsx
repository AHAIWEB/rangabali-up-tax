import { useEffect, useState } from "react";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { supabase } from "@/integrations/supabase/client";
import { useThemeColors } from "@/lib/theme";

/** Reads the sign-in details the password email link carries, after "#" or "?". */
function linkParams(url: string): URLSearchParams {
  const hash = url.includes("#") ? url.slice(url.indexOf("#") + 1) : "";
  const query = url.includes("?") ? url.slice(url.indexOf("?") + 1).split("#")[0] ?? "" : "";
  return new URLSearchParams(hash || query);
}

export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const url = Linking.useURL();
  const [ready, setReady] = useState<"checking" | "ok" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!url) return;
    let active = true;
    const params = linkParams(url);
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    const code = params.get("code");
    const start =
      accessToken && refreshToken
        ? supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
        : code
          ? supabase.auth.exchangeCodeForSession(code)
          : supabase.auth.getSession();
    start
      .then(({ data, error }) => {
        if (active) setReady(!error && data.session ? "ok" : "invalid");
      })
      .catch(() => {
        if (active) setReady("invalid");
      });
    return () => {
      active = false;
    };
  }, [url]);

  async function save() {
    if (busy) return;
    if (password.length < 8) return setMessage("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
    } catch {
      setMessage("পাসওয়ার্ড বদলানো যায়নি। অন্য একটি পাসওয়ার্ড দিয়ে আবার চেষ্টা করুন।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 28,
          paddingHorizontal: 20,
        }}
      >
        <Text variant="title">নতুন পাসওয়ার্ড</Text>
        {ready === "checking" ? <View className="mt-inset h-14 rounded-control bg-muted" /> : null}
        {ready === "invalid" ? (
          <View className="mt-inset gap-item">
            <Text className="text-muted-foreground">
              লিংকটি আর কাজ করছে না। সাইন ইন পাতা থেকে “পাসওয়ার্ড ভুলে গেছেন?” চেপে নতুন লিংক নিন।
            </Text>
            <Pressable
              accessibilityRole="button"
              className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
              onPress={() => router.replace("/")}
            >
              <Text className="font-semibold text-primary-foreground">সাইন ইন পাতায় যান</Text>
            </Pressable>
          </View>
        ) : null}
        {ready === "ok" && done ? (
          <View className="mt-inset gap-item">
            <Text className="text-muted-foreground">পাসওয়ার্ড বদলানো হয়েছে। আপনি এখন সাইন ইন অবস্থায় আছেন।</Text>
            <Pressable
              accessibilityRole="button"
              className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
              onPress={() => router.replace("/")}
            >
              <Text className="font-semibold text-primary-foreground">অ্যাপে যান</Text>
            </Pressable>
          </View>
        ) : null}
        {ready === "ok" && !done ? (
          <View className="mt-inset gap-item">
            <Text className="text-muted-foreground">কমপক্ষে ৮ অক্ষরের নতুন পাসওয়ার্ড দিন।</Text>
            <Input
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
              placeholder="নতুন পাসওয়ার্ড"
              accessibilityLabel="নতুন পাসওয়ার্ড"
            />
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
                <Text className="font-semibold text-primary-foreground">পাসওয়ার্ড সংরক্ষণ করুন</Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
