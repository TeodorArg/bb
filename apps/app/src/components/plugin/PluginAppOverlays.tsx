import { memo } from "react";
import {
  usePluginSlotKind,
  type ExperimentalAppOverlaySlot,
} from "@/lib/plugin-slots";
import { PluginSlotMount } from "./PluginSlotMount";

const PluginAppOverlay = memo(function PluginAppOverlay({
  slot,
  skipLegacySidebarThreads,
}: {
  slot: ExperimentalAppOverlaySlot;
  skipLegacySidebarThreads: boolean;
}) {
  const Component = slot.component;
  return (
    <PluginSlotMount
      pluginId={slot.pluginId}
      slotKind="appOverlay"
      slotId={slot.id}
      crashFallback={null}
    >
      <Component
        experimental_skipLegacySidebarThreads={skipLegacySidebarThreads}
      />
    </PluginSlotMount>
  );
});

export function PluginAppOverlays({
  skipLegacySidebarThreads = false,
}: {
  skipLegacySidebarThreads?: boolean;
}) {
  const appOverlays = usePluginSlotKind("appOverlays");
  if (appOverlays.length === 0) return null;

  return (
    <div data-bb-plugin-app-overlays="" className="contents">
      {appOverlays.map((slot) => (
        <PluginAppOverlay
          key={`${slot.pluginId}/${slot.id}/${slot.generation}`}
          slot={slot}
          skipLegacySidebarThreads={skipLegacySidebarThreads}
        />
      ))}
    </div>
  );
}
