// Floor plan designer logic: palette, placement, editing and cable routing.
// Pure functions over plan records so they can be tested without a browser.
import type { Cable, Device, Point } from "./model";
import type { Snapshot } from "./Operations";
import { classify, type Category } from "./status";

/** Plan coordinate limits, the same as the server's validation. */
export const PLAN = { w: 1000, h: 650 } as const;
/** Tile half-size in plan units at Size 1. */
export const TILE = 16;

export interface PaletteEntry {
  id: string;
  /** English label; translated at render time. */
  label: string;
  /** The Kind written to a new device. classify(kind) gives the icon. */
  kind: string;
}
export const palette: PaletteEntry[] = [
  { id: "router", label: "Router", kind: "Router" },
  { id: "switch", label: "Network switch", kind: "Switch" },
  { id: "server", label: "Server", kind: "Server" },
  { id: "desktop", label: "Desktop computer", kind: "Desktop" },
  { id: "laptop", label: "Laptop", kind: "Laptop" },
  { id: "firewall", label: "Firewall", kind: "Firewall" },
  { id: "wireless", label: "Wireless access point", kind: "Wireless access point" },
  { id: "camera", label: "CCTV camera", kind: "CCTV camera" },
  { id: "printer", label: "Printer", kind: "Printer" },
  { id: "plc", label: "PLC", kind: "PLC" },
  { id: "gateway", label: "Industrial gateway", kind: "Industrial gateway" },
  { id: "iot", label: "IoT device", kind: "IoT device" },
  { id: "rack", label: "Network rack", kind: "Network rack" },
  { id: "ups", label: "UPS unit", kind: "UPS" },
  { id: "device", label: "Generic device", kind: "Device" },
];
export const categoryOf = (e: PaletteEntry): Category => classify(e.kind);

/** Case- and accent-insensitive search over label and kind, in either language. */
export function searchPalette(query: string, t: (s: string) => string = (s) => s) {
  const q = query.trim().toLowerCase();
  if (!q) return palette;
  return palette.filter((e) =>
    [e.label, e.kind, t(e.label)].some((s) => s.toLowerCase().includes(q)),
  );
}

// ---------- Identity and duplicates ----------
const mac = (m: string) => m.toLowerCase().replace(/[^0-9a-f]/g, "");
export interface Identity {
  Name: string;
  IP: string;
  MAC: string;
}
/** The existing device a new record would duplicate, by IP, MAC or name. */
export function findDuplicate(devices: readonly Device[], who: Identity) {
  const ip = who.IP.trim().toLowerCase(),
    hw = mac(who.MAC),
    name = who.Name.trim().toLowerCase();
  for (const d of devices) {
    if (ip && d.IP.trim().toLowerCase() === ip) return { device: d, field: "IP" as const };
    if (hw.length >= 12 && mac(d.MAC) === hw) return { device: d, field: "MAC" as const };
    if (name && d.Name.trim().toLowerCase() === name) return { device: d, field: "Name" as const };
  }
  return undefined;
}
/** "Router", then "Router 2", "Router 3"… so planned names never collide. */
export function uniqueName(devices: readonly Device[], base: string) {
  const taken = new Set(devices.map((d) => d.Name.trim().toLowerCase()));
  const root = base.trim().slice(0, 110) || "Device";
  if (!taken.has(root.toLowerCase())) return root;
  for (let i = 2; ; i++) if (!taken.has(`${root} ${i}`.toLowerCase())) return `${root} ${i}`;
}
const newId = () => crypto.randomUUID();

// ---------- Geometry ----------
export const clampPoint = (pt: Point): Point => ({
  X: Math.round(Math.min(PLAN.w, Math.max(0, pt.X)) * 10) / 10,
  Y: Math.round(Math.min(PLAN.h, Math.max(0, pt.Y)) * 10) / 10,
});
export const snapPoint = (pt: Point, step: number): Point =>
  step > 0 ? { X: Math.round(pt.X / step) * step, Y: Math.round(pt.Y / step) * step } : pt;
