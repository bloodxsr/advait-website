export type EventDisplayStatus = "upcoming" | "live" | "past" | "news";

interface EventStatusInput {
  kind: string;
  status: string;
  startsAt?: string | null;
  endsAt?: string | null;
}

const LIVE_WINDOW_MS = 4 * 60 * 60 * 1000;

export function getEventDisplayStatus(
  event: EventStatusInput,
  now = Date.now()
): EventDisplayStatus {
  if (event.kind === "news") return "news";
  if (event.status === "completed" || event.status === "cancelled") return "past";

  const startsAt = event.startsAt ? new Date(event.startsAt).getTime() : Number.NaN;
  if (Number.isFinite(startsAt) && startsAt > now) return "upcoming";

  const endsAt = event.endsAt ? new Date(event.endsAt).getTime() : Number.NaN;
  if (Number.isFinite(endsAt)) return endsAt > now ? "live" : "past";
  if (Number.isFinite(startsAt) && now - startsAt <= LIVE_WINDOW_MS) return "live";

  return Number.isFinite(startsAt) ? "past" : "upcoming";
}
