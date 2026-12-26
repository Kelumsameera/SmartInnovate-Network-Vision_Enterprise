// Regression checks for reading availability, device coverage and alert summaries.
// Run from the repository root: node --test apps/web/telemetry.test.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  age,
  alertSummary,
  coverage,
  feedGuidance,
  feedLabel,
  feedState,
  stale,
  unassessedLabel,
  type Coverage,
  type Feed,
} from "./telemetry.ts";

const NOW = 1_800_000_000_000;
const adapter = (At: number, over: object = {}) => ({
  Name: "eth0",
  MAC: "00:11:22:33:44:55",
  Up: true,
  Addresses: [],
  Measured: true,
  Rx: 1000,
  Tx: 2000,
  At,
  ...over,
});

test("freshness boundary matches the six second rule", () => {
  assert.equal(stale(NOW - 6000, NOW), false);
  assert.equal(stale(NOW - 6001, NOW), true);
  assert.equal(stale(NOW + 1, NOW), true, "future readings are not fresh");
});

test("no reading at all is waiting, not stale and not live", () => {
  assert.deepEqual(feedState([], NOW, false, false), {
    state: "waiting",
    publisher: true,
  });
  assert.equal(feedState([], NOW, false, true).publisher, false);
});

test("a failing request with nothing held is failed", () => {
  assert.equal(feedState([], NOW, true, false).state, "failed");
  assert.equal(feedState([adapter(NOW - 60000)], NOW, true, false).state, "failed");
});

test("old readings are stale and keep their time", () => {
  const f = feedState([adapter(NOW - 60000), adapter(NOW - 90000)], NOW, false, false);
  assert.equal(f.state, "stale");
  assert.equal(f.last, NOW - 60000);
});

test("one fresh reading is live, even after an earlier request failure", () => {
  const items = [adapter(NOW - 60000), adapter(NOW - 1000, { Name: "eth1" })];
  assert.equal(feedState(items, NOW, false, false).state, "live");
  assert.equal(feedState(items, NOW, true, false).state, "live");
});

test("browser and desktop explain different sources", () => {
  const waiting = (publisher: boolean): Feed => ({ state: "waiting", publisher });
  assert.equal(feedLabel(waiting(true)), "Waiting for publisher");
  assert.equal(feedLabel(waiting(false)), "Waiting for adapter samples");
  assert.match(feedGuidance(waiting(true)), /publisher.*agent token/);
  assert.equal(feedGuidance({ state: "live", publisher: true }), "");
  assert.match(feedGuidance({ state: "stale", publisher: true }), /\{age\}/);
  assert.notEqual(
    feedLabel({ state: "stale", publisher: true }),
    feedLabel(waiting(true)),
    "stale and waiting must read differently",
  );
});

test("age is compact and never negative", () => {
  assert.equal(age(-5), "0 s");
  assert.equal(age(45_000), "45 s");
  assert.equal(age(5 * 60_000), "5 min");
  assert.equal(age(3 * 3600_000), "3 h");
  assert.equal(age(3 * 86400_000), "3 d");
});

test("coverage separates unmonitored, stale and silent devices", () => {
  const devices = ["a", "b", "c", "d", "e", "f"].map((ID) => ({ ID }));
  const nodes = new Map<string, { status: string; detail: string; reason?: string }>([
    ["a", { status: "online", detail: "" }],
    ["b", { status: "offline", detail: "" }],
    ["c", { status: "unknown", detail: "", reason: "unmonitored" }],
    ["d", { status: "unknown", detail: "", reason: "stale" }],
    ["e", { status: "unknown", detail: "", reason: "silent" }],
    // "f" has no state and counts as unmonitored.
  ]);
  const c = coverage({ Devices: devices } as never, { nodes, links: new Map() } as never);
  assert.deepEqual(c, { total: 6, assessed: 2, unmonitored: 2, stale: 1, silent: 1 });
});

const cover = (total: number, assessed: number): Coverage => ({
  total,
  assessed,
  unmonitored: total - assessed,
  stale: 0,
  silent: 0,
});

test("zero alerts with nothing assessed is not shown as zero", () => {
  const s = alertSummary(0, cover(4, 0));
  assert.equal(s.badge, "–");
  assert.equal(s.assessed, false);
  assert.match(s.note, /Not assessed/);
});

test("zero alerts with partial coverage names the unassessed devices", () => {
  const s = alertSummary(0, cover(4, 1));
  assert.equal(s.badge, "0");
  assert.match(s.note, /\{n\} are not assessed/);
});

test("full coverage keeps an accurate zero", () => {
  const s = alertSummary(0, cover(3, 3));
  assert.equal(s.badge, "0");
  assert.equal(s.assessed, true);
  assert.match(s.note, /Every documented device/);
});

test("real alerts are counted even when nothing else is assessed", () => {
  assert.equal(alertSummary(2, cover(4, 0)).badge, "2");
  assert.equal(alertSummary(2, cover(4, 4)).note, "");
});

test("every new message has a Sinhala translation", () => {
  const locale = readFileSync(new URL("./locale.ts", import.meta.url), "utf8");
  const has = (key: string) =>
    locale.includes(JSON.stringify(key) + ":") || locale.includes(`\n  ${key}:`);
  const keys = new Set<string>(Object.values(unassessedLabel));
  for (const state of ["live", "stale", "waiting", "failed"] as const)
    for (const publisher of [true, false]) {
      keys.add(feedLabel({ state, publisher }));
      keys.add(feedGuidance({ state, publisher }));
    }
  for (const [n, c] of [
    [0, cover(0, 0)],
    [0, cover(4, 0)],
    [0, cover(4, 1)],
    [0, cover(3, 3)],
    [2, cover(4, 1)],
  ] as const)
    keys.add(alertSummary(n, c).note);
  keys.delete("");
  const missing = [...keys].filter((k) => !has(k));
  assert.deepEqual(missing, []);
});
