import { useAtomValue } from "jotai";
import { useUiPreferences } from "@/hooks/queries/system-queries";
import { usePluginFrontendsSettledOnce } from "@/lib/plugin-frontend-boot-state";
import { hasPendingUiPreferenceWrite } from "@/lib/ui-preferences/ui-preferences-sync";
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
  const frontendsSettled = usePluginFrontendsSettledOnce();
  const localPick = useAtomValue(threadListProviderAtom);
  const { data, isError, isPending } = useUiPreferences();
  const preferenceKey = "sidebar.threadListProvider";
  const persistedPick = data?.preferences[preferenceKey]?.value;
  const pickPending =
    (!isError && isPending === true) ||
    (persistedPick !== undefined &&
      persistedPick !== localPick &&
      !hasPendingUiPreferenceWrite(preferenceKey));
  const metadataOnly =
    resolved.kind === "plugin" &&
    resolved.registration.experimental_pagedThreads === true;
  return {
    waitingForThreadList:
      resolved.kind === "loading" ||
      (!metadataOnly && (!frontendsSettled || pickPending)),
    metadataOnly,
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
