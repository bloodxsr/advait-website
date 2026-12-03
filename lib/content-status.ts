export type ModeratedContentStatus = "approved" | "pending" | "rejected" | "all";

const CONTENT_STATUSES = new Set<ModeratedContentStatus>([
  "approved",
  "pending",
  "rejected",
  "all",
]);

export function parseContentStatus(value: string | null): ModeratedContentStatus | null {
  const status = value || "approved";
  return CONTENT_STATUSES.has(status as ModeratedContentStatus)
    ? (status as ModeratedContentStatus)
    : null;
}

export function contentStatusRequiresAdmin(status: ModeratedContentStatus): boolean {
  return status !== "approved";
}
