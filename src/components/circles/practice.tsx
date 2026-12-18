import { useCallback, useEffect, useState } from "react";
import { AppState, Modal, ScrollView, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { CirclesService } from "@/services/circles-service";
import {
  NativePracticeApi,
  type NativePracticeInput,
  type NativePracticeAnswer,
} from "@/services/shared-practice";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { QuestionOptions } from "@/components/quizzes/start-quiz-sheet/question-options";
import { QuizSolutionBox } from "@/components/quizzes/start-quiz-sheet/quiz-solution-box";
import { QuizProgressHeader } from "@/components/quizzes/start-quiz-sheet/quiz-progress-header";
export function NativePracticeEntry({ input }: { input: NativePracticeInput }) {
  const { token, user } = useAuth();
  return token && user ? (
    <Entry
      key={`${user.id}:${JSON.stringify(input)}`}
      token={token}
      userId={user.id}
      input={input}
    />
  ) : null;
}
function Entry({
  token,
  userId,
  input,
}: {
  token: string;
  userId: string | number;
  input: NativePracticeInput;
}) {
  const [open, setOpen] = useState(false);
  const caps = useQuery({
    queryKey: [
      "circles-pilot",
      userId,
      input.circleId ?? "account",
      "practice-capabilities",
    ],
    queryFn: () =>
      CirclesService.capabilities(
        token,
        input.source === "circle" ? String(input.circleId) : undefined,
      ),
    gcTime: 0,
    retry: false,
    staleTime: 0,
  });
  useFocusEffect(
    useCallback(() => {
      void caps.refetch();
      const sub = AppState.addEventListener("change", (state) => {
        if (state !== "active") setOpen(false);
        else void caps.refetch();
      });
      return () => {
        setOpen(false);
        sub.remove();
      };
    }, [userId, input.circleId]),
  );
  if (
    (caps.data as any)?.capabilities?.paidPractice !== true ||
    caps.isError ||
    caps.isFetching
  )
    return null;
  return (
    <>
      <Button variant="outline" onPress={() => setOpen(true)}>
        <Text>Practice privately</Text>
      </Button>
      {open && (
        <PracticeSheet
          token={token}
          userId={userId}
          input={input}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}
function PracticeSheet({
  token,
  userId,
  input,
  close,
}: {
  token: string;
  userId: string | number;
  input: NativePracticeInput;
  close: () => void;
}) {
  const router = useRouter(),
    client = useQueryClient(),
    [setId, setSetId] = useState<string>(),
    [attemptId, setAttemptId] = useState<string>(),
    [answers, setAnswers] = useState<NativePracticeAnswer[]>([]);
  const policy = useQuery({
    queryKey: [
      "circles-pilot",
      userId,
      input.circleId ?? "account",
      "practice-policy",
      input,
    ],
    queryFn: () => NativePracticeApi.eligibility(token, input),
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  const status = useQuery({
    queryKey: [
      "circles-pilot",
      userId,
      input.circleId ?? "account",
      "practice-set",
      setId,
    ],
    queryFn: () => NativePracticeApi.status(token, setId!),
    enabled: !!setId && policy.data?.state === "allowed",
    gcTime: 0,
    retry: false,
    staleTime: 0,
    refetchInterval: (q) =>
      ["PENDING", "PROCESSING"].includes(q.state.data?.state ?? "")
        ? 2000
        : false,
  });
  const key = [
    "circles-pilot",
    userId,
    input.circleId ?? "account",
    "practice-attempt",
    attemptId,
  ];
  const attempt = useQuery({
    queryKey: key,
    queryFn: () => NativePracticeApi.read(token, attemptId!),
    enabled: !!attemptId && policy.data?.state === "allowed",
    gcTime: 0,
    retry: false,
    staleTime: 0,
  });
  useEffect(() => {
    if (attempt.data) setAnswers(attempt.data.answers);
  }, [attempt.data]);
  const clearPrivate = () => {
    setAttemptId(undefined);
    setAnswers([]);
    client.removeQueries({ queryKey: key });
    void policy.refetch();
    if (setId) void status.refetch();
  };
  const prepare = useMutation({
      gcTime: 0,
      mutationFn: () => NativePracticeApi.prepare(token, input),
      onSuccess: (s) => setSetId(s.id),
    }),
    start = useMutation({
      gcTime: 0,
      mutationFn: () => NativePracticeApi.start(token, setId!),
      onError: clearPrivate,
      onSuccess: (a) => setAttemptId(a.id),
    }),
    save = useMutation({
      gcTime: 0,
      scope: { id: attemptId ?? "none" },
      mutationFn: (a: NativePracticeAnswer[]) =>
        NativePracticeApi.answer(token, attemptId!, a),
      onError: clearPrivate,
      onSuccess: (a) => client.setQueryData(key, a),
    }),
    submit = useMutation({
      gcTime: 0,
      scope: { id: attemptId ?? "none" },
      mutationFn: () => NativePracticeApi.submit(token, attemptId!, answers),
      onError: clearPrivate,
      onSuccess: (a) => client.setQueryData(key, a),
    });
  const error = prepare.error ?? start.error ?? save.error ?? submit.error;
  return (
    <Modal visible onRequestClose={close}>
      <ScrollView
        className="flex-1 bg-background p-4"
        contentContainerClassName="gap-4 pb-12"
      >
        <Text className="text-xl font-semibold">My private practice</Text>
        {policy.isFetching || policy.isPending ? (
          <Text>Checking eligibility…</Text>
        ) : policy.isError ? (
          <>
            <Text>Practice unavailable or offline.</Text>
            <Button onPress={() => void policy.refetch()}>
              <Text>Retry access</Text>
            </Button>
          </>
        ) : !policy.data?.processingAllowed ||
          policy.data.state === "unavailable" ? (
          <Text>Processing is disabled for this source.</Text>
        ) : policy.data.state === "locked" ? (
          <>
            <Text>
              Shared practice requires an active Gold or Platinum plan. Original
              access stays free.
            </Text>
            <Button
              onPress={() => {
                close();
                router.push("/subscriptions");
              }}
            >
              <Text>View existing subscriptions</Text>
            </Button>
            <Button variant="outline" onPress={() => void policy.refetch()}>
              <Text>Refresh after checkout</Text>
            </Button>
          </>
        ) : (
          <>
            {!setId && (
              <Button
                disabled={prepare.isPending}
                onPress={() => prepare.mutate()}
              >
                <Text>Prepare practice</Text>
              </Button>
            )}
            {status.isError ? (
              <Text>
                Source or subscription access changed. Reopen practice to
                refresh.
              </Text>
            ) : status.data?.state === "READY" ? (
              <>
                <Button
                  disabled={start.isPending}
                  onPress={() => start.mutate()}
                >
                  <Text>Start or resume my attempt</Text>
                </Button>
                {attempt.isFetching && <Text>Loading saved attempt…</Text>}
                {attempt.isError ? (
                  <Text>Attempt unavailable. Reopen to check access.</Text>
                ) : (
                  attempt.data &&
                  !attempt.isFetching && (
                    <>
                      <QuizProgressHeader
                        progressPercent={Math.round(
                          (answers.length * 100) /
                            attempt.data.questions.length,
                        )}
                        isPending={save.isPending}
                        isSaved={!save.isError}
                      />
                      {attempt.data.state === "COMPLETE" ? (
                        <>
                          <Text>
                            Your score: {attempt.data.score}/
                            {attempt.data.total}
                          </Text>
                          {attempt.data.questions.map((q) => (
                            <View key={q.id}>
                              <Text>{q.text}</Text>
                              <QuizSolutionBox
                                answer={q.options[q.correctIndex!]}
                                explanation={q.explanation}
                              />
                            </View>
                          ))}
                        </>
                      ) : (
                        <>
                          {attempt.data.questions.map((q) => (
                            <View key={q.id} className="gap-2">
                              <Text>{q.text}</Text>
                              <QuestionOptions
                                type="MULTIPLE_CHOICE"
                                options={q.options}
                                value={
                                  q.options[
                                    answers.find((a) => a.questionId === q.id)
                                      ?.option ?? -1
                                  ] ?? ""
                                }
                                onChange={(value) => {
                                  const option = q.options.indexOf(value);
                                  if (option < 0) return;
                                  setAnswers((old) => [
                                    ...old.filter((a) => a.questionId !== q.id),
                                    { questionId: q.id, option },
                                  ]);
                                  save.mutate([{ questionId: q.id, option }]);
                                }}
                              />
                            </View>
                          ))}
                          <Button
                            disabled={
                              save.isPending ||
                              submit.isPending ||
                              answers.length !== attempt.data.questions.length
                            }
                            onPress={() => submit.mutate()}
                          >
                            <Text>Submit my answers</Text>
                          </Button>
                        </>
                      )}
                    </>
                  )
                )}
              </>
            ) : status.data?.state === "FAILED" ? (
              <Button onPress={() => prepare.mutate()}>
                <Text>Retry generation</Text>
              </Button>
            ) : (
              setId && (
                <Text>Generation {status.data?.state ?? "pending"}…</Text>
              )
            )}
          </>
        )}
        {error && <Text accessibilityRole="alert">{error.message}</Text>}
        <Button variant="outline" onPress={close}>
          <Text>Close practice and continue reading</Text>
        </Button>
      </ScrollView>
    </Modal>
  );
}
