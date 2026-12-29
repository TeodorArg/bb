import {
  threads,
  threadIdIs,
  type PluginDatabase,
} from "@get-bb/plugin/bb-only/tables";
import { Refusal } from "@get-bb/plugin/server";

export function assertActiveTarget(db: PluginDatabase, threadId: string): void {
  const thread = db
    .select({ archivedAt: threads.archivedAt, deletedAt: threads.deletedAt })
    .from(threads)
    .where(threadIdIs(threadId))
    .get();
  if (!thread || thread.archivedAt !== null || thread.deletedAt !== null)
    throw new Refusal({
      code: "conflict",
      message: "Automation target thread is not active",
    });
}
