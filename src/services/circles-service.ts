import { request } from "./api-client";
export type Circle = {
  id: number;
  name: string;
  description?: string;
  isAdmin?: boolean;
  isModerator?: boolean;
};
export type CircleSubject = { id: string; displayName: string };
export type CirclePage<T> = {
  data: T[];
  pagination: { hasNextPage?: boolean; totalPages?: number };
};
export function enabledCircles(value: unknown) {
  const data = value as any;
  return data?.version === 1 && data?.navigation?.myCircles === true;
}
export function sharedCircle(value: unknown) {
  const data = value as any;
  return (
    data?.version === 1 &&
    data?.access === "member" &&
    data?.capabilities?.sharedResources === true
  );
}
export function circleId(value: unknown): string | undefined {
  return typeof value === "string" &&
    /^[1-9]\d*$/.test(value) &&
    Number.isSafeInteger(Number(value))
    ? value
    : undefined;
}
export const CirclesService = {
  async capabilities(token: string, id?: string) {
    try {
      const result = await request<any>(
        id ? `/capabilities/circles/${id}` : "/capabilities",
        { token },
      );
      return result?.version === 1 ? result : null;
    } catch (error: any) {
      if (error.status === 404) return null;
      throw error;
    }
  },
  list: (token: string, page = 1) =>
    request<CirclePage<Circle>>(`/circles?page=${page}&limit=20`, { token }),
  detail: (token: string, id: string) =>
    request<Circle>(`/circles/${id}`, { token }),
  subjects: (token: string, id: string) =>
    request<CirclePage<CircleSubject>>(
      `/pilot/circles/${id}/subjects?limit=100`,
      { token },
    ),
  threads: (token: string, id: string) =>
    request<CirclePage<{ id: number; title: string }>>(
      `/circles/${id}/questions?limit=3`,
      { token },
    ),
  join: (token: string, id: string) =>
    request(`/pilot/circles/${id}/join`, { method: "POST", token }),
};
