import { NativePracticeEntry } from "./practice";
import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import {
  PaperDiscovery,
  type PaperSelection,
  type NativeEvidence,
} from "@/services/paper-discovery";
import { Document } from "./document";
export function NativePapers({
  token,
  circle,
  subject,
  userId,
}: {
  token: string;
  circle: string;
  subject: string;
  userId: string | number;
}) {
  const [page, setPage] = useState(1),
    [selected, setSelected] = useState<string>();
  const papers = useQuery({
    queryKey: ["circles-pilot", userId, circle, "papers", subject, page],
    queryFn: () => PaperDiscovery.list(token, circle, subject, page),
    gcTime: 0,
    retry: false,
    staleTime: 0,
  });
  return (
    <View className="gap-3">
      <Text className="font-semibold">Papers</Text>
      {papers.isPending && <Text>Loading papers…</Text>}
      {papers.isError && (
        <>
          <Text>Paper access or connection unavailable.</Text>
          <Button onPress={() => void papers.refetch()}>
            <Text>Retry papers</Text>
          </Button>
        </>
      )}
      {!papers.isError && papers.data?.data.length === 0 && (
        <Text>No published papers in this subject.</Text>
      )}
      {!papers.isError &&
        papers.data?.data.map((p) => (
          <View
            key={p.resourceId}
            className="border border-border rounded-lg p-3 gap-2"
          >
            <Text>
              {p.resource.title} · {p.year} · {p.session}
            </Text>
            <Button variant="outline" onPress={() => setSelected(p.resourceId)}>
              <Text>Read questions and original</Text>
            </Button>
          </View>
        ))}
      <View className="flex-row gap-2">
        <Button disabled={page === 1} onPress={() => setPage((n) => n - 1)}>
          <Text>Previous</Text>
        </Button>
        <Button
          disabled={!papers.data?.pagination.hasNextPage}
          onPress={() => setPage((n) => n + 1)}
        >
          <Text>Next</Text>
        </Button>
      </View>
      {subject && (
        <NativeFrequency
          key={`${circle}:${subject}`}
          token={token}
          userId={userId}
          initial={{
            source: "circle",
            circleId: Number(circle),
            subjectId: subject,
            exam: papers.data?.data[0]?.exam ?? "",
            syllabus: papers.data?.data[0]?.syllabus ?? "",
          }}
          open={(e) => setSelected(e.paperId)}
        />
      )}
      {selected && (
        <NativePaperDetail
          token={token}
          userId={userId}
          circle={circle}
          id={selected}
          close={() => setSelected(undefined)}
        />
      )}
    </View>
  );
}
export function NativePaperDetail({
  token,
  userId,
  circle,
  id,
  close,
}: {
  token: string;
  userId: string | number;
  circle: string;
  id: string;
  close: () => void;
}) {
  const [original, setOriginal] = useState(false);
  const paper = useQuery({
    queryKey: ["circles-pilot", userId, circle, "paper", id],
    queryFn: () => PaperDiscovery.get(token, circle, id),
    gcTime: 0,
    retry: false,
    staleTime: 0,
  });
  return (
    <Modal visible onRequestClose={close}>
      <ScrollView
        className="flex-1 bg-background p-4"
        contentContainerClassName="gap-3 pb-12"
      >
        <Text className="font-semibold">
          {!paper.isError ? paper.data?.resource.title : "Paper unavailable"}
        </Text>
        {paper.isPending && <Text>Loading paper…</Text>}
        {paper.isError ? (
          <Button onPress={() => void paper.refetch()}>
            <Text>Retry paper access</Text>
          </Button>
        ) : (
          paper.data && (
            <>
              <Text>
                {paper.data.year} · {paper.data.session} · {paper.data.exam} ·{" "}
                {paper.data.syllabus}
              </Text>
              {paper.data.questions.map((q) => (
                <Text key={q.id}>
                  {q.number}. {q.text}
                  {q.marks === undefined ? "" : ` (${q.marks} marks)`}
                </Text>
              ))}
              <Button onPress={() => setOriginal(true)}>
                <Text>Read protected original PDF</Text>
              </Button>
              {original && (
                <Document
                  circle={circle}
                  file={paper.data.resource}
                  token={token}
                  close={() => setOriginal(false)}
                />
              )}
            </>
          )
        )}
        <Button variant="outline" onPress={close}>
          <Text>Back to papers and evidence</Text>
        </Button>
      </ScrollView>
    </Modal>
  );
}
export function NativeFrequency({
  token,
  userId,
  initial,
  open,
}: {
  token: string;
  userId: string | number;
  initial: PaperSelection;
  open?: (e: NativeEvidence) => void;
}) {
  const [selection, setSelection] = useState(initial),
    router = useRouter();
  const result = useQuery({
    queryKey: [
      "circles-pilot",
      userId,
      selection.circleId ?? "personal",
      "frequency",
      selection,
    ],
    queryFn: () => PaperDiscovery.frequency(token, selection),
    enabled: !!selection.exam && !!selection.syllabus,
    gcTime: 0,
    retry: false,
    staleTime: 0,
  });
  const evidence = (e: NativeEvidence, i: number) => (
    <Button
      key={`${e.paperId}:${i}`}
      variant="outline"
      onPress={() =>
        open ? open(e) : router.push(`/exam-materials/${e.paperId}` as any)
      }
    >
      <Text>
        {e.year} · {e.session} · {e.title}
        {e.question ? ` · ${e.question.number}` : ""}
      </Text>
    </Button>
  );
  return (
    <View className="gap-3">
      <Text className="font-semibold">Observed past-paper evidence</Text>
      {(["exam", "syllabus", "session", "fromYear", "toYear"] as const).map(
        (key) => (
          <Input
            key={key}
            label={
              {
                exam: "Exam",
                syllabus: "Syllabus version",
                session: "Session",
                fromYear: "From year",
                toYear: "To year",
              }[key]
            }
            value={String(selection[key] ?? "")}
            keyboardType={key.endsWith("Year") ? "number-pad" : "default"}
            maxLength={120}
            onChangeText={(value) =>
              setSelection({
                ...selection,
                [key]: key.endsWith("Year")
                  ? value
                    ? Number(value)
                    : undefined
                  : value,
              })
            }
          />
        ),
      )}
      {(!selection.exam || !selection.syllabus) && (
        <Text>Select exam and syllabus before viewing evidence.</Text>
      )}
      {result.isFetching && <Text>Loading evidence…</Text>}
      {result.isError ? (
        <>
          <Text>Analysis unavailable or failed. Check access and filters.</Text>
          <Button onPress={() => void result.refetch()}>
            <Text>Retry evidence</Text>
          </Button>
        </>
      ) : (
        result.data && (
          <>
            <Text>
              {result.data.denominator} distinct analysed papers.{" "}
              {result.data.explanation}
            </Text>
            {result.data.limitedEvidence && (
              <Text>Limited evidence: fewer than two analysed papers.</Text>
            )}
            <Text>
              Excluded papers:{" "}
              {Object.values(result.data.excluded).reduce(
                (sum, n) => sum + n,
                0,
              )}
            </Text>
            {result.data.denominator === 0 && (
              <Text>No analysed papers match this selection.</Text>
            )}
            {result.data.topics.map((topic) => (
              <View key={topic.name} className="gap-2">
                <Text>
                  {topic.name}: {topic.hits}/{result.data.denominator} (
                  {topic.percentage}%)
                </Text>
                {topic.evidence.map(evidence)}
                {selection.source !== "personal" && topic.evidence[0] && (
                  <NativePracticeEntry
                    input={{
                      source: selection.source,
                      id: topic.evidence[0].paperId,
                      circleId: selection.circleId,
                      topic: topic.name,
                    }}
                  />
                )}
              </View>
            ))}
            <Text>Exact repeated questions</Text>
            {result.data.exactRepeats.length === 0 && (
              <Text>No exact repeats.</Text>
            )}
            {result.data.exactRepeats.map((repeat) => (
              <View key={repeat.normalized}>
                <Text>
                  {repeat.evidence[0]?.question?.text} · {repeat.paperCount}{" "}
                  papers
                </Text>
                {repeat.evidence.map(evidence)}
              </View>
            ))}
          </>
        )
      )}
    </View>
  );
}
