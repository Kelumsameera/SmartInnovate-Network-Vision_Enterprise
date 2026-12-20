import { test, expect } from "vitest";
import { state, flow, impact, type Adapter, type Plan } from "./model";
test("freshness overrides last known rate", () => {
  const a = { Up: true, At: 100, Measured: true } as Adapter;
  expect(state(a, 120)).toBe("Measured");
  expect(state(a, 6200)).toBe("Stale");
  expect(state({ ...a, Measured: false }, 110)).toBe("Unknown");
  expect(flow(0)).toBe(0);
  expect(flow(1e15)).toBe(9);
});
test("failure study respects alternate path and excludes isolated nodes", () => {
  const p = {
    Devices: ["a", "b", "c", "d"].map((ID) => ({ ID })),
    Cables: [
      { From: "a", To: "b" },
      { From: "b", To: "c" },
      { From: "c", To: "a" },
    ],
  } as Plan;
  expect(impact(p, "a", "b").map((x) => x.ID)).toEqual(["b"]);
  p.Cables.pop();
  expect(impact(p, "a", "b").map((x) => x.ID)).toEqual(["b", "c"]);
});
