import type { GraphProvider } from "@get-bb/plugin-sdk/internal/graph-runtime";
import type { Client } from "@get-bb/plugin";
import type { AutomationArchiveGuard as Contract } from "@get-bb/plugin/bb-only";
import { ApiError } from "../../errors.js";

export interface AutomationArchiveGuard {
  connect(
    provider: GraphProvider | undefined,
    pluginId: string | undefined,
  ): void;
  protectedTargets(ids: string[]): Set<string>;
}

export function createAutomationArchiveGuard(): AutomationArchiveGuard {
  let guard: Client<typeof Contract> | undefined;
  return {
    connect(provider, pluginId) {
      guard = undefined;
      if (!provider || pluginId !== "automations") return;
      const lifetime = new AbortController();
      guard = provider.client({
        plugin: "bb",
        signal: lifetime.signal,
        order: "",
        live: () => true,
        invoke: async (_label, run) => run(),
      }) as Client<typeof Contract>;
    },
    protectedTargets(ids) {
      if (!guard)
        throw new ApiError(
          503,
          "not_configured",
          "Automation archive protection is unavailable",
        );
      const targets: unknown = guard.protectedTargets(ids);
      const requested = new Set(ids);
      if (
        !Array.isArray(targets) ||
        targets.some(
          (id: unknown) => typeof id !== "string" || !requested.has(id),
        )
      )
        throw new Error(
          "Automation archive protection returned an invalid result",
        );
      return new Set(targets);
    },
  };
}
