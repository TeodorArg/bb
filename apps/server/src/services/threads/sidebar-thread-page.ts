import { listSidebarThreadPage } from "@bb/db";
import {
  DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT,
  MAX_SIDEBAR_THREAD_PAGE_LIMIT,
  type SidebarThreadPageQuery,
} from "@bb/server-contract";
import { z } from "zod";
import { ApiError } from "../../errors.js";
import type { AppDeps } from "../../types.js";
import { parseBoundedPositiveOptionalInteger } from "../lib/validation.js";

const cursorSchema = z.object({
  inactive: z.union([z.literal(0), z.literal(1)]),
  attentionAt: z.number().int(),
  createdAt: z.number().int(),
  id: z.string().min(1),
  layout: z.literal("flat").optional(),
  projectId: z.string().min(1).optional(),
  sectionId: z.string().nullable().optional(),
});

function decodeCursor(
  value: string | undefined,
  scope: Pick<
    z.infer<typeof cursorSchema>,
    "layout" | "projectId" | "sectionId"
  >,
) {
  if (value === undefined) return null;
  try {
    const result = cursorSchema.parse(
      JSON.parse(Buffer.from(value, "base64url").toString("utf8")),
    );
    if (
      result.layout === scope.layout &&
      result.projectId === scope.projectId &&
      result.sectionId === scope.sectionId &&
      (result.layout !== "flat" || result.attentionAt === 0)
    ) {
      return result;
    }
  } catch {}
  throw new ApiError(400, "invalid_request", "Invalid sidebar page cursor");
}

export function readSidebarThreadPage(
  deps: Pick<AppDeps, "db">,
  query: SidebarThreadPageQuery,
) {
  if (query.sectionId !== undefined && query.unsectioned === "true") {
    throw new ApiError(
      400,
      "invalid_request",
      "sectionId and unsectioned cannot be used together",
    );
  }
  if (
    query.layout === "flat" &&
    (query.sectionId !== undefined || query.unsectioned)
  ) {
    throw new ApiError(
      400,
      "invalid_request",
      "sectionId and unsectioned are unavailable in the flat layout",
    );
  }
  if (query.projectId !== undefined && query.layout !== "flat") {
    throw new ApiError(
      400,
      "invalid_request",
      "projectId requires the flat layout",
    );
  }
  const sectionId = query.unsectioned === "true" ? null : query.sectionId;
  const scope = { layout: query.layout, projectId: query.projectId, sectionId };
  const { threads, nextCursor } = listSidebarThreadPage(deps.db, {
    cursor: decodeCursor(query.cursor, scope),
    limit: parseBoundedPositiveOptionalInteger({
      name: "limit",
      value: query.limit,
      defaultValue: DEFAULT_SIDEBAR_THREAD_PAGE_LIMIT,
      max: MAX_SIDEBAR_THREAD_PAGE_LIMIT,
    }),
    ...(query.layout === "flat"
      ? { layout: query.layout, projectId: query.projectId }
      : { sectionId }),
  });
  return {
    rows: threads,
    nextCursor:
      nextCursor === null
        ? null
        : Buffer.from(JSON.stringify({ ...nextCursor, ...scope })).toString(
            "base64url",
          ),
  };
}
