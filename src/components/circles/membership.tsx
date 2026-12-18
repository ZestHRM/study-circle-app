import { useState, useCallback } from "react";
import { View, ScrollView, AppState } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { ComingSoonView } from "@/components/ui/coming-soon-view";
import {
  CirclesService,
  enabledCircles,
  sharedCircle,
} from "@/services/circles-service";

export function CircleMembership({
  id,
  children,
}: {
  id?: string;
  children?: React.ReactNode;
}) {
  const { user, token } = useAuth(),
    router = useRouter(),
    client = useQueryClient();
  const [page, setPage] = useState(1),
    [active, setActive] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setActive(true);
      void client.invalidateQueries({ queryKey: ["circles-pilot", user?.id] });
      const sub = AppState.addEventListener("change", (state) => {
        setActive(state === "active");
        if (state === "active")
          void client.invalidateQueries({
            queryKey: ["circles-pilot", user?.id],
          });
      });
      return () => {
        setActive(false);
        sub.remove();
        client.removeQueries({ queryKey: ["circles-pilot", user?.id] });
      };
    }, [user?.id, client]),
  );
  const caps = useQuery({
    queryKey: ["circles-pilot", user?.id, id, "capabilities"],
    queryFn: () => CirclesService.capabilities(token!, id),
    enabled: !!token && !!user?.isEmailVerified && active,
    gcTime: 0,
    retry: false,
  });
  const enabled = id ? sharedCircle(caps.data) : enabledCircles(caps.data);
  const data = useQuery({
    queryKey: ["circles-pilot", user?.id, id, "membership", page],
    queryFn: async () =>
      id
        ? {
            circle: await CirclesService.detail(token!, id),
            subjects: await CirclesService.subjects(token!, id),
            threads: await CirclesService.threads(token!, id),
          }
        : { list: await CirclesService.list(token!, page) },
    enabled: !!token && active && enabled,
    gcTime: 0,
    retry: false,
  });
  if (!active) return null;
  if (!token || !user?.isEmailVerified)
    return <Text>Sign in with a verified account to view Circles.</Text>;
  if (caps.isPending || caps.isFetching) return <Text>Loading Circles…</Text>;
  if (caps.isError || data.isError)
    return (
      <View className="p-4 gap-3">
        <Text>Circle unavailable. Check your connection or invitation.</Text>
        <Button
          onPress={() => {
            void caps.refetch();
            void data.refetch();
          }}
        >
          <Text>Retry</Text>
        </Button>
      </View>
    );
  if (!enabled)
    return (
      <ComingSoonView
        title="Study Circles"
        subtitle="Circles are not enabled for this account or this Circle is unavailable."
        badgeText="CIRCLES"
        iconName="users"
      />
    );
  const web = async (path: string) => {
    await WebBrowser.openBrowserAsync(
      `${process.env.EXPO_PUBLIC_WEB_URL || "https://usestudycircle.ai"}${path}`,
    );
  };
  return (
    <ScrollView
      className="flex-1 bg-background p-4"
      contentContainerClassName="gap-4 pb-10"
    >
      <Text className="text-xl font-semibold">
        {data.data?.circle?.name ?? "My Circles"}
      </Text>
      {data.isPending && <Text>Loading…</Text>}
      {data.data?.list?.data.length === 0 && (
        <Text>No Circles yet. Open an invitation from your moderator.</Text>
      )}
      {data.data?.list?.data.map((circle) => (
        <Button
          key={circle.id}
          variant="outline"
          onPress={() => router.push(`/circles/${circle.id}` as any)}
        >
          <Text>{circle.name}</Text>
        </Button>
      ))}
      {data.data?.list && (
        <View className="flex-row gap-2">
          <Button disabled={page === 1} onPress={() => setPage((n) => n - 1)}>
            <Text>Previous</Text>
          </Button>
          <Button
            disabled={!data.data.list.pagination.hasNextPage}
            onPress={() => setPage((n) => n + 1)}
          >
            <Text>Next</Text>
          </Button>
        </View>
      )}
      {id && (
        <>
          <Text>{data.data?.circle?.description}</Text>
          <Text className="font-semibold">Subjects</Text>
          {data.data?.subjects?.data.length === 0 && (
            <Text>No subjects yet.</Text>
          )}
          {data.data?.subjects?.data.map((subject) => (
            <Text key={subject.id}>{subject.displayName}</Text>
          ))}
          {children}
          <Text className="font-semibold">Recent discussions</Text>
          {data.data?.threads?.data.length === 0 && (
            <Text>No discussions yet.</Text>
          )}
          {data.data?.threads?.data.map((thread) => (
            <Button
              variant="outline"
              key={thread.id}
              onPress={() => void web(`/study-circles/${id}/${thread.id}`)}
            >
              <Text>{thread.title}</Text>
            </Button>
          ))}
          <Text>
            Web discussions and member management require signing in on the web.
          </Text>
          <Button
            variant="outline"
            onPress={() => void web(`/study-circles/${id}?section=discuss`)}
          >
            <Text>Discuss and manage members on web</Text>
          </Button>
        </>
      )}
    </ScrollView>
  );
}
