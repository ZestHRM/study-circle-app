import { request } from "./api-client";
import type { CirclePage } from "./circles-service";
export function examPreparationEnabled(value: unknown, circle = false) {
  const data = value as any;
  return (
    data?.version === 1 &&
    data?.capabilities?.examAnalysis === true &&
    (!circle ||
      (data.access === "member" && data.capabilities.sharedResources === true))
  );
}
export type PaperSelection = {
  source: "personal" | "circle" | "catalogue";
  institution?: string;
  course?: string;
  semester?: string;
  subjectId: string;
  circleId?: number;
  exam: string;
  syllabus: string;
  session?: string;
  fromYear?: number;
  toYear?: number;
};
export function paperFrequencyParams(selection: PaperSelection) {
  const query = new URLSearchParams();
  for (const key of [
    "institution",
    "course",
    "semester",
    "source",
    "subjectId",
    "exam",
    "syllabus",
    "session",
    "fromYear",
    "toYear",
  ] as const) {
    const value = selection[key];
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  if (selection.source === "circle" && selection.circleId)
    query.set("circleId", String(selection.circleId));
  return query.toString();
}
export type NativePaper = {
  resourceId: string;
  revision: number;
  exam: string;
  syllabus: string;
  session: string;
  year: number;
  parseState: string;
  questions: { id: string; number: string; text: string; marks?: number }[];
  resource: {
    id: string;
    title: string;
    kind: "PYQ";
    version: number;
    uploadedByName: string;
    createdAt: string;
  };
};
export type NativeEvidence = {
  paperId: string;
  year: number;
  session: string;
  title: string;
  question?: { id: string; number: string; text: string };
  questions?: { id: string; number: string; text: string }[];
};
export type NativeFrequency = {
  denominator: number;
  limitedEvidence: boolean;
  explanation: string;
  excluded: Record<string, number>;
  topics: {
    name: string;
    hits: number;
    percentage: number;
    evidence: NativeEvidence[];
  }[];
  exactRepeats: {
    normalized: string;
    paperCount: number;
    evidence: NativeEvidence[];
  }[];
};
export const PaperDiscovery = {
  personal: (token: string, page: number) =>
    request<
      CirclePage<{
        id: string;
        title: string;
        subjectId: number;
        year: number | null;
        examName?: string;
        session?: string;
        syllabusVersion?: string;
      }>
    >(`/exam-papers?page=${page}&limit=20`, { token }),
  list: (token: string, circle: string, subject: string, page: number) =>
    request<CirclePage<NativePaper>>(
      `/pilot/circles/${circle}/papers?drafts=false&limit=20&page=${page}${subject ? `&subjectLinkId=${encodeURIComponent(subject)}` : ""}`,
      { token },
    ),
  get: (token: string, circle: string, id: string) =>
    request<NativePaper>(`/pilot/circles/${circle}/papers/${id}`, { token }),
  frequency: (token: string, selection: PaperSelection) =>
    request<NativeFrequency>(
      `/pilot/exam-preparation?${paperFrequencyParams(selection)}`,
      { token },
    ),
};
