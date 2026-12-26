import { type Adapter, type Plan, state } from "./model";
import { levels } from "./graph";
import {
  classify,
  type Category,
  type Evaluation,
  type LinkState,
  type NodeState,
} from "./status";

export interface XY {
  x: number;
  y: number;
}
export interface MapNode {
  id: string;
  name: string;
  type: string;
  category: Category;
  ip: string;
  floor?: XY;
}
export interface MapLink {
  id: string;
  from: string;
  to: string;
  portA: string;
  portB: string;
  medium: string;
  bends?: XY[];
}
export interface Graph {
  nodes: MapNode[];
  links: MapLink[];
}
export interface Box extends XY {
  w: number;
  h: number;
}
interface PortLabel extends XY {
  text: string;
  vertical: boolean;
}
export interface Wire {
  points: XY[];
  labels: PortLabel[];
}
export interface Scene {
  boxes: Map<string, Box>;
  wires: Map<string, Wire>;
  bounds: { x: number; y: number; w: number; h: number };
}
export const layouts = ["Tiers", "Tree", "Radial", "Floor"] as const;
export type Layout = (typeof layouts)[number];

const HEIGHT = 48,
  WIDTH = 176,
  GAP = 26,
  /** Edge width kept for each port. */
  SLOT = 16,
  /** Stub length that clears a rotated or a horizontal port label. */
  LONG = 72,
  SHORT = 24,
  FLOOR = 1.7;
const tier: Record<Category, number> = {
  internet: 0,
  router: 1,
  firewall: 2,
  core: 3,
  switch: 4,
  server: 4,
  gateway: 5,
  camera: 5,
  wireless: 5,
  scanner: 5,
  desktop: 5,
  laptop: 5,
  printer: 5,
  plc: 5,
  iot: 5,
  rack: 4,
  ups: 4,
  device: 5,
};

export function planGraph(p: Plan): Graph {
  const scale = (pt: { X: number; Y: number }) => ({
    x: pt.X * FLOOR,
    y: pt.Y * FLOOR,
  });
  return {
    nodes: p.Devices.map((d) => ({
      id: d.ID,
      name: d.Name,
      type: d.Kind,
      category: classify(d.Kind, d.Name),
      ip: d.IP,
      floor: scale(d),
    })),
    links: p.Cables.map((c) => ({
      id: c.ID,
      from: c.From,
      to: c.To,
      portA: c.PortA,
      portB: c.PortB,
      medium: c.Medium,
      bends: c.Route?.map(scale),
    })),
  };
}

const HOST = "host";
export const HOST_LIMIT = 12;
/** A hub with its own adapters. Each branch carries only that adapter's counters. */
export function hostGraph(items: Adapter[]): Graph {
  const managed = items.some((a) => a.Source === "SNMPv3");
  const list = [...items]
    .sort((a, b) => Number(b.Up) - Number(a.Up) || a.Name.localeCompare(b.Name))
    .slice(0, HOST_LIMIT);
  return {
    nodes: [
      {
        id: HOST,
        name: managed ? "Managed equipment" : "Monitoring host",
        type: managed ? "Agent-reported ports" : "Host interfaces",
        category: managed ? "core" : "device",
        ip: "",
      },
      ...list.map((a) => ({
        id: "if:" + a.Name,
        name: a.Name,
        type: managed ? "Managed port" : "Adapter",
        category: (/wi-?fi|wireless/i.test(a.Name)
          ? "wireless"
          : "switch") as Category,
        ip: a.Addresses[0] ?? "",
      })),
    ],
    links: list.map((a) => ({
      id: "if:" + a.Name,
      from: HOST,
      to: "if:" + a.Name,
      portA: "",
      portB: "",
      medium: "Internal",
    })),
  };
}
export function hostStates(items: Adapter[], now: number): Evaluation {
  const nodes = new Map<string, NodeState>(),
    links = new Map<string, LinkState>();
  let fresh = false;
  for (const a of items) {
    const s = state(a, now),
      id = "if:" + a.Name;
    if (s !== "Stale") fresh = true;
    const status =
      s === "Down" ? "offline" : s === "Stale" ? "unknown" : "online";
    const detail = {
      Down: "Adapter is down",
      Stale: "Last reading is older than six seconds",
      Unknown: "Adapter is up, rate not available",
      Measured: "Adapter counters",
    }[s];
    nodes.set(id, { status, detail });
    links.set(
      id,
      s === "Measured"
        ? { status, detail, rates: { in: a.Rx, out: a.Tx } }
        : { status: s === "Down" ? "offline" : "unknown", detail },
    );
  }
  nodes.set(HOST, {
    status: fresh ? "online" : "unknown",
    detail: fresh ? "Reporting" : "No fresh reading",
  });
  return { nodes, links };
}

