// Classifies where readings stand so the dashboard never shows an empty or zero
// value as if it were a measurement. Runtime-import free, so node:test can load it.
import type { Adapter, Plan } from "./model";
import type { Evaluation } from "./status";

/** A reading older than this, or from the future, is stale. */
export const FRESH_MS = 6000;
export function stale(at: number, now: number) {
  return now - at > FRESH_MS || now < at;
}

/**
 * live: at least one fresh reading.
 * stale: readings exist but none is fresh (publisher stopped, unreachable or clock skew).
 * waiting: no reading has ever arrived for this site (no publisher configured or running).
 * failed: the readings request itself fails and nothing fresh is held.
 */
export type FeedState = "live" | "stale" | "waiting" | "failed";
export interface Feed {
  state: FeedState;
  /** Browser readings come from a publisher agent, desktop readings from this computer. */
  publisher: boolean;
  /** Newest reading time, when any reading exists. */
  last?: number;
}
export function feedState(
  items: readonly Adapter[],
  now: number,
  failed: boolean,
  desktop: boolean,
): Feed {
  const publisher = !desktop;
  if (!items.length) return { state: failed ? "failed" : "waiting", publisher };
  const last = Math.max(...items.map((a) => a.At));
  if (items.some((a) => !stale(a.At, now)))
    return { state: "live", publisher, last };
  return { state: failed ? "failed" : "stale", publisher, last };
}

/** Short status label, an English key for t(). */
export function feedLabel(f: Feed) {
  switch (f.state) {
    case "live":
      return "Live";
    case "failed":
      return "Readings unavailable";
    case "waiting":
      return f.publisher ? "Waiting for publisher" : "Waiting for adapter samples";
    case "stale":
      return f.publisher ? "Publisher readings stale" : "Adapter samples stale";
  }
}

/** Actionable explanation, an English key for t() with an {age} placeholder. */
export function feedGuidance(f: Feed) {
  switch (f.state) {
    case "live":
      return "";
    case "failed":
      return f.publisher
        ? "Readings could not be loaded from the server. Retrying automatically."
        : "Reading this computer's adapters failed. Retrying automatically.";
    case "waiting":
      return f.publisher
        ? "No publisher reading has reached this server for this site. Run the SmartInnovate publisher on an authorised computer with an agent token for this site (README, Agents)."
        : "Waiting for this computer's adapter counters.";
    case "stale":
      return f.publisher
        ? "The last publisher reading arrived {age} ago. Check that the publisher is still running, can reach this server and has the correct clock."
        : "The last adapter sample was taken {age} ago. Sampling has paused; restart the app if it does not resume.";
  }
}

/** Language-neutral elapsed time, for example "45 s" or "3 h". */
export function age(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 120) return s + " s";
  if (s < 7200) return Math.floor(s / 60) + " min";
  if (s < 172800) return Math.floor(s / 3600) + " h";
  return Math.floor(s / 86400) + " d";
}

/**
 * Why a device has no status.
 * unmonitored: nothing links it to a reading (no bound adapter, no SNMPv3 port, or Proposed).
 * stale: its readings exist but are old.
 * silent: it is linked to an adapter that is absent from the current readings.
 */
export type Unassessed = "unmonitored" | "stale" | "silent";
export const unassessedLabel: Record<Unassessed, string> = {
  unmonitored: "Not monitored",
  stale: "Reading stale",
  silent: "Not reporting",
};

export interface Coverage {
  total: number;
  assessed: number;
  unmonitored: number;
  stale: number;
  silent: number;
}
export function coverage(p: Pick<Plan, "Devices">, e: Evaluation): Coverage {
  const c: Coverage = {
    total: p.Devices.length,
    assessed: 0,
    unmonitored: 0,
    stale: 0,
    silent: 0,
  };
  for (const d of p.Devices) {
    const s = e.nodes.get(d.ID);
    if (s && s.status !== "unknown") c.assessed++;
    else c[s?.reason ?? "unmonitored"]++;
  }
  return c;
}

export interface AlertSummary {
  /** Badge text. "–" means nothing could be assessed, never "no problems". */
  badge: string;
  assessed: boolean;
  /** English key for t() with {a}, {n} and {t} placeholders, or "". */
  note: string;
}
export function alertSummary(count: number, c: Coverage): AlertSummary {
  const unassessed = c.total - c.assessed;
  if (!c.total)
    return {
      badge: String(count),
      assessed: true,
      note: count ? "" : "No devices documented. Add them in Inventory.",
    };
  if (!c.assessed)
    return {
      badge: count ? String(count) : "–",
      assessed: false,
      note: "Not assessed: no documented device has a fresh reading.",
    };
  if (count)
    return {
      badge: String(count),
      assessed: true,
      note: unassessed ? "{n} of {t} devices are not assessed." : "",
    };
  return {
    badge: "0",
    assessed: true,
    note: unassessed
      ? "No alerts among {a} assessed devices. {n} are not assessed."
      : "No alerts. Every documented device has a fresh reading.",
  };
}
