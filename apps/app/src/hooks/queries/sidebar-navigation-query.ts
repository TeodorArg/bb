import { queryOptions, useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { useThreadListNavigationPreference } from "@/components/sidebar/threadListProvider";
import { PERSONAL_PROJECT_ID, type ThreadListEntry } from "@bb/domain";
import {
  DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT,
  type SidebarBootstrapResponse,
} from "@bb/server-contract";
import { listSidebarNavigationThreads } from "@/hooks/cache-owners/query-cache";
import { apiClient } from "@/lib/api-server";
import { request, requestOptions } from "@/lib/api";
import {
  useEnvironmentListRealtimeSubscription,
  useHostListRealtimeSubscription,
  useProjectListRealtimeSubscription,
  useThreadListRealtimeSubscription,
} from "@/hooks/useRealtimeSubscription";
import type { QueryOptions } from "./query-helpers";
import { useSystemConfig } from "./system-queries";
import {
  compactSidebarNavigationQueryKey,
  sidebarNavigationMetadataQueryKey,
  sidebarNavigationQueryKey,
} from "./query-keys";
import { REALTIME_OWNED_STATIC_CACHE_QUERY_POLICY } from "./query-policies";
import {
  readCachedSidebarBootstrap,
  readCachedCompactSidebarBootstrap,
  writeCachedCompactSidebarBootstrap,
  writeCachedSidebarBootstrap,
} from "@/lib/sidebar-bootstrap-cache";

function fetchSidebarNavigation(
  signal?: AbortSignal,
  view: SidebarNavigationOptions["view"] = "full",
  limit = DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT,
): Promise<SidebarBootstrapResponse> {
  return request<SidebarBootstrapResponse>(
    apiClient["sidebar-bootstrap"].$get(
      view !== "full"
        ? {
            query: {
              view,
              ...(view === "metadata" ||
              limit === DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT
                ? {}
                : { limit: String(limit) }),
              ...(typeof window !== "undefined" &&
              window.bbDesktop?.setAttentionThreads !== undefined
                ? { attention: "ids" }
                : {}),
            },
          }
        : undefined,
      requestOptions(signal),
    ),
  );
}

interface SidebarNavigationOptions extends QueryOptions {
  view?: "full" | "compact" | "metadata";
  limit?: number;
}

export function useSidebarNavigation(options?: SidebarNavigationOptions) {
  const requested = options?.enabled ?? true;
  const metadata = options?.view === "metadata";
  const wantsCompact = !metadata && options?.view !== "full";
  const limit = options?.limit ?? DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT;
  const replayCompact = limit === DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT;
  const config = useSystemConfig({ enabled: requested && wantsCompact });
  const waitingForExperiment = wantsCompact && config.isPending;
  const compact =
    wantsCompact && config.data?.experiments.sidebarPagination === true;
  const enabled = requested && !waitingForExperiment;
  useEnvironmentListRealtimeSubscription({ enabled });
  useHostListRealtimeSubscription({ enabled });
  useProjectListRealtimeSubscription({ enabled });
  useThreadListRealtimeSubscription({ enabled });

  return useQuery<SidebarBootstrapResponse>({
    queryKey: metadata
      ? sidebarNavigationMetadataQueryKey()
      : compact || waitingForExperiment
        ? compactSidebarNavigationQueryKey(limit)
        : sidebarNavigationQueryKey(),
    queryFn: async ({ signal }) => {
      const view = metadata ? "metadata" : compact ? "compact" : "full";
      const response = await fetchSidebarNavigation(signal, view, limit);
      if (view === "full") writeCachedSidebarBootstrap(response);
      else if (view === "compact" && replayCompact)
        writeCachedCompactSidebarBootstrap(response);
      return response;
    },
    enabled,
    ...REALTIME_OWNED_STATIC_CACHE_QUERY_POLICY,
    placeholderData: () => {
      if (!requested || waitingForExperiment || metadata) return undefined;
      if (!compact) return readCachedSidebarBootstrap() ?? undefined;
      return replayCompact
        ? (readCachedCompactSidebarBootstrap() ?? undefined)
        : undefined;
    },
  });
}

export function useProjectDisplayName(
  projectId: string | undefined,
): string | undefined {
  const { waitingForThreadList, metadataOnly } =
    useThreadListNavigationPreference();
  const { data } = useSidebarNavigation({
    enabled: Boolean(projectId) && !waitingForThreadList,
    view: metadataOnly ? "metadata" : undefined,
  });
  if (!data || !projectId) {
    return undefined;
  }
  if (projectId === PERSONAL_PROJECT_ID) {
    return data.personalProject.name;
  }
  return data.projects.find((project) => project.id === projectId)?.name;
}

export interface SidebarNavigationThreadSelection<T> {
  data: T | undefined;
  isBootstrapPending: boolean;
}

export function sidebarNavigationThreadSelectionQueryOptions<T>(
  selectFromNavigation: (navigation: SidebarBootstrapResponse) => T,
) {
  return queryOptions<SidebarBootstrapResponse, Error, T>({
    queryKey: sidebarNavigationQueryKey(),
    queryFn: ({ signal }) => fetchSidebarNavigation(signal),
    ...REALTIME_OWNED_STATIC_CACHE_QUERY_POLICY,
    enabled: false,
    select: selectFromNavigation,
  });
}

export function toSidebarNavigationThreadSelection<T>(result: {
  data: T | undefined;
  isFetching: boolean;
}): SidebarNavigationThreadSelection<T> {
  const data = result.data;
  return {
    data,
    isBootstrapPending: data === undefined && result.isFetching,
  };
}

export function useSidebarNavigationThreadSelection<T>(
  select: (threads: ThreadListEntry[]) => T,
): SidebarNavigationThreadSelection<T> {
  const selectFromNavigation = useCallback(
    (navigation: SidebarBootstrapResponse) =>
      select(listSidebarNavigationThreads(navigation)),
    [select],
  );
  return toSidebarNavigationThreadSelection(
    useQuery(
      sidebarNavigationThreadSelectionQueryOptions(selectFromNavigation),
    ),
  );
}
