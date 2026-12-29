import { useState } from "react";
import * as Linking from "expo-linking";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { supabase } from "@/integrations/supabase/client";

/** Help for staff who cannot sign in: resend the verification email, or email a link to set a new password. */
export function AccountHelp({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run(kind: "verify" | "reset") {
    const address = email.trim().toLowerCase();
    if (!address) return setMessage("আগে উপরে আপনার ইমেইল লিখুন।");
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } =
        kind === "verify"
          ? await supabase.auth.resend({ type: "signup", email: address })
          : await supabase.auth.resetPasswordForEmail(address, { redirectTo: Linking.createURL("reset-password") });
      if (error) throw error;
      setMessage(
        kind === "verify"
          ? "যাচাইয়ের লিংক আবার পাঠানো হয়েছে। ইমেইলের ইনবক্স ও স্প্যাম ফোল্ডার দেখুন।"
          : "নতুন পাসওয়ার্ড দেওয়ার লিংক ইমেইলে পাঠানো হয়েছে। ইনবক্স ও স্প্যাম ফোল্ডার দেখুন।",
      );
    } catch {
      setMessage("ইমেইল পাঠানো যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-inline">
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        className="min-h-[44px] items-center justify-center rounded-control active:bg-secondary"
        onPress={() => void run("reset")}
      >
        <Text className="font-semibold text-primary">পাসওয়ার্ড ভুলে গেছেন?</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        className="min-h-[44px] items-center justify-center rounded-control active:bg-secondary"
        onPress={() => void run("verify")}
      >
        <Text className="font-semibold text-primary">যাচাইয়ের ইমেইল আবার পাঠান</Text>
      </Pressable>
      {message ? <Text className="text-center text-sm text-muted-foreground">{message}</Text> : null}
    </View>
  );
}