export const sizeOf = (d: Pick<Device, "Size">) => (d.Size && d.Size > 0 ? d.Size : 1);
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Device footprint on the plan, centred on its position. */
export const boxOf = (d: Device): Box => {
  const half = TILE * sizeOf(d);
  return { x: d.X - half, y: d.Y - half, w: half * 2, h: half * 2 };
};

// ---------- Placement ----------
export type PlaceMode = "planned" | "create" | "link";
/** A new floor plan component. Planned components are Proposed: no monitoring, no identity. */
export function createComponent(
  entry: PaletteEntry,
  at: Point,
  floor: string,
  devices: readonly Device[],
  opts: { mode: "planned" | "create"; Name?: string; IP?: string; MAC?: string },
): Device {
  const created = opts.mode === "create";
  return {
    ID: newId(),
    Name: created ? (opts.Name ?? "").trim() : uniqueName(devices, opts.Name || entry.label),
    Kind: entry.kind,
    Status: created ? "Existing" : "Proposed",
    IP: created ? (opts.IP ?? "").trim() : "",
    MAC: created ? (opts.MAC ?? "").trim() : "",
    Serial: "",
    Rack: "",
    U: 0,
    Height: 1,
    LocalAdapter: "",
    CostCents: 0,
    FloorID: floor,
    ...clampPoint(at),
  };
}
/** Puts an existing device on this floor at a point. Its identity and monitoring are untouched. */
export function linkDevice(devices: readonly Device[], id: string, at: Point, floor: string) {
  return devices.map((d) =>
    d.ID === id && !d.Locked ? { ...d, FloorID: floor, ...clampPoint(at) } : d,
  );
}

// ---------- Editing ----------
export function moveDevices(
  devices: readonly Device[],
  ids: ReadonlySet<string>,
  dx: number,
  dy: number,
  step = 0,
) {
  return devices.map((d) =>
    ids.has(d.ID) && !d.Locked
      ? { ...d, ...clampPoint(snapPoint({ X: d.X + dx, Y: d.Y + dy }, step)) }
      : d,
  );
}
export type Alignment =
  | "left"
  | "center"
  | "right"
  | "top"
  | "middle"
  | "bottom"
  | "distribute-x"
  | "distribute-y";
/** Aligns unlocked selected devices by their footprints. Locked ones stay and still count as anchors. */
export function align(devices: readonly Device[], ids: ReadonlySet<string>, how: Alignment) {
  const chosen = devices.filter((d) => ids.has(d.ID));
  if (chosen.length < 2) return [...devices];
  const boxes = chosen.map(boxOf);
  const left = Math.min(...boxes.map((b) => b.x)),
    right = Math.max(...boxes.map((b) => b.x + b.w)),
    top = Math.min(...boxes.map((b) => b.y)),
    bottom = Math.max(...boxes.map((b) => b.y + b.h));
  const at = new Map<string, Point>();
  if (how === "distribute-x" || how === "distribute-y") {
    const key = how === "distribute-x" ? "X" : "Y";
    const sorted = [...chosen].sort((a, b) => a[key] - b[key]);
    const first = sorted[0][key],
      last = sorted.at(-1)![key],
      step = (last - first) / (sorted.length - 1);
    sorted.forEach((d, i) => at.set(d.ID, { ...d, [key]: first + step * i }));
  } else
    for (const d of chosen) {
      const half = TILE * sizeOf(d);
      const X = { left: left + half, center: (left + right) / 2, right: right - half }[how as "left"],
        Y = { top: top + half, middle: (top + bottom) / 2, bottom: bottom - half }[how as "top"];
      at.set(d.ID, { X: X ?? d.X, Y: Y ?? d.Y });
    }
  return devices.map((d) => {
    const pt = at.get(d.ID);
    return pt && !d.Locked ? { ...d, ...clampPoint(pt) } : d;
  });
}
/**
 * Copies devices as planned components. Copies never carry an IP, MAC, serial, rack slot
 * or adapter binding, so they cannot duplicate an inventory or monitored device.
 */
