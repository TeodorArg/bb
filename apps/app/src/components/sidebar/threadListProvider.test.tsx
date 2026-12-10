// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import type { PropsWithChildren } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { PluginThreadListSlot } from "@/lib/plugin-slots";
import {
  threadListProviderAtom,
  useThreadListNavigationPreference,
} from "./threadListProvider";

const boot = vi.hoisted(() => ({
  slots: [] as PluginThreadListSlot[],
  settled: false,
  prefs: {
    data: undefined as
      | { preferences: { "sidebar.threadListProvider": { value: string } } }
      | undefined,
    isPending: true,
    isError: false,
  },
}));

vi.mock("@/hooks/queries/system-queries", () => ({
  useUiPreferences: () => boot.prefs,
}));

vi.mock("@/lib/plugin-frontend-boot-state", () => ({
  usePluginFrontendsSettledOnce: () => boot.settled,
}));

vi.mock("@/lib/plugin-slots", () => ({
  usePluginSlotKind: () => boot.slots,
  useBbPluginIds: () => new Set(["thread-list"]),
}));

vi.mock("@/lib/ui-preferences/ui-preferences-sync", () => ({
  hasPendingUiPreferenceWrite: () => false,
  registerSyncedUiPreference: () => {},
  scheduleUiPreferenceWrite: () => {},
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  boot.slots = [];
  boot.settled = false;
  boot.prefs = { data: undefined, isPending: true, isError: false };
});

function renderPreference() {
  const store = createStore();
  const wrapper = ({ children }: PropsWithChildren) => (
    <Provider store={store}>{children}</Provider>
  );
  return {
    store,
    ...renderHook(useThreadListNavigationPreference, { wrapper }),
  };
}

it("keeps legacy bootstrap disabled until cold plugin selection settles", () => {
  const { store, result, rerender } = renderPreference();
  expect(result.current).toEqual({
    metadataOnly: false,
    waitingForThreadList: true,
  });

  boot.slots = [
    {
      id: "stock",
      title: "Stock",
      pluginId: "thread-list",
      generation: 1,
      component: () => null,
    },
  ];
  boot.settled = true;
  rerender();
  expect(result.current.waitingForThreadList).toBe(true);

  boot.prefs = {
    data: {
      preferences: {
        "sidebar.threadListProvider": { value: "third-party/paged" },
      },
    },
    isPending: false,
    isError: false,
  };
  rerender();
  expect(result.current.waitingForThreadList).toBe(true);

  act(() => store.set(threadListProviderAtom, "third-party/paged"));
  boot.slots = [
    ...boot.slots,
    {
      id: "paged",
      title: "Paged",
      pluginId: "third-party",
      generation: 1,
      component: () => null,
      experimental_pagedThreads: true,
    },
  ];
  rerender();
  expect(result.current).toEqual({
    metadataOnly: true,
    waitingForThreadList: false,
  });
});

it("allows stock bootstrap after preferences fail and frontends settle", () => {
  const { result, rerender } = renderPreference();
  boot.settled = true;
  boot.prefs = { data: undefined, isError: true, isPending: false };
  rerender();
  expect(result.current).toEqual({
    metadataOnly: false,
    waitingForThreadList: false,
  });
});
