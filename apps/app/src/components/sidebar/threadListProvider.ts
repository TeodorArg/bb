import { useAtomValue } from "jotai";
import {
  createPickPreferenceAtom,
  createRememberedAutomatic,
  PLUGIN_ONLY_RULE,
  useExclusiveResolution,
  type ExclusiveResolution,
} from "@/lib/plugin-replacement-preference";
import {
  usePluginSlotKind,
  type PluginThreadListSlot,
} from "@/lib/plugin-slots";
import { useRememberSurfaceProvider } from "@/lib/plugin-surface-providers";

export const threadListProviderAtom = createPickPreferenceAtom(
  "sidebar.threadListProvider",
);

const rememberedThreadList = createRememberedAutomatic(
  "bb.thread-list-resolved",
);

function useResolvedThreadListReplacement(): ExclusiveResolution<PluginThreadListSlot> {
  const threadLists = usePluginSlotKind("threadLists");
  const preference = useAtomValue(threadListProviderAtom);
  return useExclusiveResolution(
    threadLists,
    preference,
    PLUGIN_ONLY_RULE,
    rememberedThreadList,
  );
}

export function useThreadListNavigationPreference() {
  const resolved = useResolvedThreadListReplacement();
  return {
    waitingForThreadList: resolved.kind === "loading",
    metadataOnly:
      resolved.kind === "plugin" &&
      resolved.registration.experimental_pagedThreads === true,
  };
}

export function useThreadListReplacement(): ExclusiveResolution<PluginThreadListSlot> {
  const resolved = useResolvedThreadListReplacement();
  useRememberSurfaceProvider(
    "thread-list",
    resolved.kind === "plugin" ? resolved.registration.pluginId : null,
  );
  return resolved;
}
