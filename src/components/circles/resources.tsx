import { useCallback, useEffect, useState } from "react";
import { AppState, Modal, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Pdf from "react-native-pdf";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  CirclesService,
  type CirclePage,
  sharedCircle,
} from "@/services/circles-service";
import { request } from "@/services/api-client";
import {
  clearCircleDocuments,
  openCircleDocument,
} from "@/services/circle-document";
export type CircleResource = {
  id: string;
  title: string;
  kind: "HANDOUT" | "FACULTY_NOTE";
  version: number;
  uploadedByName: string;
  createdAt: string;
};
export function CircleResources({ id }: { id: string }) {
  const { user, token } = useAuth();
  return token && user ? (
    <Resources
      key={`${user.id}:${id}`}
      id={id}
      token={token}
      userId={user.id}
    />
  ) : null;
}
function Resources({
  id,
  token,
  userId,
}: {
  id: string;
  token: string;
  userId: string | number;
}) {
  const client = useQueryClient();
  const [subject, setSubject] = useState(""),
    [kind, setKind] = useState(""),
    [page, setPage] = useState(1),
    [active, setActive] = useState(false),
    [reading, setReading] = useState<CircleResource>();
  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      void clearCircleDocuments().then(() => {
        if (mounted) setActive(true);
      });
      const sub = AppState.addEventListener("change", (state) => {
        setReading(undefined);
        setActive(state === "active");
        if (state === "active")
          void client.invalidateQueries({
            queryKey: ["circles-pilot", userId, id],
          });
      });
      return () => {
        mounted = false;
        setActive(false);
        setReading(undefined);
        sub.remove();
        client.removeQueries({ queryKey: ["circles-pilot", userId, id] });
      };
    }, [id, userId, client]),
  );
  const caps = useQuery({
    queryKey: ["circles-pilot", userId, id, "resource-access"],
    queryFn: () => CirclesService.capabilities(token, id),
    enabled: active,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  const allowed =
    active && sharedCircle(caps.data) && !caps.isFetching && !caps.isError;
  const subjects = useQuery({
    queryKey: ["circles-pilot", userId, id, "subjects"],
    queryFn: () => CirclesService.subjects(token, id),
    enabled: allowed,
    gcTime: 0,
    retry: false,
  });
  const files = useQuery({
    queryKey: ["circles-pilot", userId, id, "resources", subject, kind, page],
    queryFn: () =>
      request<CirclePage<CircleResource>>(
        `/pilot/circles/${id}/resources?page=${page}&limit=20${subject ? `&subjectLinkId=${subject}` : ""}${kind ? `&kind=${kind}` : ""}`,
        { token },
      ),
    enabled: allowed,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  useEffect(() => {
    setReading(undefined);
  }, [subject, kind, allowed]);
  if (!allowed) return <Text>Checking resource access…</Text>;
  return (
    <View className="gap-3">
      <Text className="font-semibold">Resources</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button
          variant="outline"
          onPress={() => {
            setSubject("");
            setPage(1);
          }}
        >
          <Text>All subjects</Text>
        </Button>
        {subjects.data?.data.map((s) => (
          <Button
            key={s.id}
            variant={subject === s.id ? "default" : "outline"}
            onPress={() => {
              setSubject(s.id);
              setPage(1);
            }}
          >
            <Text>{s.displayName}</Text>
          </Button>
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {[
          ["", "All types"],
          ["HANDOUT", "Handouts"],
          ["FACULTY_NOTE", "Faculty notes"],
        ].map(([value, label]) => (
          <Button
            key={value}
            variant={kind === value ? "default" : "outline"}
            onPress={() => {
              setKind(value);
              setPage(1);
            }}
          >
            <Text>{label}</Text>
          </Button>
        ))}
      </View>
      {files.isPending && <Text>Loading resources…</Text>}
      {(files.isError || subjects.isError) && (
        <>
          <Text>Resources unavailable.</Text>
          <Button
            onPress={() => {
              void caps.refetch();
              void files.refetch();
              void subjects.refetch();
            }}
          >
            <Text>Retry</Text>
          </Button>
        </>
      )}
      {files.data?.data.length === 0 && (
        <Text>No shared resources in this subject.</Text>
      )}
      {!files.isError &&
        files.data?.data
          .filter(
            (file) => file.kind === "HANDOUT" || file.kind === "FACULTY_NOTE",
          )
          .map((file) => (
            <View
              key={file.id}
              className="border border-border rounded-lg p-3 gap-2"
            >
              <Text>{file.title}</Text>
              <Text>
                {file.kind === "HANDOUT" ? "Handout" : "Faculty notes"} ·{" "}
                {file.uploadedByName} ·{" "}
                {new Date(file.createdAt).toLocaleDateString()}
              </Text>
              <Button variant="outline" onPress={() => setReading(file)}>
                <Text>Read original</Text>
              </Button>
            </View>
          ))}
      <View className="flex-row gap-2">
        <Button disabled={page === 1} onPress={() => setPage((p) => p - 1)}>
          <Text>Previous</Text>
        </Button>
        <Button
          disabled={!files.data?.pagination.hasNextPage}
          onPress={() => setPage((p) => p + 1)}
        >
          <Text>Next</Text>
        </Button>
      </View>
      {reading && (
        <Document
          key={reading.id}
          circle={id}
          file={reading}
          token={token}
          close={() => setReading(undefined)}
        />
      )}
    </View>
  );
}
function Document({
  circle,
  file,
  token,
  close,
}: {
  circle: string;
  file: CircleResource;
  token: string;
  close: () => void;
}) {
  const [path, setPath] = useState<string>(),
    [error, setError] = useState(false),
    [progress, setProgress] = useState(0),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setPath(undefined);
    setError(false);
    const download = openCircleDocument(
      token,
      circle,
      file.id,
      file.version,
      setProgress,
    );
    void download.ready
      .then((value) => {
        if (active) setPath(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      void download.close();
    };
  }, [token, circle, file.id, file.version, retry]);
  return (
    <Modal visible onRequestClose={close}>
      <View className="flex-1 bg-background p-4 gap-3">
        <Text>
          {file.title} · {file.uploadedByName}
        </Text>
        {error ? (
          <>
            <Text>Document unavailable. Access may have changed.</Text>
            <Button onPress={() => setRetry((n) => n + 1)}>
              <Text>Retry</Text>
            </Button>
          </>
        ) : path ? (
          <Pdf
            source={{ uri: `file://${path}`, cache: false }}
            trustAllCerts={false}
            style={{ flex: 1 }}
            onError={() => {
              setPath(undefined);
              setError(true);
            }}
          />
        ) : (
          <Text>Loading original… {Math.round(progress * 100)}%</Text>
        )}
        <Button onPress={close}>
          <Text>Close document</Text>
        </Button>
      </View>
    </Modal>
  );
}
