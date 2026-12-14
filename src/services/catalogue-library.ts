import { request } from "./api-client";
import type { CirclePage } from "./circles-service";
export type NativeLibraryFilters = {
  institution?: string;
  course?: string;
  semester?: string;
  subject?: string;
  exam?: string;
  syllabus?: string;
  year?: number;
};
export type NativeLibraryPaper = {
  id: string;
  title: string;
  institution: string;
  course: string;
  semester: string | null;
  subject: string;
  exam: string;
  syllabus: string;
  year: number;
  session: string;
  revision: number;
  createdAt: string;
  mode: "LINK_ONLY" | "HOSTED";
  sourceUrl?: string;
  analysed: boolean;
  questions?: { id: string; number: string; text: string; marks?: number }[];
};
export function resetLibraryCourse(
  filters: NativeLibraryFilters,
  course: string,
) {
  return { institution: filters.institution, course: course || undefined };
}
export const NativeLibraryApi = {
  list: (token: string, filters: NativeLibraryFilters, page: number) => {
    const q = new URLSearchParams({ page: String(page), limit: "20" });
    for (const [key, value] of Object.entries(filters))
      if (value !== undefined && value !== "") q.set(key, String(value));
    return request<
      CirclePage<NativeLibraryPaper> & { analysedCoverage: number }
    >(`/pilot/catalogue?${q}`, { token });
  },
  get: (token: string, id: string) =>
    request<NativeLibraryPaper>(`/pilot/catalogue/${id}`, { token }),
};
