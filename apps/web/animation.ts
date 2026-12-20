import { flow } from "./model";
import type { Box, XY } from "./scene";
import type { Status } from "./status";

interface Painter {
  /** True while this painter has something that moves. */
  readonly active: boolean;
  /** dt is seconds of animation since the previous frame, 0 when frozen. */
  paint(dt: number, motion: boolean, budget: number): void;
}
export interface Clock {
  request(fn: (t: number) => void): number;
  cancel(id: number): void;
}
const BUDGET = { min: 80, start: 900, max: 1600 };

/**
 * The single animation loop for network maps. It stops when nothing moves, when
 * paused and under reduced motion, and trades particles for frame rate.
 */
class AnimationScheduler {
  private painters = new Set<Painter>();
  private listeners = new Set<() => void>();
  private handle?: number;
  private last = 0;
  private average = 0;
  private frames = 0;
  private allowance = BUDGET.start;
  private ceiling = BUDGET.max;
  private refresh = 21;
  private held = false;
  private calm = false;

  constructor(private readonly clock: Clock) {}
  get budget() {
    return this.allowance;
  }
  get paused() {
    return this.held;
  }
  get reduced() {
    return this.calm;
  }
  get running() {
    return this.handle !== undefined;
  }
  add(p: Painter) {
    this.painters.add(p);
    this.wake(p);
    return () => {
      this.painters.delete(p);
      this.settle();
    };
  }
  /** Call after a painter's data or viewport changed. */
  wake(p: Painter) {
    this.settle();
    if (!this.running) p.paint(0, !this.calm, this.allowance);
  }
  pause(on: boolean) {
    this.held = on;
    this.changed();
  }
  reduce(on: boolean) {
    this.calm = on;
    this.changed();
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private changed() {
    this.settle();
    if (!this.running)
      for (const p of this.painters) p.paint(0, !this.calm, this.allowance);
    this.listeners.forEach((fn) => fn());
  }
  private settle() {
    const move =
      !this.held && !this.calm && [...this.painters].some((p) => p.active);
    if (move && !this.running) {
      this.last = 0;
      this.handle = this.clock.request(this.tick);
    } else if (!move && this.handle !== undefined) {
      this.clock.cancel(this.handle);
      this.handle = undefined;
    }
  }
  private tick = (t: number) => {
    const gap = this.last ? t - this.last : 0;
    this.last = t;
    this.handle = this.clock.request(this.tick);
    if (gap > 0 && gap < 250) this.adapt(gap);
    // Hidden windows stop receiving frames. Do not jump ahead on return.
    const dt = Math.min(gap, 50) / 1000;
    for (const p of this.painters) p.paint(dt, true, this.allowance);
  };
  private adapt(gap: number) {
    this.average = this.average ? this.average * 0.9 + gap * 0.1 : gap;
    if (++this.frames < 20) return;
    this.frames = 0;
    // Judge against this display's own refresh interval, never slower than 21 ms.
    this.refresh = Math.min(this.refresh, Math.max(6, this.average));
    if (this.average > this.refresh * 1.15) {
      this.allowance *= 0.75;
      this.ceiling = this.allowance;
    } else {
      // Retry more particles slowly after the machine has shown its limit.
      this.ceiling = Math.min(BUDGET.max, this.ceiling * 1.03);
      this.allowance = Math.min(this.ceiling, this.allowance * 1.1);
    }
    this.allowance = Math.round(
      Math.min(BUDGET.max, Math.max(BUDGET.min, this.allowance)),
    );
  }
}

export const scheduler = new AnimationScheduler({
  request: (fn) => requestAnimationFrame(fn),
  cancel: (id) => cancelAnimationFrame(id),
});
if (typeof window !== "undefined") {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  scheduler.reduce(query.matches);
  query.addEventListener("change", () => scheduler.reduce(query.matches));
}

interface FlowInput {
  id: string;
  points: XY[];
  status: Status;
  rates?: { in: number; out: number };
}
interface Lane {
  key: string;
  points: XY[];
  /** Cumulative length at each point. */
  at: number[];
  length: number;
  kind: "in" | "out" | "warning";
  reverse: boolean;
  bps: number;
  /** World units per second. */
  speed: number;
  demand: number;
  count: number;
  phase: number;
}
/** Turns measured link rates into packet lanes. A link without a rate gets none. */
class FlowField {
  lanes: Lane[] = [];
  private budget = -1;