export function duplicate(
  devices: readonly Device[],
  sources: readonly Device[],
  offset: number,
  floor: string,
) {
  const all = [...devices];
  const added: Device[] = [];
  for (const s of sources) {
    const d: Device = {
      ...s,
      ID: newId(),
      Name: uniqueName(all, s.Name.replace(/ \d+$/, "")),
      Status: "Proposed",
      IP: "",
      MAC: "",
      Serial: "",
      Rack: "",
      U: 0,
      Height: 1,
      LocalAdapter: "",
      Coverage: s.Coverage ? { ...s.Coverage } : null,
      Locked: false,
      FloorID: floor,
      ...clampPoint({ X: s.X + offset, Y: s.Y + offset }),
    };
    all.push(d);
    added.push(d);
  }
  return { devices: all, added };
}
/** Removes unlocked devices and every cable that ends on one of them. */
export function removeDevices(
  devices: readonly Device[],
  cables: readonly Cable[],
  ids: ReadonlySet<string>,
) {
  const gone = new Set(devices.filter((d) => ids.has(d.ID) && !d.Locked).map((d) => d.ID));
  return {
    devices: devices.filter((d) => !gone.has(d.ID)),
    cables: cables.filter((c) => !gone.has(c.From) && !gone.has(c.To)),
    removed: gone,
  };
}

// ---------- Cables ----------
export const media = ["Ethernet", "Fiber", "Wireless"] as const;
export type CableStyle = "ethernet" | "fiber" | "wireless";
export function cableStyle(medium: string): CableStyle {
  if (/fib|optic|sfp|\bsm\b|\bmm\b/i.test(medium)) return "fiber";
  if (/wire?less|wi-?fi|wlan|radio|802\.11/i.test(medium)) return "wireless";
  return "ethernet";
}
export function connect(
  cables: readonly Cable[],
  from: string,
  to: string,
  medium: string,
  label: string,
): Cable | undefined {
  if (!from || !to || from === to) return undefined;
  return {
    ID: newId(),
    From: from,
    To: to,
    Medium: medium,
    PortA: "",
    PortB: "",
    Metres: 0,
    CostCents: 0,
    Label: label.trim().slice(0, 60),
    Route: [],
  };
}

/** Clearance kept between an automatic route and devices it does not connect. */
export const CLEARANCE = 10;
const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by });
/** True when an axis-aligned segment crosses the inside of a box. */
function crosses(p: Point, q: Point, b: Box) {
  const x1 = Math.min(p.X, q.X),
    x2 = Math.max(p.X, q.X),
    y1 = Math.min(p.Y, q.Y),
    y2 = Math.max(p.Y, q.Y);
  return x2 > b.x && x1 < b.x + b.w && y2 > b.y && y1 < b.y + b.h;
}
const length = (pts: Point[]) =>
  pts.slice(1).reduce((n, q, i) => n + Math.abs(q.X - pts[i].X) + Math.abs(q.Y - pts[i].Y), 0);
function tidy(pts: Point[]) {
  const out: Point[] = [];
  for (const p of pts) {
    const last = out.at(-1);
    if (last && last.X === p.X && last.Y === p.Y) continue;
    const prev = out.at(-2);
    // Drop the middle of three collinear points.
    if (last && prev && ((prev.X === last.X && last.X === p.X) || (prev.Y === last.Y && last.Y === p.Y)))
      out.pop();
    out.push(p);
  }
  return out;
}
/**
 * An orthogonal route from a to b that avoids the given boxes. Tries L shapes, then
 * routes through a vertical or horizontal channel beside each obstacle, and keeps the
 * shortest clear one. When nothing is clear it returns the route crossing the fewest boxes.
 */