function ranks(g: Graph, layout: Layout, root: string) {
  if (layout !== "Tiers") return levels(g.nodes, g.links, root);
  const used = [...new Set(g.nodes.map((n) => tier[n.category]))].sort(
    (a, b) => a - b,
  );
  return new Map(g.nodes.map((n) => [n.id, used.indexOf(tier[n.category])]));
}
const crowded = (b: Box, count: number) => (b.w - 24) / count < LONG;

interface End {
  box: Box;
  text: string;
  down: boolean;
  toX: number;
  stub: XY[];
  label?: PortLabel;
}

/** Places labelled boxes without overlap and routes wires between their edges. */
class SceneBuilder {
  private readonly boxes = new Map<string, Box>();
  private readonly near = new Map<string, MapLink[]>();
  private readonly level: Map<string, number>;

  constructor(
    private readonly g: Graph,
    private readonly layout: Layout,
    root: string,
  ) {
    this.level = ranks(g, layout, root);
    for (const n of g.nodes) this.near.set(n.id, []);
    for (const l of g.links) {
      this.near.get(l.from)?.push(l);
      this.near.get(l.to)?.push(l);
    }
  }
  build(): Scene {
    const reach = this.size();
    if (this.layout === "Floor")
      for (const n of this.g.nodes)
        Object.assign(this.boxes.get(n.id)!, n.floor);
    else if (this.layout === "Radial") this.radial();
    else this.rows(reach);
    const wires = this.wires();
    return { boxes: this.boxes, wires, bounds: this.bounds(wires) };
  }

