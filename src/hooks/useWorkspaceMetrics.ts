"use client";

import { useQuery } from "@tanstack/react-query";
import { ProjectService } from "@/lib/api-client";

export interface WorkspaceMetrics {
  total: number;
  published: number;
  drafts: number;
  featured: number;
  lastUpdatedAt: string;
}

export function useWorkspaceMetrics(): {
  metrics: WorkspaceMetrics;
  isLoading: boolean;
  error: string | null;
} {
  const { data, isLoading, error } = useQuery({
    queryKey: ["projects", "workspace-metrics"],
    queryFn: async () => {
      const result = await ProjectService.getMetrics();
      if (result.error || !result.data)
        throw new Error(
          result.error || "Project statistics could not be loaded.",
        );
      return result.data;
    },
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const lastUpdatedAt = data?.lastUpdatedAt
    ? new Date(data.lastUpdatedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  return {
    metrics: {
      total: data?.total ?? 0,
      published: data?.published ?? 0,
      drafts: data?.drafts ?? 0,
      featured: data?.featured ?? 0,
      lastUpdatedAt,
    },
    isLoading,
    error: error?.message ?? null,
  };
}
