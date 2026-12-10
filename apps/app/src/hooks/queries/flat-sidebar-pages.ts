import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT,
  MAX_SIDEBAR_THREAD_PAGE_LIMIT,
} from "@bb/server-contract";
import { useCallback, useMemo, useState } from "react";
import { sdk } from "@/lib/sdk";
import { useThreadListRealtimeSubscription } from "@/hooks/useRealtimeSubscription";
import {
  flatSidebarPagesQueryKey,
  sidebarActiveProjectCountsQueryKey,
} from "./query-keys";
import { REALTIME_OWNED_STATIC_CACHE_QUERY_POLICY } from "./query-policies";

export function useFlatSidebarPages({
  enabled,
  projectId,
  limit = DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT,
}: {
  enabled: boolean;
  projectId: string | undefined;
  limit?: number;
}) {
  const pageSize = Number.isFinite(limit)
    ? Math.min(Math.max(1, Math.floor(limit)), MAX_SIDEBAR_THREAD_PAGE_LIMIT)
    : DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT;
  const firstPageKey = flatSidebarPagesQueryKey(projectId, pageSize);
  const scopeKey = JSON.stringify(firstPageKey);
  useThreadListRealtimeSubscription({ enabled });
  const firstPage = useQuery({
    queryKey: firstPageKey,
    queryFn: ({ signal }) =>
      sdk.threads.sidebarPage({
        layout: "flat",
        projectId,
        limit: pageSize,
        signal,
      }),
    enabled,
    ...REALTIME_OWNED_STATIC_CACHE_QUERY_POLICY,
  });
  const firstCursor = firstPage.data?.nextCursor ?? null;
  const [requestedScope, setRequestedScope] = useState<string | null>(null);
  if (!enabled && requestedScope !== null) setRequestedScope(null);
  const tail = useInfiniteQuery({
    queryKey: [...firstPageKey, firstCursor],
    initialPageParam: firstCursor,
    queryFn: ({ pageParam, signal }) =>
      sdk.threads.sidebarPage({
        layout: "flat",
        projectId,
        limit: pageSize,
        cursor: pageParam ?? undefined,
        signal,
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: (query) =>
      enabled &&
      requestedScope === scopeKey &&
      firstCursor !== null &&
      query.state.data !== undefined,
    ...REALTIME_OWNED_STATIC_CACHE_QUERY_POLICY,
  });
  const fetchTail = tail.fetchNextPage;
  const fetchNextPage = useCallback(async () => {
    if (enabled && firstCursor !== null) {
      setRequestedScope(scopeKey);
      await fetchTail({ cancelRefetch: false });
    }
  }, [enabled, firstCursor, fetchTail, scopeKey, setRequestedScope]);
  const pages = useMemo(
    () =>
      firstPage.data
        ? [
            firstPage.data,
            ...(firstCursor === null ? [] : (tail.data?.pages ?? [])),
          ]
        : undefined,
    [firstPage.data, firstCursor, tail.data],
  );
  return {
    pages,
    fetchNextPage,
    hasNextPage:
      firstCursor !== null && (tail.data === undefined || tail.hasNextPage),
    isLoadingError: firstPage.isLoadingError,
    isFetchingNextPage:
      tail.isFetchingNextPage || (tail.isFetching && tail.data === undefined),
    isFetchNextPageError: tail.isError,
  };
}

export function useSidebarActiveProjectIds(enabled: boolean) {
  return useQuery({
    queryKey: sidebarActiveProjectCountsQueryKey(),
    queryFn: ({ signal }) =>
      sdk.threads.count({ status: "active", groupBy: "project", signal }),
    select: ({ groups }) =>
      groups?.flatMap(({ key, count }) =>
        key !== null && count > 0 ? [key] : [],
      ) ?? [],
    enabled,
    ...REALTIME_OWNED_STATIC_CACHE_QUERY_POLICY,
  });
}