  /** Widens busy equipment so every port keeps a readable slot. */
  private size() {
    const ranked = this.layout !== "Floor" && this.layout !== "Radial",
      reach = new Map<string, { up: number; down: number }>();
    for (const n of this.g.nodes) {
      const all = this.near.get(n.id)!,
        mine = this.level.get(n.id)!,
        above = all.filter((l) => this.level.get(peer(l, n.id))! < mine).length,
        below = all.length - above;
      const slots = ranked ? Math.max(above, below) : all.length;
      const box = {
        x: 0,
        y: 0,
        w: Math.min(960, Math.max(WIDTH, slots * SLOT + 24)),
        h: HEIGHT,
      };
      this.boxes.set(n.id, box);
      const stub = (count: number) =>
        !count ? 0 : crowded(box, count) ? LONG : SHORT;
      reach.set(n.id, { up: stub(above), down: stub(below) });
    }
    return reach;
  }
  private groups() {
    const groups: MapNode[][] = [];
    for (const n of this.g.nodes)
      (groups[this.level.get(n.id)!] ??= []).push(n);
    return groups.filter(Boolean);
  }
  private radial() {
    const turn = new Map<string, number>();
    let radius = 0;
    this.groups().forEach((group, i) => {
      // Each ring keeps its parents' order, then rotates to sit beside them.
      const inner = new Map(
        group.map((n) => {
          const up = this.near
            .get(n.id)!
            .map((l) => peer(l, n.id))
            .find((id) => this.level.get(id)! < i && turn.has(id));
          return [n.id, up === undefined ? 0 : turn.get(up)!];
        }),
      );
      const ring = [...group].sort(
        (a, b) => inner.get(a.id)! - inner.get(b.id)!,
      );
      const round = ring.reduce((s, n) => s + this.boxes.get(n.id)!.w + GAP, 0);
      const step = (2 * Math.PI) / ring.length;
      let x = 0,
        y = 0;
      ring.forEach((n, k) => {
        x += Math.cos(inner.get(n.id)! - k * step);
        y += Math.sin(inner.get(n.id)! - k * step);
      });
      const offset = Math.hypot(x, y) < 1e-6 ? 0 : Math.atan2(y, x);
      radius = i ? Math.max(radius + 230, round / (2 * Math.PI)) : 0;
      ring.forEach((n, k) => {
        const angle = offset + k * step,
          b = this.boxes.get(n.id)!;
        turn.set(n.id, Math.atan2(Math.sin(angle), Math.cos(angle)));
        b.x = radius * Math.cos(angle) * 1.25;
        b.y = radius * Math.sin(angle);
      });
    });
  }
  private rows(reach: Map<string, { up: number; down: number }>) {
    const area = [...this.boxes.values()].reduce(
      (s, b) => s + (b.w + GAP) * (HEIGHT + 2 * LONG),
      0,
    );
    const limit = Math.max(1220, Math.sqrt(area * 1.9)),
      placed = new Set<string>(),
      lines: MapNode[][] = [];
    for (const group of this.groups()) {
      // Sitting under the mean position of upstream neighbours limits crossings.
      const pull = new Map(
        group.map((n) => {
          const xs = this.near
            .get(n.id)!
            .map((l) => peer(l, n.id))
            .filter((id) => placed.has(id))
            .map((id) => this.boxes.get(id)!.x);
          return [n.id, xs.length ? xs.reduce((a, b) => a + b) / xs.length : 0];
        }),
      );
      const sorted = [...group].sort(
        (a, b) =>
          pull.get(a.id)! - pull.get(b.id)! || a.name.localeCompare(b.name),
      );
      const total = sorted.reduce(
          (s, n) => s + this.boxes.get(n.id)!.w + GAP,
          0,
        ),
        target = total / Math.ceil(total / limit);
      let line: MapNode[] = [],
        width = 0;
      const flush = () => {
        let x = -(width - GAP) / 2;
        for (const n of line) {
          const b = this.boxes.get(n.id)!;
          b.x = x + b.w / 2;
          x += b.w + GAP;
        }
        lines.push(line);
        line = [];
        width = 0;
      };
      for (const n of sorted) {
        const w = this.boxes.get(n.id)!.w;
        if (line.length && width + w / 2 > target) flush();
        line.push(n);
        width += w + GAP;
      }
      flush();
      for (const n of group) placed.add(n.id);
    }
    let y = 0,
      below = 0;
    lines.forEach((line, i) => {
      const above = Math.max(...line.map((n) => reach.get(n.id)!.up));
      if (i) y += HEIGHT + below + above + 34;
      for (const n of line) this.boxes.get(n.id)!.y = y;
      below = Math.max(...line.map((n) => reach.get(n.id)!.down));
    });
  }