  set(links: FlowInput[]) {
    const phases = new Map(this.lanes.map((l) => [l.key, l.phase]));
    this.lanes = [];
    this.budget = -1;
    for (const l of links) {
      if (!l.rates || l.status === "offline" || l.status === "unknown")
        continue;
      const at = [0];
      for (let i = 1; i < l.points.length; i++)
        at.push(
          at[i - 1] +
            Math.hypot(
              l.points[i].x - l.points[i - 1].x,
              l.points[i].y - l.points[i - 1].y,
            ),
        );
      const length = at.at(-1)!;
      if (!length) continue;
      for (const way of ["in", "out"] as const) {
        const bps = l.rates[way],
          level = flow(bps);
        if (!level) continue;
        const key = l.id + "/" + way;
        this.lanes.push({
          key,
          points: l.points,
          at,
          length,
          kind: l.status === "warning" ? "warning" : way,
          reverse: way === "in",
          bps,
          speed: (24 + level * 17) * (l.status === "warning" ? 0.4 : 1),
          demand: Math.max(1, Math.round((level * length) / 420)),
          count: 0,
          phase: phases.get(key) ?? start(key),
        });
      }
    }
  }
  /** Shares the budget. The busiest lanes keep a packet when it runs short. */
  allocate(budget: number) {
    if (budget === this.budget) return;
    this.budget = budget;
    const total = this.lanes.reduce((n, l) => n + l.demand, 0),
      k = Math.min(1, budget / Math.max(1, total));
    let left = budget;
    const order =
      k < 1 ? [...this.lanes].sort((a, b) => b.bps - a.bps) : this.lanes;
    for (const l of order) {
      l.count = Math.min(left, Math.max(1, Math.floor(l.demand * k)));
      left -= l.count;
    }
  }
  advance(dt: number) {
    if (dt)
      for (const l of this.lanes)
        l.phase = (l.phase + (l.speed * dt) / l.length) % 1;
  }
  get packets() {
    return this.lanes.reduce((n, l) => n + l.count, 0);
  }
  each(fn: (x: number, y: number, kind: Lane["kind"]) => void) {
    for (const l of this.lanes)
      for (let i = 0; i < l.count; i++) {
        const t = (l.phase + i / l.count) % 1,
          d = (l.reverse ? 1 - t : t) * l.length;
        let s = 1;
        while (s < l.at.length - 1 && l.at[s] < d) s++;
        const a = l.points[s - 1],
          b = l.points[s],
          run = l.at[s] - l.at[s - 1] || 1,
          f = (d - l.at[s - 1]) / run,
          // Each direction keeps its own side of the wire.
          off = l.reverse ? -3.5 : 3.5;
        fn(
          a.x + (b.x - a.x) * f - ((b.y - a.y) / run) * off,
          a.y + (b.y - a.y) * f + ((b.x - a.x) / run) * off,
          l.kind,
        );
      }
  }
}
/** Spreads lanes so equal rates do not move in lockstep. */
function start(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return (h % 997) / 997;
}

export interface Viewport extends XY {
  k: number;
}
export interface Halo extends Box {
  status: "warning" | "offline";
}
/** Seconds per pulse. */
const PULSE = { warning: 2.6, offline: 1.1 };

/** Draws packets and status pulses for one map on one canvas. */
export class MapPainter implements Painter {
  private readonly field = new FlowField();
  private halos: Halo[] = [];
  private view: Viewport = { x: 0, y: 0, k: 1 };
  private ratio = 1;
  private time = 0;
  private colour: Record<string, string> = {};
  private sprites = new Map<string, HTMLCanvasElement>();

  constructor(private readonly canvas: HTMLCanvasElement) {}
  get active() {
    return this.field.lanes.length > 0 || this.halos.length > 0;
  }
  data(links: FlowInput[], halos: Halo[]) {
    this.field.set(links);
    this.halos = halos;
  }
  /** Reads theme tokens and matches the canvas to its displayed size. */
  look(view: Viewport, w: number, h: number) {
    this.view = view;
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(w * this.ratio),
      height = Math.round(h * this.ratio);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    const style = getComputedStyle(this.canvas);
    for (const k of ["in", "out", "warning", "offline", "bg"])
      this.colour[k] = style.getPropertyValue("--" + k).trim();
  }
  /** Follows a drag without touching layout or styles. */
  shift(x: number, y: number) {
    this.view = { ...this.view, x, y };
  }
  paint(dt: number, motion: boolean, budget: number) {
    const c = this.canvas.getContext("2d");
    if (!c) return;
    const { canvas, ratio, halos, field } = this,
      { x, y, k } = this.view;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    field.allocate(motion ? budget : 0);
    this.report("packets", field.packets);
    this.report("pulses", motion ? halos.length : 0);
    if (!motion) return;
    this.time += dt;
    field.advance(dt);
    c.setTransform(ratio * k, 0, 0, ratio * k, ratio * x, ratio * y);
    c.lineWidth = 4;
    for (const h of halos) {
      const t = (this.time % PULSE[h.status]) / PULSE[h.status],
        grow = 3 + t * 13;
      c.globalAlpha = 0.75 * (1 - t);
      c.strokeStyle = this.colour[h.status];
      c.beginPath();
      c.roundRect(
        h.x - h.w / 2 - grow,
        h.y - h.h / 2 - grow,
        h.w + 2 * grow,
        h.h + 2 * grow,
        h.h / 2 + grow,
      );
      c.stroke();
    }
    c.globalAlpha = 1;
    const r = Math.max(4.4, 2.6 / k),
      left = -x / k - r,
      top = -y / k - r,
      right = left + canvas.width / ratio / k + 2 * r,
      bottom = top + canvas.height / ratio / k + 2 * r;
    const d = 2 * r;
    field.each((px, py, kind) => {
      if (px < left || px > right || py < top || py > bottom) return;
      c.drawImage(this.sprite(kind), px - r, py - r, d, d);
    });
  }
  /** One small bitmap per colour. Copying it is far cheaper than filling arcs. */
  private sprite(kind: Lane["kind"]) {
    const fill = this.colour[kind],
      ring = this.colour.bg,
      key = fill + ring;
    let dot = this.sprites.get(key);
    if (!dot) {
      dot = document.createElement("canvas");
      dot.width = dot.height = 24;
      const c = dot.getContext("2d")!;
      c.arc(12, 12, 9.5, 0, 7);
      c.fillStyle = fill;
      c.strokeStyle = ring;
      c.lineWidth = 3;
      c.fill();
      c.stroke();
      this.sprites.set(key, dot);
    }
    return dot;
  }
  private report(key: string, n: number) {
    const v = String(n);
    if (this.canvas.dataset[key] !== v) this.canvas.dataset[key] = v;
  }
}
