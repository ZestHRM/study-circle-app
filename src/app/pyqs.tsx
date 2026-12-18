import { NativeLibrary } from "@/components/circles/library";
import { useCallback, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { ComingSoonView } from "@/components/ui/coming-soon-view";
import { CirclesService } from "@/services/circles-service";
import {
  PaperDiscovery,
  examPreparationEnabled,
  type PaperSelection,
} from "@/services/paper-discovery";
import { NativeFrequency } from "@/components/circles/papers";
export default function PyqsScreen() {
  const { user, token } = useAuth();
  return user && token ? (
    <Discovery key={user.id} token={token} userId={user.id} />
  ) : (
    <Text>Sign in to view your papers.</Text>
  );
}
function Discovery({
  token,
  userId,
}: {
  token: string;
  userId: string | number;
}) {
  const [source, setSource] = useState("personal");
  const router = useRouter(),
    client = useQueryClient(),
    [active, setActive] = useState(false),
    [page, setPage] = useState(1),
    [selection, setSelection] = useState<PaperSelection>();
  useFocusEffect(
    useCallback(() => {
      setActive(true);
      void client.invalidateQueries({ queryKey: ["circles-pilot", userId] });
      const sub = AppState.addEventListener("change", (state) => {
        setActive(state === "active");
        if (state === "active")
          void client.invalidateQueries({
            queryKey: ["circles-pilot", userId],
          });
      });
      return () => {
        setActive(false);
        sub.remove();
        client.removeQueries({ queryKey: ["circles-pilot", userId] });
      };
    }, [client, userId]),
  );
  const caps = useQuery({
    queryKey: ["circles-pilot", userId, "pyqs-capabilities"],
    queryFn: () => CirclesService.capabilities(token),
    enabled: active,
    gcTime: 0,
    retry: false,
    staleTime: 0,
  });
  const enabled =
    active &&
    !caps.isFetching &&
    (examPreparationEnabled(caps.data) ||
      (caps.data as any)?.capabilities?.catalogue === true);
  const papers = useQuery({
    queryKey: ["circles-pilot", userId, "my-papers", page],
    queryFn: () => PaperDiscovery.personal(token, page),
    enabled,
    gcTime: 0,
    retry: false,
    staleTime: 0,
  });
  if (!active) return null;
  if (caps.isPending || caps.isFetching)
    return <Text>Checking PYQ access…</Text>;
  if (!enabled)
    return (
      <ComingSoonView
        title="Past Year Questions"
        subtitle="Exam preparation is not enabled for this account."
        badgeText="PYQs"
        iconName="file-text"
      />
    );
  return (
    <ScrollView
      className="flex-1 bg-background p-4"
      contentContainerClassName="gap-3 pb-12"
    >
      <View className="flex-row gap-2">
        <Button variant="outline" onPress={() => setSource("personal")}>
          <Text>My papers</Text>
        </Button>
        {(caps.data as any)?.capabilities?.catalogue === true && (
          <Button variant="outline" onPress={() => setSource("library")}>
            <Text>Library</Text>
          </Button>
        )}
      </View>
      {source === "library" &&
      (caps.data as any)?.capabilities?.catalogue === true ? (
        <NativeLibrary token={token} userId={userId} />
      ) : (
        <>
          <Text className="text-xl font-semibold">My papers</Text>
          <Button onPress={() => router.push("/(tabs)/exam-materials")}>
            <Text>Personal upload and existing Exam Materials</Text>
          </Button>
          <Button
            variant="outline"
            onPress={() => router.push("/(tabs)/circles")}
          >
            <Text>Joined Circles and shared papers</Text>
          </Button>
          {papers.isPending && <Text>Loading papers…</Text>}
          {papers.isError && (
            <>
              <Text>Papers unavailable.</Text>
              <Button onPress={() => void papers.refetch()}>
                <Text>Retry papers</Text>
              </Button>
            </>
          )}
          {!papers.isError && papers.data?.data.length === 0 && (
            <Text>No personal papers yet. Upload from Exam Materials.</Text>
          )}
          {!papers.isError &&
            papers.data?.data.map((p) => (
              <Button
                variant="outline"
                key={p.id}
                onPress={() => router.push(`/exam-materials/${p.id}` as any)}
              >
                <Text>
                  {p.title} · {p.year ?? "Year missing"}
                </Text>
              </Button>
            ))}
          {!papers.isError &&
            papers.data?.data.map((p) => (
              <Button
                variant="outline"
                key={`evidence-${p.id}`}
                onPress={() =>
                  setSelection({
                    source: "personal",
                    subjectId: String(p.subjectId),
                    exam: p.examName ?? "",
                    syllabus: p.syllabusVersion ?? "",
                    session: p.session,
                  })
                }
              >
                <Text>Past-paper evidence for {p.title}</Text>
              </Button>
            ))}
          <Button disabled={page === 1} onPress={() => setPage((n) => n - 1)}>
            <Text>Previous</Text>
          </Button>
          <Button
            disabled={!papers.data?.pagination.hasNextPage}
            onPress={() => setPage((n) => n + 1)}
          >
            <Text>Next</Text>
          </Button>
          {selection && (
            <NativeFrequency
              key={JSON.stringify(selection)}
              token={token}
              userId={userId}
              initial={selection}
            />
          )}
        </>
      )}
    </ScrollView>
  );
}
