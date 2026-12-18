import { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { pendingCircle } from "@/lib/circle-invitation";
import { CirclesService, circleId } from "@/services/circles-service";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
export default function JoinCircle() {
  const id = circleId(useLocalSearchParams().circle),
    { token, user } = useAuth(),
    router = useRouter();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id && (!token || !user?.isEmailVerified)) void pendingCircle(id);
  }, [id, token, user?.isEmailVerified]);
  const cancel = async () => {
    await pendingCircle(null);
    router.replace("/(tabs)/circles");
  };
  if (!id)
    return <Text>Invalid invitation. Ask your moderator for a new link.</Text>;
  return (
    <View className="flex-1 bg-background p-4 gap-4">
      <Text className="text-xl">Join Circle</Text>
      <Text>Confirm joining the Circle invitation for this account.</Text>
      {!token ? (
        <Button onPress={() => router.push("/sign-in")}>
          <Text>Sign in to continue</Text>
        </Button>
      ) : !user?.isEmailVerified ? (
        <Button
          onPress={() =>
            router.push({
              pathname: "/verify-email",
              params: { email: user?.email },
            })
          }
        >
          <Text>Verify email to continue</Text>
        </Button>
      ) : (
        <Button
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            setError("");
            try {
              await CirclesService.join(token, id);
              await pendingCircle(null);
              router.replace(`/circles/${id}` as any);
            } catch (e: any) {
              setError(
                e.status === 409
                  ? "This Circle is full. Ask the moderator for help."
                  : "Invitation unavailable for this account. Check your connection or ask for a new invitation.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <Text>{busy ? "Joining…" : "Confirm join"}</Text>
        </Button>
      )}
      {!!error && <Text accessibilityRole="alert">{error}</Text>}
      <Button variant="outline" disabled={busy} onPress={() => void cancel()}>
        <Text>Cancel</Text>
      </Button>
    </View>
  );
}
