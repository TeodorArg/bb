// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { makeThreadListEntry } from "@bb/test-helpers/domain-fixtures";
import { afterEach, expect, it, vi } from "vitest";
import { sdk } from "@/lib/sdk";
import { createQueryClientTestHarness } from "@/test/queryClientTestHarness";
import { useFlatSidebarPages } from "./flat-sidebar-pages";
import { sidebarNavigationQueryKey } from "./query-keys";

vi.mock("@/hooks/useRealtimeSubscription", () => ({
  useThreadListRealtimeSubscription: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("reads the first project page and waits for an explicit continuation", async () => {
  const projectId = "proj_sidebar";
  const threads = Array.from({ length: 11 }, (_, index) =>
    makeThreadListEntry({ id: `thr_sidebar_${index}`, projectId }),
  );
  const fetchPage = vi
    .spyOn(sdk.threads, "sidebarPage")
    .mockImplementation(
      async (input?: Parameters<typeof sdk.threads.sidebarPage>[0]) =>
        input?.cursor === "more"
          ? { threads: threads.slice(10), nextCursor: null }
          : { threads: threads.slice(0, 10), nextCursor: "more" },
    );
  const { queryClient, wrapper } = createQueryClientTestHarness();
  const { result, rerender } = renderHook(
    ({ enabled }) => useFlatSidebarPages({ enabled, projectId, limit: 10 }),
    { initialProps: { enabled: true }, wrapper },
  );

  await waitFor(() =>
    expect(result.current.pages?.[0]?.threads).toHaveLength(10),
  );
  expect(fetchPage).toHaveBeenCalledTimes(1);
  expect(fetchPage).toHaveBeenCalledWith({
    layout: "flat",
    projectId,
    limit: 10,
    signal: expect.anything(),
  });
  expect(result.current.hasNextPage).toBe(true);

  await act(() => result.current.fetchNextPage());
  await waitFor(() =>
    expect(result.current.pages?.flatMap((page) => page.threads)).toEqual(
      threads,
    ),
  );
  expect(fetchPage).toHaveBeenCalledTimes(2);
  expect(fetchPage).toHaveBeenLastCalledWith({
    layout: "flat",
    projectId,
    limit: 10,
    cursor: "more",
    signal: expect.anything(),
  });
  expect(result.current.hasNextPage).toBe(false);

  await act(() =>
    queryClient.invalidateQueries({ queryKey: sidebarNavigationQueryKey() }),
  );
  await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(4));

  rerender({ enabled: false });
  await act(() =>
    queryClient.invalidateQueries({ queryKey: sidebarNavigationQueryKey() }),
  );
  rerender({ enabled: true });
  await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(5));
  expect(fetchPage).toHaveBeenLastCalledWith({
    layout: "flat",
    projectId,
    limit: 10,
    signal: expect.anything(),
  });
});
