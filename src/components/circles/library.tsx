import { useState } from "react";
import { Modal, ScrollView, View, Linking } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import {
  NativeLibraryApi,
  resetLibraryCourse,
  type NativeLibraryFilters,
  type NativeLibraryPaper,
} from "@/services/catalogue-library";
import { NativeFrequency } from "./papers";
import { Document } from "./document";
export function NativeLibrary({
  token,
  userId,
}: {
  token: string;
  userId: string | number;
}) {
  const [filters, setFilters] = useState<NativeLibraryFilters>({}),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<string>();
  const list = useQuery({
    queryKey: ["circles-pilot", userId, "library", filters, page],
    queryFn: () => NativeLibraryApi.list(token, filters, page),
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  return (
    <View className="gap-3">
      <Text className="text-xl">Library</Text>
      {(
        [
          ["institution", "Exam authority"],
          ["course", "Course"],
          ["semester", "Semester"],
          ["subject", "Subject"],
          ["exam", "Exam"],
          ["syllabus", "Syllabus version"],
          ["year", "Year"],
        ] as const
      ).map(([key, label]) => (
        <Input
          key={key}
          label={label}
          value={String(filters[key] ?? "")}
          maxLength={200}
          keyboardType={key === "year" ? "number-pad" : "default"}
          onChangeText={(value) => {
            setFilters(
              key === "course"
                ? resetLibraryCourse(filters, value)
                : {
                    ...filters,
                    [key]: value
                      ? key === "year"
                        ? Number(value)
                        : value
                      : undefined,
                  },
            );
            setPage(1);
            setSelected(undefined);
          }}
        />
      ))}
      {list.isFetching && <Text>Loading library…</Text>}
      {list.isError ? (
        <>
          <Text>Library unavailable or offline.</Text>
          <Button onPress={() => void list.refetch()}>
            <Text>Retry library</Text>
          </Button>
        </>
      ) : (
        list.data && (
          <>
            <Text>
              {list.data.analysedCoverage} hosted papers analysed. External
              links do not enter analysis totals.
            </Text>
            {!list.data.data.length && (
              <Text>
                No published papers match. My papers remains available.
              </Text>
            )}
            {list.data.data.map((p) => (
              <Button
                variant="outline"
                key={p.id}
                onPress={() => setSelected(p.id)}
              >
                <Text>
                  {p.title} · {p.syllabus} · {p.year} ·{" "}
                  {p.mode === "LINK_ONLY"
                    ? "External source"
                    : "Protected original"}
                </Text>
              </Button>
            ))}
          </>
        )
      )}
      <Button disabled={page === 1} onPress={() => setPage((n) => n - 1)}>
        <Text>Previous</Text>
      </Button>
      <Button
        disabled={!list.data?.pagination.hasNextPage}
        onPress={() => setPage((n) => n + 1)}
      >
        <Text>Next</Text>
      </Button>
      {selected && (
        <NativeLibraryDetail
          token={token}
          userId={userId}
          id={selected}
          close={() => setSelected(undefined)}
        />
      )}
    </View>
  );
}
function NativeLibraryDetail({
  token,
  userId,
  id,
  close,
}: {
  token: string;
  userId: string | number;
  id: string;
  close: () => void;
}) {
  const paper = useQuery({
    queryKey: ["circles-pilot", userId, "library-paper", id],
    queryFn: () => NativeLibraryApi.get(token, id),
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  return (
    <Modal visible onRequestClose={close}>
      <ScrollView
        className="flex-1 bg-background p-4"
        contentContainerClassName="gap-3 pb-12"
      >
        {paper.isPending && <Text>Loading source…</Text>}
        {paper.isError ? (
          <>
            <Text>Paper unavailable or withdrawn.</Text>
            <Button onPress={() => void paper.refetch()}>
              <Text>Retry source</Text>
            </Button>
          </>
        ) : (
          paper.data && (
            <LibraryOriginal token={token} userId={userId} paper={paper.data} />
          )
        )}
        <Button onPress={close}>
          <Text>Back to library</Text>
        </Button>
      </ScrollView>
    </Modal>
  );
}
function LibraryOriginal({
  paper,
  token,
  userId,
}: {
  paper: NativeLibraryPaper;
  token: string;
  userId: string | number;
}) {
  const [original, setOriginal] = useState(false),
    [evidence, setEvidence] = useState<string>();
  return (
    <View className="gap-3">
      <Text className="text-xl">{paper.title}</Text>
      <Text>
        {paper.institution} · {paper.course} · {paper.exam} · {paper.syllabus} ·{" "}
        {paper.year} · {paper.session}
      </Text>
      {paper.mode === "LINK_ONLY" ? (
        <>
          <Text>External source: opens a separate website.</Text>
          {paper.sourceUrl && (
            <Button
              variant="outline"
              onPress={() => void Linking.openURL(paper.sourceUrl!)}
            >
              <Text>Open approved external source</Text>
            </Button>
          )}
        </>
      ) : (
        <>
          <Button onPress={() => setOriginal(true)}>
            <Text>Read protected original PDF</Text>
          </Button>
          {paper.questions?.map((q) => (
            <Text key={q.id}>
              {q.number}. {q.text}
              {q.marks === undefined ? "" : ` (${q.marks} marks)`}
            </Text>
          ))}
          <NativeFrequency
            token={token}
            userId={userId}
            initial={{
              source: "catalogue",
              subjectId: paper.subject,
              institution: paper.institution,
              course: paper.course,
              semester: paper.semester ?? undefined,
              exam: paper.exam,
              syllabus: paper.syllabus,
              session: paper.session,
            }}
            open={(e) => setEvidence(e.paperId)}
          />
        </>
      )}
      {original && (
        <Document
          source="catalogue"
          circle="catalogue"
          file={{
            id: paper.id,
            title: paper.title,
            kind: "PYQ",
            version: paper.revision,
            uploadedByName: "Platform catalogue",
            createdAt: paper.createdAt,
          }}
          token={token}
          close={() => setOriginal(false)}
        />
      )}
      {evidence && (
        <NativeLibraryDetail
          token={token}
          userId={userId}
          id={evidence}
          close={() => setEvidence(undefined)}
        />
      )}
    </View>
  );
}