export function autoRoute(a: Point, b: Point, obstacles: readonly Box[]): Point[] {
  const blocks = obstacles.map((o) => grow(o, CLEARANCE));
  const clearX = (v: number) => Math.min(PLAN.w, Math.max(0, v)),
    clearY = (v: number) => Math.min(PLAN.h, Math.max(0, v));
  const xs = new Set([a.X, b.X, (a.X + b.X) / 2]),
    ys = new Set([a.Y, b.Y, (a.Y + b.Y) / 2]);
  for (const o of blocks) {
    xs.add(clearX(o.x - 1));
    xs.add(clearX(o.x + o.w + 1));
    ys.add(clearY(o.y - 1));
    ys.add(clearY(o.y + o.h + 1));
  }
  const candidates: Point[][] = [];
  for (const x of xs) candidates.push([a, { X: x, Y: a.Y }, { X: x, Y: b.Y }, b]);
  for (const y of ys) candidates.push([a, { X: a.X, Y: y }, { X: b.X, Y: y }, b]);
  let best: Point[] = [],
    score = Infinity;
  for (const c of candidates) {
    const route = tidy(c);
    let hits = 0;
    for (const o of blocks)
      for (let i = 1; i < route.length; i++) if (crosses(route[i - 1], route[i], o)) hits++;
    const s = hits * 1e6 + length(route);
    if (s < score) {
      score = s;
      best = route;
    }
  }
  return best;
}
/** The drawn path of a cable: manual bends when the user set them, otherwise an automatic route. */
export function cablePath(c: Cable, nodes: ReadonlyMap<string, Device>): Point[] {
  const a = nodes.get(c.From),
    b = nodes.get(c.To);
  if (!a || !b) return [];
  if (c.Route?.length) return [a, ...c.Route, b];
  const obstacles = [...nodes.values()].filter((d) => d.ID !== c.From && d.ID !== c.To).map(boxOf);
  return autoRoute(a, b, obstacles);
}
/** Midpoint of the longest segment, where a cable label reads best. */
export function labelAnchor(path: readonly Point[]) {
  let best = 0,
    at: Point = path[0] ?? { X: 0, Y: 0 },
    vertical = false;
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1],
      q = path[i],
      len = Math.hypot(q.X - p.X, q.Y - p.Y);
    if (len > best) {
      best = len;
      at = { X: (p.X + q.X) / 2, Y: (p.Y + q.Y) / 2 };
      vertical = Math.abs(q.X - p.X) < Math.abs(q.Y - p.Y);
    }
  }
  return { ...at, vertical };
}

// ---------- Monitoring ----------
export type Watch =
  | { kind: "planned" }
  | { kind: "unmonitored" }
  | { kind: "waiting"; adapter: string }
  | { kind: "down" | "unmeasured" | "idle" | "active"; adapter: string };
/**
 * What the plan can honestly say about a device. Only a bound adapter reading counts;
 * nothing is inferred for planned components or devices without a monitoring source.
 */
export function watch(d: Device, live: Snapshot): Watch {
  if (d.Status === "Proposed") return { kind: "planned" };
  if (!d.LocalAdapter) return { kind: "unmonitored" };
  const a = live.get(d.LocalAdapter);
  if (!a) return { kind: "waiting", adapter: d.LocalAdapter };
  if (!a.Up) return { kind: "down", adapter: d.LocalAdapter };
  if (!a.Measured) return { kind: "unmeasured", adapter: d.LocalAdapter };
  return { kind: a.Rx + a.Tx > 0 ? "active" : "idle", adapter: d.LocalAdapter };
}
export const watchText: Record<Watch["kind"], string> = {
  planned: "Planned component, not monitored",
  unmonitored: "Inventory device without a monitoring source",
  waiting: "Bound adapter, no reading yet",
  down: "Adapter reports link down",
  unmeasured: "Adapter up, counters not measured",
  idle: "Adapter up, no traffic in the last reading",
  active: "Adapter up, traffic measured",
};
