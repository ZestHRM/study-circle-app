import { request } from "./api-client";
export type NativePracticeInput = {
  source: "circle" | "catalogue";
  id: string;
  circleId?: number;
  topic?: string;
};
export type NativePracticeAnswer = { questionId: string; option: number };
export type NativePracticeAttempt = {
  id: string;
  setId: string;
  state: string;
  score?: number;
  total?: number;
  answers: NativePracticeAnswer[];
  questions: {
    id: string;
    text: string;
    options: string[];
    correctIndex?: number;
    explanation?: string;
  }[];
};
export const NativePracticeApi = {
  eligibility: (token: string, input: NativePracticeInput) =>
    request<{
      state: "allowed" | "locked" | "unavailable";
      processingAllowed: boolean;
    }>("/pilot/practice/eligibility", { method: "POST", token, body: input }),
  prepare: (token: string, input: NativePracticeInput) =>
    request<{ id: string; state: string }>("/pilot/practice/sets", {
      method: "POST",
      token,
      body: input,
    }),
  status: (token: string, id: string) =>
    request<{ id: string; state: string }>(`/pilot/practice/sets/${id}`, {
      token,
    }),
  start: (token: string, id: string) =>
    request<NativePracticeAttempt>(`/pilot/practice/sets/${id}/attempts`, {
      method: "POST",
      token,
    }),
  read: (token: string, id: string) =>
    request<NativePracticeAttempt>(`/pilot/practice/attempts/${id}`, { token }),
  answer: (token: string, id: string, answers: NativePracticeAnswer[]) =>
    request<NativePracticeAttempt>(`/pilot/practice/attempts/${id}/answers`, {
      method: "PUT",
      token,
      body: { answers },
    }),
  submit: (token: string, id: string, answers: NativePracticeAnswer[]) =>
    request<NativePracticeAttempt>(`/pilot/practice/attempts/${id}/submit`, {
      method: "POST",
      token,
      body: { answers },
    }),
};