  private wires() {
    const edges = new Map<string, End[]>(),
      pairs = new Map<string, [End, End]>();
    for (const l of this.g.links) {
      const a = this.boxes.get(l.from),
        b = this.boxes.get(l.to);
      if (!a || !b) continue;
      const bends = this.layout === "Floor" ? l.bends : undefined;
      const end = (box: Box, to: XY, text: string): End => ({
        box,
        text: text ?? "",
        down: to.y > box.y - HEIGHT * 1.5,
        toX: to.x,
        stub: [],
      });
      const pair: [End, End] = [
        end(a, bends?.[0] ?? b, l.portA),
        end(b, bends?.at(-1) ?? a, l.portB),
      ];
      pairs.set(l.id, pair);
      [l.from, l.to].forEach((id, i) => {
        const k = id + (pair[i].down ? "/down" : "/up"),
          list = edges.get(k);
        if (list) list.push(pair[i]);
        else edges.set(k, [pair[i]]);
      });
    }
    for (const list of edges.values()) attach(list);
    const wires = new Map<string, Wire>();
    let lane = 0;
    for (const l of this.g.links) {
      const pair = pairs.get(l.id);
      if (!pair) continue;
      const [a, b] = pair;
      let middle = (this.layout === "Floor" && l.bends) || [];
      if (!middle.length && a.down && b.down) {
        // Neighbours in one row connect below it, not through other boxes.
        const y = Math.max(a.stub[1].y, b.stub[1].y) + 4 + (lane++ % 4) * 5;
        middle = [
          { x: a.stub[1].x, y },
          { x: b.stub[1].x, y },
        ];
      }
      if (!middle.length)
        middle = this.detour(a.stub[1], b.stub[1], a.box, b.box, lane++);
      wires.set(l.id, {
        points: [...a.stub, ...middle, ...[...b.stub].reverse()],
        labels: [a.label!, b.label!],
      });
    }
    return wires;
  }
  /** Bends a wire around any box lying on the straight run between its ends. */
  private detour(p: XY, q: XY, a: Box, b: Box, lane: number): XY[] {
    const pad = 28 + (lane % 4) * 6,
      hit = (r: Box) => {
        // Sample the segment; boxes are large next to the step size.
        for (let t = 0.05; t < 0.96; t += 0.05) {
          const x = p.x + (q.x - p.x) * t,
            y = p.y + (q.y - p.y) * t;
          if (Math.abs(x - r.x) < r.w / 2 + 4 && Math.abs(y - r.y) < r.h / 2 + 4)
            return true;
        }
        return false;
      };
    const blocking = [...this.boxes.values()].filter(
      (r) => r !== a && r !== b && hit(r),
    );
    if (!blocking.length) {
      if (Math.abs(p.x - q.x) < 1 || Math.abs(p.y - q.y) < 1) return [];
      // Square the run: down to a shared level, across, then into the far end.
      const y = (p.y + q.y) / 2 + ((lane % 3) - 1) * 5;
      return [
        { x: p.x, y },
        { x: q.x, y },
      ];
    }
    const left = Math.min(...blocking.map((r) => r.x - r.w / 2)) - pad,
      right = Math.max(...blocking.map((r) => r.x + r.w / 2)) + pad,
      x = Math.abs(p.x - left) + Math.abs(q.x - left) <
        Math.abs(p.x - right) + Math.abs(q.x - right)
        ? left
        : right;
    return [
      { x, y: p.y },
      { x, y: q.y },
    ];
  }
  private bounds(wires: Map<string, Wire>) {
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    const cover = (x: number, y: number, w = 0, h = 0) => {
      left = Math.min(left, x - w / 2);
      right = Math.max(right, x + w / 2);
      top = Math.min(top, y - h / 2);
      bottom = Math.max(bottom, y + h / 2);
    };
    for (const b of this.boxes.values()) cover(b.x, b.y, b.w, b.h);
    for (const w of wires.values())
      for (const pt of w.points) cover(pt.x, pt.y);
    if (left === Infinity) cover(0, 0);
    return {
      x: left - 20,
      y: top - 20,
      w: right - left + 40,
      h: bottom - top + 40,
    };
  }
}
const peer = (l: MapLink, id: string) => (l.from === id ? l.to : l.from);

/** Gives each wire end a slot on its box edge, ordered by where it leads. */
function attach(list: End[]) {
  list.sort((a, b) => a.toX - b.toX);
  list.forEach((e, i) => {
    const pitch = (e.box.w - 24) / list.length,
      x = e.box.x - e.box.w / 2 + 12 + pitch * (i + 0.5),
      dir = e.down ? 1 : -1,
      y = e.box.y + (dir * e.box.h) / 2,
      vertical = crowded(e.box, list.length);
    e.stub = [
      { x, y },
      { x, y: y + dir * (vertical ? LONG : SHORT) },
    ];
    e.label = {
      text: e.text.length > 12 ? e.text.slice(0, 11) + "…" : e.text,
      vertical,
      x: x + (vertical ? -4 : 6),
      y: y + (vertical ? dir * 6 : dir > 0 ? 16 : -8),
    };
  });
}
export function buildScene(g: Graph, layout: Layout, root = "") {
  return new SceneBuilder(g, layout, root).build();
}
