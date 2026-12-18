import { useEffect, useState } from "react";
import { pendingCircle } from "@/lib/circle-invitation";
import { APP_COLORS } from "@/constants/colors";
import { WelcomeScreen } from "@/components/onboarding";
import { useAuth } from "@/lib/auth";
import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";

export default function IndexScreen() {
  const { isLoading, token } = useAuth();
  const [pending, setPending] = useState<string>(), [checking, setChecking] = useState(true);
  useEffect(() => { let active = true; void pendingCircle().then(id => { if (active) { setPending(id); setChecking(false); } }).catch(() => { if (active) setChecking(false); }); return () => { active = false; }; }, [token]);

  if (isLoading || checking) {
    return (
      <View className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator size="large" color={APP_COLORS.primary} />
      </View>
    );
  }

  if (token && pending) return <Redirect href={`/circles/join?circle=${pending}` as any} />;

  if (token) {
    return <Redirect href="/(tabs)" />;
  }

  return <WelcomeScreen />;
}
