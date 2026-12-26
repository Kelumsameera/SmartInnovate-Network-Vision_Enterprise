import { lengthMetres, colour, type Snapshot } from "./Operations";
import { useEffect, useRef, useState } from "react";
import { Lock, Maximize, Minimize } from "lucide-react";
import type { Plan, Edit, Point, Mark, Device, Cable } from "./model";
import { DxfImport } from "./DxfImport";
import { categoryIcon } from "./icons";
import { classify } from "./status";
import { useLanguage } from "./locale";
import {
  align,
  cablePath,
  cableStyle,
  clampPoint,
  connect,
  createComponent,
  duplicate,
  findDuplicate,
  labelAnchor,
  linkDevice,
  media,
  moveDevices,
  palette,
  removeDevices,
  sizeOf,
  TILE,
  type Alignment,
  type PlaceMode,
} from "./designer";
import { DRAG_TYPE, Inspector, Palette, PlaceDialog, type Pending } from "./DesignerPanels";

type Walls = Plan["Walls"];
type Shape = { Walls: Walls; Marks: Mark[] };
type Items = { Devices: Device[]; Cables: Cable[] };
/** One undo step: either floor drawing (walls, doors, labels) or plan records (devices, cables). */
type Step = { shape: Shape } | { items: Items };
const modes = [
  ["Move", "Select", "Select, drag, resize and rotate components"],
  ["Connect", "Connect", "Draw a connection between two components"],
  ["Wall", "Wall", "Single wall"],
  ["Line", "Line", "Continuous walls"],
  ["Room", "Room", "Rectangle room"],
  ["Door", "Door", "Place a door on a wall"],
  ["Label", "Label", "Place a text label"],
  ["Erase", "Erase", "Erase walls"],
  ["Measure", "Measure", "Measure distance"],
  ["Route", "Route", "Cable route"],
  ["Calibrate", "Calibrate", "Set scale"],
  ["Pan", "Pan", "Pan the view"],
] as const;
type Mode = (typeof modes)[number][0];
const full = { x: 0, y: 0, w: 1000, h: 650 };
const GRID = 10;

function distance(p: Point, a: Point, b: Point) {
  const dx = b.X - a.X,
    dy = b.Y - a.Y,
    t = Math.max(
      0,
      Math.min(1, ((p.X - a.X) * dx + (p.Y - a.Y) * dy) / (dx * dx + dy * dy || 1)),
    );
  return Math.hypot(p.X - a.X - t * dx, p.Y - a.Y - t * dy);
}
const clamp = (pt: Point) => ({
  X: Math.min(1000, Math.max(0, pt.X)),
  Y: Math.min(650, Math.max(0, pt.Y)),
});

type Gesture =
  | { kind: "pan"; x: number; y: number; v: typeof full }
  | { kind: "move"; from: Point; moved: boolean }
  | { kind: "size"; id: string }
  | { kind: "rotate"; id: string }
  | { kind: "box"; from: Point };

/**
 * Floor Plan Designer. Walls, doors and labels belong to the floor and save through `edit`.
 * Devices and cables are site records and save through `editAll` with the full plan lists,
 * so adding, linking and deleting work across floors.
 */
export function Drawing({
  p,
  edit,
  live,
  all,
  editAll,
  floor = "",
}: {
  p: Plan;
  edit: Edit;
  live: Snapshot;
  all?: Plan;
  editAll?: Edit;
  floor?: string;
}) {
  const { t } = useLanguage();
  const site = all ?? p,
    save = editAll ?? edit;
  const [mode, tool] = useState<Mode>("Move"),
    [start, mark] = useState<Point>(),
    [hover, setHover] = useState<Point>(),
    [measured, setMeasured] = useState<[Point, Point]>(),
    [sel, select] = useState<string[]>([]),
    [dist, setDist] = useState(1),
    [error, fail] = useState(""),
    [snap, grid] = useState(false),
    [orthogonal, setOrthogonal] = useState(true),
    [view, setView] = useState(full),
    [past, setPast] = useState<Step[]>([]),
    [future, setFuture] = useState<Step[]>([]),
    [doorMetres, setDoorMetres] = useState(0.9),
    [flip, setFlip] = useState(false),
    [text, setText] = useState(""),
    [size, setSize] = useState(16),
    [labels, showLabels] = useState(true),
    [paletteOpen, setPaletteOpen] = useState(() => localStorage.getItem("vision-palette") !== "closed"),
    [armed, arm] = useState(""),
    [pending, setPending] = useState<Pending>(),
    [clip, setClip] = useState<Device[]>([]),
    [from, setFrom] = useState(""),
    [medium, setMedium] = useState<string>("Ethernet"),
    [cableLabel, setCableLabel] = useState(""),
    [fullscreen, setFullscreen] = useState(false),
    [delta, setDelta] = useState<Point>(),
    [transform, setTransform] = useState<{ id: string; Angle?: number; Size?: number }>(),
    [box, setBox] = useState<[Point, Point]>();
  const [cable, pick] = useState("");
  const svgRef = useRef<SVGSVGElement>(null),
    rootRef = useRef<HTMLDivElement>(null),
    gesture = useRef<Gesture>(undefined),
    // Latest gesture values: the pointer can be released before React renders the last move.
    live$ = useRef<{ delta?: Point; transform?: { id: string; Angle?: number; Size?: number }; box?: [Point, Point] }>({}),
    suppressClick = useRef(false);
  const selected = p.Cables.find((c) => c.ID === cable);
  const chosen = new Set(sel.filter((id) => p.Devices.some((d) => d.ID === id)));
  const zoom = 1000 / view.w;
  const step = snap ? GRID : 0;

  // Devices as drawn right now, including an in-progress drag, resize or rotate.
  const shown = p.Devices.map((d) => {
    let x = d;
    if (delta && chosen.has(d.ID) && !d.Locked)
      x = { ...x, ...clampPoint({ X: d.X + delta.X, Y: d.Y + delta.Y }) };
    if (transform?.id === d.ID) x = { ...x, ...transform, ID: d.ID };
    return x;
  });
  const nodes = new Map(shown.map((d) => [d.ID, d]));

  const marks = p.Marks ?? [];
  const nowShape = (): Shape => ({ Walls: p.Walls, Marks: marks });
  const nowItems = (): Items => ({ Devices: site.Devices, Cables: site.Cables });
  function remember(s: Step) {
    setPast((h) => [...h.slice(-49), s]);
    setFuture([]);
  }
  async function change(next: Partial<Shape>) {
    const before = nowShape();
    if (await edit(next)) remember({ shape: before });
  }
  /** Saves full site device and cable lists as one undoable step. */
  async function commit(next: Partial<Items>) {
    const before = nowItems();
    const ok = await save(next);
    if (ok) remember({ items: before });
    return ok;
  }
  const walls = (next: Walls) => change({ Walls: next });
  async function apply(s: Step) {
    return "shape" in s ? edit(s.shape) : save(s.items);
  }
  const current = (s: Step): Step => ("shape" in s ? { shape: nowShape() } : { items: nowItems() });
  async function undo() {
    const prev = past.at(-1);
    if (prev) {
      const back = current(prev);
      if (await apply(prev)) {
        setPast((h) => h.slice(0, -1));
        setFuture((f) => [back, ...f]);
      }
    } else if (p.Walls.length) await walls(p.Walls.slice(0, -1));
  }
  async function redo() {
    const next = future[0];
    if (next) {
      const back = current(next);
      if (await apply(next)) {
        setFuture((f) => f.slice(1));
        setPast((h) => [...h, back]);
      }
    }
  }

  // ---------- Component operations ----------
  const updateDevice = (id: string, patch: Partial<Device>) =>
    void commit({ Devices: site.Devices.map((d) => (d.ID === id ? { ...d, ...patch } : d)) });
  function alignTo(how: Alignment) {
    void commit({ Devices: align(site.Devices, chosen, how) });
  }
  function lockSelected(locked: boolean) {
    void commit({ Devices: site.Devices.map((d) => (chosen.has(d.ID) ? { ...d, Locked: locked } : d)) });
  }
  async function paste(sources: Device[]) {
    if (!sources.length) return;
    const { devices, added } = duplicate(site.Devices, sources, 20, floor);
    if (await commit({ Devices: devices })) select(added.map((d) => d.ID));
  }
  async function removeSelected() {
    const targets = p.Devices.filter((d) => chosen.has(d.ID) && !d.Locked);
    if (!targets.length) return;
    const inventory = targets.filter((d) => d.Status !== "Proposed").length;
    if (
      inventory &&
      !window.confirm(
        t("Delete inventory device records?") + " (" + inventory + ")\n" + t("Their connections are removed too. Planned components are removed without asking."),
      )
    )
      return;
    const next = removeDevices(site.Devices, site.Cables, new Set(targets.map((d) => d.ID)));
    if (await commit({ Devices: next.devices, Cables: next.cables })) select([]);
  }
  async function placePending(how: PlaceMode, v: { Name: string; IP: string; MAC: string; link: string }) {
    if (!pending) return;
    let devices: Device[],
      id: string;
    if (how === "link") {
      devices = linkDevice(site.Devices, v.link, pending.at, floor);
      id = v.link;
    } else {
      if (how === "create" && findDuplicate(site.Devices, v)) {
        fail(t("A device with this name, IP or MAC already exists. Link it instead."));
        return;
      }
      const d = createComponent(pending.entry, pending.at, floor, site.Devices, {
        mode: how === "create" ? "create" : "planned",
        ...v,
      });
      devices = [...site.Devices, d];
      id = d.ID;
    }
    if (await commit({ Devices: devices })) {
      setPending(undefined);
      select([id]);
      tool("Move");
      fail("");
    }
  }
  async function connectTo(id: string) {
    if (!from) {
      setFrom(id);
      return;
    }
    const c = connect(site.Cables, from, id, medium, cableLabel);
    setFrom("");
    if (c && (await commit({ Cables: [...site.Cables, c] }))) {
      pick(c.ID);
      select([]);
    }
  }
  const updateCable = (patch: Partial<Cable>) =>
    selected && void commit({ Cables: site.Cables.map((c) => (c.ID === selected.ID ? { ...c, ...patch } : c)) });
  const removeCable = () =>
    selected && void commit({ Cables: site.Cables.filter((c) => c.ID !== selected.ID) }).then((ok) => ok && pick(""));

  /** Snaps a door onto the nearest wall and lines it up with it. */
  function door(pt: Point): Mark {
    const Width = Math.min(400, Math.max(2, Math.round((doorMetres / p.Scale) * 10) / 10));
    let best: Walls[number] | undefined,
      near = 24 / zoom;
    for (const w of p.Walls) {
      const d = distance(pt, w.A, w.B);
      if (d < near) {
        near = d;
        best = w;
      }
    }
    let at = pt,
      Angle = 0;
    if (best) {
      const dx = best.B.X - best.A.X,
        dy = best.B.Y - best.A.Y,
        len = Math.hypot(dx, dy) || 1,
        t = Math.max(0, Math.min(len - Math.min(Width, len), ((pt.X - best.A.X) * dx + (pt.Y - best.A.Y) * dy) / len - Width / 2));
      at = clamp({ X: Math.round((best.A.X + (dx / len) * t) * 10) / 10, Y: Math.round((best.A.Y + (dy / len) * t) * 10) / 10 });
      Angle = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360) % 360;
    }
    return { ID: crypto.randomUUID(), Kind: "Door", Text: "", Angle, Width, Size: 0, Flip: flip, ...at };
  }

  // Wheel zoom needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const m = svg.getScreenCTM();
      if (!m) return;
      const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      setView((v) => {
        const f = e.deltaY > 0 ? 1.15 : 1 / 1.15,
          w = Math.min(1000, Math.max(62.5, v.w * f)),
          h = (w * 650) / 1000,
          s = w / v.w;
        return bound({ x: q.x - (q.x - v.x) * s, y: q.y - (q.y - v.y) * s, w, h });
      });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target instanceof Element && target.closest("input, select, textarea, [role=dialog]")) return;
      const ctrl = e.ctrlKey || e.metaKey,
        key = e.key.toLowerCase();
      if (e.key === "Escape") {
        mark(undefined);
        setMeasured(undefined);
        setFrom("");
        arm("");
        select([]);
      } else if (ctrl && key === "z") {
        e.preventDefault();
        void (e.shiftKey ? redo() : undo());
      } else if (ctrl && key === "y") {
        e.preventDefault();
        void redo();
      } else if (ctrl && key === "a" && mode === "Move") {
        e.preventDefault();
        select(p.Devices.map((d) => d.ID));
      } else if (ctrl && key === "c" && chosen.size) {
        setClip(p.Devices.filter((d) => chosen.has(d.ID)));
      } else if (ctrl && key === "v" && clip.length) {
        e.preventDefault();
        void paste(clip);
      } else if (ctrl && key === "d" && chosen.size) {
        e.preventDefault();
        void paste(p.Devices.filter((d) => chosen.has(d.ID)));
      } else if ((e.key === "Delete" || e.key === "Backspace") && mode === "Move") {
        if (chosen.size) void removeSelected();
        else if (selected) removeCable();
      } else if (e.key.startsWith("Arrow") && chosen.size && mode === "Move") {
        e.preventDefault();
        const n = e.shiftKey ? GRID : 1;
        const dx = e.key === "ArrowLeft" ? -n : e.key === "ArrowRight" ? n : 0,
          dy = e.key === "ArrowUp" ? -n : e.key === "ArrowDown" ? n : 0;
        void commit({ Devices: moveDevices(site.Devices, chosen, dx, dy) });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function bound(v: typeof full) {
    return {
      ...v,
      x: Math.min(1000 - v.w, Math.max(0, v.x)),
      y: Math.min(650 - v.h, Math.max(0, v.y)),
    };
  }
  function zoomBy(f: number) {
    setView((v) => {
      const w = Math.min(1000, Math.max(62.5, v.w * f)),
        h = (w * 650) / 1000;
      return bound({ x: v.x + (v.w - w) / 2, y: v.y + (v.h - h) / 2, w, h });
    });
  }

  /** Pointer position in plan units, unsnapped. */
  function raw(e: { clientX: number; clientY: number }) {
    const m = svgRef.current?.getScreenCTM();
    if (!m) return;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { X: q.x, Y: q.y };
  }
  function locate(e: { clientX: number; clientY: number }) {
    const q = raw(e);
    if (!q) return;
    const unit = snap ? GRID : zoom > 3 ? 0.5 : 1;
    let pt = {
      X: Math.round(q.X / unit) * unit,
      Y: Math.round(q.Y / unit) * unit,
    };
    // Hold walls horizontal or vertical unless the user turns it off.
    if (start && orthogonal && (mode === "Wall" || mode === "Line")) {
      pt =
        Math.abs(pt.X - start.X) >= Math.abs(pt.Y - start.Y)
          ? { X: pt.X, Y: start.Y }
          : { X: start.X, Y: pt.Y };
    }
    return clamp(pt);
  }

  function place(pt: Point) {
    if (mode === "Pan" || mode === "Move" || mode === "Connect") return;
    if (mode === "Route") {
      if (selected)
        void commit({
          Cables: site.Cables.map((c) => (c.ID === selected.ID ? { ...c, Route: [...(c.Route ?? []), pt] } : c)),
        });
      return;
    }
    if (mode === "Erase") {
      let best = -1,
        mark = "",
        near = 9 / zoom;
      p.Walls.forEach((w, i) => {
        const d = distance(pt, w.A, w.B);
        if (d < near) {
          near = d;
          best = i;
        }
      });
      for (const m of marks) {
        const rad = (m.Angle * Math.PI) / 180,
          end = { X: m.X + Math.cos(rad) * m.Width, Y: m.Y + Math.sin(rad) * m.Width },
          d = m.Kind === "Door" ? distance(pt, m, end) : Math.hypot(pt.X - m.X, pt.Y - m.Y) - m.Size / 2;
        if (d < near + 4 / zoom) {
          near = d;
          mark = m.ID;
        }
      }
      if (mark) void change({ Marks: marks.filter((m) => m.ID !== mark) });
      else if (best >= 0) void walls(p.Walls.filter((_, i) => i !== best));
      return;
    }
    if (mode === "Door") {
      void change({ Marks: [...marks, door(pt)] });
      return;
    }
    if (mode === "Label") {
      const txt = text.trim();
      if (!txt) {
        fail(t("Type the label text first"));
        return;
      }
      fail("");
      void change({
        Marks: [...marks, { ID: crypto.randomUUID(), Kind: "Label", Text: txt.slice(0, 120), Angle: 0, Width: 0, Size: size, Flip: false, ...pt }],
      });
      return;
    }
    if (mode === "Room" && start) {
      if (pt.X === start.X || pt.Y === start.Y) return;
      const corners = [start, { X: pt.X, Y: start.Y }, pt, { X: start.X, Y: pt.Y }];
      void walls([...p.Walls, ...corners.map((A, i) => ({ A, B: corners[(i + 1) % 4] }))]);
      mark(undefined);
      return;
    }
    if (!start) {
      mark(pt);
      setMeasured(undefined);
      return;
    }
    const length = Math.hypot(pt.X - start.X, pt.Y - start.Y);
    if (!length) {
      mark(undefined); // clicking the same point ends a chain
      return;
    }
    if (mode === "Wall" || mode === "Line") {
      void walls([...p.Walls, { A: start, B: pt }]);
      mark(mode === "Line" ? pt : undefined);
      return;
    }
    if (mode === "Measure") setMeasured([start, pt]);
    else edit({ Scale: dist / length });
    mark(undefined);
  }

  // ---------- Pointer gestures ----------
  function down(e: React.PointerEvent<SVGSVGElement>) {
    const el = e.target as Element;
    if (mode === "Pan" || e.button === 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      gesture.current = { kind: "pan", x: e.clientX, y: e.clientY, v: view };
      return;
    }
    if (e.button !== 0 || armed) return;
    const at = raw(e);
    if (!at) return;
    const handle = el.closest("[data-handle]")?.getAttribute("data-handle"),
      device = el.closest("[data-device]")?.getAttribute("data-device"),
      link = el.closest("[data-cable]")?.getAttribute("data-cable");
    if (mode === "Connect") {
      if (device) void connectTo(device);
      suppressClick.current = true;
      return;
    }
    if (mode !== "Move") return;
    suppressClick.current = true;
    if (handle && chosen.size === 1) {
      const id = [...chosen][0];
      e.currentTarget.setPointerCapture(e.pointerId);
      gesture.current = { kind: handle === "rotate" ? "rotate" : "size", id };
      return;
    }
    if (device) {
      pick("");
      const next = e.shiftKey
        ? chosen.has(device)
          ? sel.filter((x) => x !== device)
          : [...sel, device]
        : chosen.has(device)
          ? sel
          : [device];
      select(next);
      if (!e.shiftKey) {
        e.currentTarget.setPointerCapture(e.pointerId);
        gesture.current = { kind: "move", from: at, moved: false };
      }
      return;
    }
    if (link) {
      pick(link);
      select([]);
      return;
    }
    pick("");
    if (!e.shiftKey) select([]);
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { kind: "box", from: at };
  }
  function moveGesture(e: React.PointerEvent<SVGSVGElement>) {
    const g = gesture.current;
    if (!g) {
      setHover(locate(e));
      return;
    }
    if (g.kind === "pan") {
      const r = e.currentTarget.getBoundingClientRect(),
        k = g.v.w / r.width;
      setView(bound({ ...g.v, x: g.v.x - (e.clientX - g.x) * k, y: g.v.y - (e.clientY - g.y) * k }));
      return;
    }
    const at = raw(e);
    if (!at) return;
    if (g.kind === "move") {
      let dx = at.X - g.from.X,
        dy = at.Y - g.from.Y;
      if (step) {
        dx = Math.round(dx / step) * step;
        dy = Math.round(dy / step) * step;
      }
      if (Math.abs(dx) + Math.abs(dy) > 0) g.moved = true;
      live$.current.delta = { X: dx, Y: dy };
      setDelta(live$.current.delta);
    } else if (g.kind === "box") {
      live$.current.box = [g.from, at];
      setBox(live$.current.box);
    }
    else {
      const d = nodes.get(g.id);
      if (!d) return;
      if (g.kind === "size") {
        const s = Math.max(Math.abs(at.X - d.X), Math.abs(at.Y - d.Y)) / TILE;
        live$.current.transform = { id: g.id, Size: Math.round(Math.min(4, Math.max(0.5, s)) * 20) / 20 };
        setTransform(live$.current.transform);
      } else {
        let a = (Math.atan2(at.Y - d.Y, at.X - d.X) * 180) / Math.PI + 90;
        if (!e.altKey) a = Math.round(a / 15) * 15;
        live$.current.transform = { id: g.id, Angle: ((Math.round(a) % 360) + 360) % 360 };
        setTransform(live$.current.transform);
      }
    }
  }
  function up() {
    const g = gesture.current;
    gesture.current = undefined;
    const { delta, transform, box } = live$.current;
    live$.current = {};
    if (!g) return;
    if (g.kind === "move" && g.moved && delta) {
      void commit({ Devices: moveDevices(site.Devices, chosen, delta.X, delta.Y, step) });
    } else if (g.kind === "box" && box) {
      const [a, b] = box,
        x1 = Math.min(a.X, b.X),
        x2 = Math.max(a.X, b.X),
        y1 = Math.min(a.Y, b.Y),
        y2 = Math.max(a.Y, b.Y);
      const inside = p.Devices.filter((d) => d.X >= x1 && d.X <= x2 && d.Y >= y1 && d.Y <= y2).map((d) => d.ID);
      select((s) => [...new Set([...s, ...inside])]);
    } else if ((g.kind === "size" || g.kind === "rotate") && transform) {
      const { id, ...patch } = transform;
      updateDevice(id, patch);
    }
    setDelta(undefined);
    setTransform(undefined);
    setBox(undefined);
  }

  const preview = start && hover && mode !== "Route" && mode !== "Move" && mode !== "Connect" ? hover : undefined;
  const metres = (a: Point, b: Point) => (Math.hypot(a.X - b.X, a.Y - b.Y) * p.Scale).toFixed(2) + " m";
  const help: Record<Mode, string> = {
    Move: "Drag components to move them. Shift-click or drag a box to select several. Handles resize and rotate.",
    Connect: from ? "Click the second component." : "Click the first component of the connection.",
    Wall: start ? "Click the end point." : "Click the first point.",
    Line: start ? "Click the next corner. Right-click, Esc or click the same point to finish." : "Click the first corner.",
    Room: start ? "Click the opposite corner." : "Click the first corner.",
    Erase: "Click a wall, door or label to remove it.",
    Door: "Click on a wall to place a door. It lines up with the wall.",
    Label: "Type the text, then click where it goes.",
    Measure: start ? "Click the second point." : "Click the first point.",
    Route: "Select a cable and click bends in order. Installed length stays manual.",
    Calibrate: start ? "Click the other end of the reference line." : "Click the start of a line of known length.",
    Pan: "Drag to move around. Use the mouse wheel to zoom.",
  };
  const totalMetres = p.Walls.reduce((s, w) => s + Math.hypot(w.A.X - w.B.X, w.A.Y - w.B.Y), 0) * p.Scale;
  const single = chosen.size === 1 && mode === "Move" ? nodes.get([...chosen][0]) : undefined;
  const planned = p.Devices.filter((d) => d.Status === "Proposed").length;

  return (
    <div className={"designer" + (fullscreen ? " fullscreen" : "")} ref={rootRef}>
      <div className="planbar">
        <div className="row segmented" role="toolbar" aria-label={t("Drawing tools")}>
          {modes.map(([m, label, title]) => (
            <button
              key={m}
              title={t(title)}
              aria-pressed={m === mode}
              className={m === mode ? "primary" : ""}
              onClick={() => {
                tool(m);
                mark(undefined);
                setFrom("");
              }}
            >
              {t(label)}
            </button>
          ))}
        </div>
        <div className="row segmented" aria-label={t("History and view")}>
          <button title={t("Undo") + " (Ctrl+Z)"} disabled={!past.length && !p.Walls.length} onClick={undo}>
            {t("Undo")}
          </button>
          <button title={t("Redo") + " (Ctrl+Y)"} disabled={!future.length} onClick={redo}>
            {t("Redo")}
          </button>
          <button title={t("Zoom out")} aria-label={t("Zoom out")} onClick={() => zoomBy(1.25)} disabled={view.w >= 1000}>
            −
          </button>
          <span className="zoom">{Math.round(zoom * 100)}%</span>
          <button title={t("Zoom in")} aria-label={t("Zoom in")} onClick={() => zoomBy(0.8)} disabled={view.w <= 62.5}>
            +
          </button>
          <button title={t("Fit to view")} onClick={() => setView(full)}>
            {t("Fit")}
          </button>
          <button
            title={t(fullscreen ? "Exit full screen" : "Full screen")}
            aria-label={t(fullscreen ? "Exit full screen" : "Full screen")}
            onClick={() =>
              void (document.fullscreenElement ? document.exitFullscreen() : rootRef.current?.requestFullscreen())
            }
          >
            {fullscreen ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div className="row planoptions">
        {mode === "Connect" && (
          <>
            <label>
              {t("Type")}
              <select value={medium} onChange={(e) => setMedium(e.target.value)}>
                {media.map((m) => (
                  <option key={m} value={m}>
                    {t(m)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Label")}
              <input value={cableLabel} maxLength={60} placeholder="Uplink 1" onChange={(e) => setCableLabel(e.target.value)} />
            </label>
            {from && (
              <span className="chip">
                {t("From")}: {nodes.get(from)?.Name}{" "}
                <button onClick={() => setFrom("")}>{t("Cancel")}</button>
              </span>
            )}
          </>
        )}
        {mode === "Route" && (
          <>
            <select aria-label={t("Cable route")} value={cable} onChange={(e) => pick(e.target.value)}>
              <option value="">{t("Choose cable")}</option>
              {p.Cables.map((c) => (
                <option key={c.ID} value={c.ID}>
                  {nodes.get(c.From)?.Name} {c.PortA} → {nodes.get(c.To)?.Name} {c.PortB}
                  {c.Label ? " · " + c.Label : ""}
                </option>
              ))}
            </select>
            {selected && (
              <>
                <span>
                  {t("Plan length")} {lengthMetres(cablePath(selected, nodes), p.Scale).toFixed(2)} m
                </span>
                <button
                  disabled={!selected.Route?.length}
                  onClick={() => updateCable({ Route: selected.Route?.slice(0, -1) })}
                >
                  {t("Undo bend")}
                </button>
              </>
            )}
          </>
        )}
        {mode === "Door" && (
          <>
            <label>
              {t("Door width (m)")}
              <input
                type="number"
                min=".5"
                max="5"
                step=".05"
                value={doorMetres}
                onChange={(e) => setDoorMetres(Math.max(0.1, +e.target.value || 0.9))}
              />
            </label>
            <label className="check">
              <input type="checkbox" checked={flip} onChange={() => setFlip(!flip)} />
              {t("Opens the other way")}
            </label>
          </>
        )}
        {mode === "Label" && (
          <>
            <label>
              {t("Label text")}
              <input value={text} maxLength={120} placeholder="Server room" onChange={(e) => setText(e.target.value)} />
            </label>
            <label>
              {t("Size")}
              <select value={size} onChange={(e) => setSize(+e.target.value)}>
                {(
                  [
                    ["Small", 11],
                    ["Medium", 16],
                    ["Large", 24],
                    ["Title", 36],
                  ] as const
                ).map(([n, v]) => (
                  <option key={n} value={v}>
                    {t(n)}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {mode === "Calibrate" && (
          <label>
            {t("Reference (m)")}
            <input type="number" min=".01" step=".01" value={dist} onChange={(e) => setDist(+e.target.value)} />
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={snap} onChange={() => grid(!snap)} />
          {t("Snap to grid")}
        </label>
        <label className="check">
          <input type="checkbox" checked={orthogonal} onChange={() => setOrthogonal(!orthogonal)} />
          {t("Straight walls")}
        </label>
        <label className="check">
          <input type="checkbox" checked={labels} onChange={() => showLabels(!labels)} />
          {t("Device labels")}
        </label>
        <button
          disabled={!p.Walls.length}
          onClick={() => {
            if (window.confirm(t("Remove all walls on this floor?") + " (" + p.Walls.length + ")")) void walls([]);
          }}
        >
          {t("Clear walls")}
        </button>
      </div>
      <p className="planhelp">
        {t(help[mode])} {t("Grid")} {(p.Scale * GRID).toFixed(3)} m · {p.Walls.length} {t("walls")} ·{" "}
        {marks.filter((m) => m.Kind === "Door").length} {t("doors")} · {totalMetres.toFixed(1)} m · {p.Devices.length}{" "}
        {t("components")} ({planned} {t("planned")})
        {measured && <b> · {t("Measured")} {metres(measured[0], measured[1])}</b>}
      </p>
      <div className="designerBody">
        <Palette
          open={paletteOpen}
          toggle={() => {
            localStorage.setItem("vision-palette", paletteOpen ? "closed" : "open");
            setPaletteOpen(!paletteOpen);
          }}
          armed={armed}
          arm={arm}
        />
        <div className="canvasWrap">
          <svg
            ref={svgRef}
            className={"drawing tool-" + mode.toLowerCase() + (armed ? " armed" : "")}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            aria-label={t("Floor plan")}
            onPointerMove={moveGesture}
            onPointerLeave={() => setHover(undefined)}
            onPointerDown={down}
            onPointerUp={up}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(DRAG_TYPE)) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
              }
            }}
            onDrop={(e) => {
              const id = e.dataTransfer.getData(DRAG_TYPE),
                entry = palette.find((x) => x.id === id),
                at = locate(e);
              if (!entry || !at) return;
              e.preventDefault();
              setPending({ entry, at });
            }}
            onContextMenu={(e) => {
              if (start) {
                e.preventDefault();
                mark(undefined);
              }
            }}
            onClick={(e) => {
              const pt = locate(e);
              if (!pt) return;
              if (armed) {
                const entry = palette.find((x) => x.id === armed);
                if (entry) setPending({ entry, at: pt });
                arm("");
                return;
              }
              if (suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              place(pt);
            }}
          >
            <defs>
              <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r=".8" fill="currentColor" opacity=".32" />
              </pattern>
            </defs>
            {p.Background && <image href={p.Background} width="1000" height="650" opacity=".55" />}
            <rect width="1000" height="650" fill="url(#grid)" />
            {p.Walls.map(({ A, B }, i) => (
              <line
                key={i}
                className="wall"
                x1={A.X}
                y1={A.Y}
                x2={B.X}
                y2={B.Y}
                stroke="currentColor"
                strokeWidth={Math.max(1.2, 5 / Math.sqrt(zoom))}
                strokeLinecap="round"
              >
                <title>{metres(A, B)}</title>
              </line>
            ))}
            {marks.map((m) => (
              <Marker key={m.ID} m={m} />
            ))}
            {mode === "Door" && hover && <Marker m={door(hover)} ghost />}
            {p.Cables.map((c) => {
              const path = cablePath(c, nodes);
              if (path.length < 2) return null;
              const points = path.map((pt) => pt.X + "," + pt.Y).join(" ");
              const anchor = labelAnchor(path);
              return (
                <g
                  key={c.ID}
                  data-cable={c.ID}
                  className={"planCable " + cableStyle(c.Medium) + (selected === c ? " selected" : "")}
                >
                  <polyline className="hit" points={points} />
                  <polyline className="line" points={points} />
                  {c.Label && (
                    <text
                      className="cableLabel"
                      x={anchor.X + (anchor.vertical ? 6 : 0)}
                      y={anchor.Y - (anchor.vertical ? 0 : 6)}
                      textAnchor={anchor.vertical ? "start" : "middle"}
                    >
                      {c.Label}
                    </text>
                  )}
                  <title>
                    {[t(cableStyle(c.Medium) === "fiber" ? "Fiber" : cableStyle(c.Medium) === "wireless" ? "Wireless" : "Ethernet"), c.Label, c.PortA && c.PortA + " — " + c.PortB]
                      .filter(Boolean)
                      .join(" · ")}
                  </title>
                </g>
              );
            })}
            {shown.map((d) => (
              <DeviceGlyph
                key={d.ID}
                d={d}
                live={live}
                chosen={chosen.has(d.ID) || from === d.ID}
                label={labels}
              />
            ))}
            {single && !single.Locked && (
              <g className="handles">
                <line
                  x1={single.X}
                  y1={single.Y - TILE * sizeOf(single)}
                  x2={single.X}
                  y2={single.Y - TILE * sizeOf(single) - 18}
                />
                <circle
                  data-handle="rotate"
                  cx={single.X}
                  cy={single.Y - TILE * sizeOf(single) - 22}
                  r={5}
                  aria-label={t("Rotate")}
                >
                  <title>{t("Drag to rotate. Hold Alt for free rotation.")}</title>
                </circle>
                <rect
                  data-handle="size"
                  x={single.X + TILE * sizeOf(single) - 1}
                  y={single.Y + TILE * sizeOf(single) - 1}
                  width={9}
                  height={9}
                  aria-label={t("Resize")}
                >
                  <title>{t("Drag to resize")}</title>
                </rect>
              </g>
            )}
            {box && (
              <rect
                className="marquee"
                x={Math.min(box[0].X, box[1].X)}
                y={Math.min(box[0].Y, box[1].Y)}
                width={Math.abs(box[1].X - box[0].X)}
                height={Math.abs(box[1].Y - box[0].Y)}
              />
            )}
            {preview && start && (
              <g className="preview">
                {mode === "Room" ? (
                  <rect
                    x={Math.min(start.X, preview.X)}
                    y={Math.min(start.Y, preview.Y)}
                    width={Math.abs(preview.X - start.X)}
                    height={Math.abs(preview.Y - start.Y)}
                  />
                ) : (
                  <line x1={start.X} y1={start.Y} x2={preview.X} y2={preview.Y} />
                )}
                <text x={preview.X + 10 / zoom} y={preview.Y - 10 / zoom} fontSize={13 / zoom}>
                  {mode === "Room"
                    ? (Math.abs(preview.X - start.X) * p.Scale).toFixed(2) +
                      " × " +
                      (Math.abs(preview.Y - start.Y) * p.Scale).toFixed(2) +
                      " m"
                    : metres(start, preview)}
                </text>
              </g>
            )}
            {measured && (
              <g className="preview measured">
                <line x1={measured[0].X} y1={measured[0].Y} x2={measured[1].X} y2={measured[1].Y} />
                <text
                  x={(measured[0].X + measured[1].X) / 2}
                  y={(measured[0].Y + measured[1].Y) / 2 - 8 / zoom}
                  fontSize={13 / zoom}
                  textAnchor="middle"
                >
                  {metres(measured[0], measured[1])}
                </text>
              </g>
            )}
            {start && <circle cx={start.X} cy={start.Y} r={5 / Math.sqrt(zoom)} fill="var(--draw-select)" />}
          </svg>
          <ul className="planlegend" aria-label={t("Legend")}>
            <li>
              <i className="sw live" /> {t("Ring: live adapter reading")}
            </li>
            <li>
              <i className="sw planned" /> {t("Dashed tile: planned, not monitored")}
            </li>
            <li>
              <i className="sw ethernet" /> {t("Ethernet")}
            </li>
            <li>
              <i className="sw fiber" /> {t("Fiber")}
            </li>
            <li>
              <i className="sw wireless" /> {t("Wireless")}
            </li>
          </ul>
        </div>
        <Inspector
          devices={p.Devices.filter((d) => chosen.has(d.ID))}
          cable={mode === "Move" || mode === "Connect" || mode === "Route" ? selected : undefined}
          nodes={nodes}
          live={live}
          planLength={selected ? lengthMetres(cablePath(selected, nodes), p.Scale) : undefined}
          update={updateDevice}
          updateCable={updateCable}
          alignTo={alignTo}
          lock={lockSelected}
          duplicateSelected={() => void paste(p.Devices.filter((d) => chosen.has(d.ID)))}
          remove={() => void removeSelected()}
          removeCable={removeCable}
        />
      </div>
      <div className="planimport">
        <label>
          {t("Background (PNG or JPEG)")}
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              fail("");
              if (f.size > 5500000) {
                fail(t("Choose an image below 5.5 MB"));
                return;
              }
              const r = new FileReader();
              r.onload = () => edit({ Background: String(r.result) });
              r.onerror = () => fail(t("Image read failed"));
              r.readAsDataURL(f);
            }}
          />
        </label>
        {p.Background && <button onClick={() => edit({ Background: "" })}>{t("Remove background")}</button>}
        <DxfImport
          walls={p.Walls.length}
          apply={async (next, scale, replace) => {
            const before = nowShape();
            const ok = await edit({ Walls: replace ? next : [...p.Walls, ...next], Scale: scale });
            if (ok) {
              remember({ shape: before });
              setView(full);
            }
            return ok;
          }}
        />
      </div>
      {error && <strong role="alert">{error}</strong>}
      {pending && (
        <PlaceDialog
          pending={pending}
          all={site.Devices}
          floor={floor}
          cancel={() => setPending(undefined)}
          place={(how, v) => void placePending(how, v)}
        />
      )}
    </div>
  );
}

function DeviceGlyph({ d, live, chosen, label }: { d: Device; live: Snapshot; chosen: boolean; label: boolean }) {
  const Icon = categoryIcon[classify(d.Kind, d.Name)];
  const s = sizeOf(d),
    planned = d.Status === "Proposed",
    monitored = !planned && !!d.LocalAdapter;
  return (
    <g
      data-device={d.ID}
      className={
        "planDevice cat-" +
        classify(d.Kind, d.Name) +
        (planned ? " planned" : "") +
        (chosen ? " selected" : "") +
        (d.Locked ? " locked" : "")
      }
      transform={`translate(${d.X} ${d.Y})`}
    >
      <g transform={`rotate(${d.Angle ?? 0}) scale(${s})`}>
        {monitored && (
          <circle r="23" fill="none" strokeWidth="5" stroke={colour(live.get(d.LocalAdapter))} className="ring" />
        )}
        <rect className="tile" x={-TILE} y={-TILE} width={TILE * 2} height={TILE * 2} rx="8" />
        <Icon x={-10} y={-10} width={20} height={20} className="glyph" strokeWidth={2} />
      </g>
      {d.Locked && <Lock className="lockBadge" x={TILE * s - 6} y={-TILE * s - 6} width={12} height={12} />}
      <title>
        {d.Name} · {d.Kind}
        {planned ? " · Planned" : ""}
      </title>
      {label && (
        <text className="deviceLabel" y={TILE * s + 16} textAnchor="middle">
          {d.Name}
        </text>
      )}
    </g>
  );
}

function Marker({ m, ghost }: { m: Mark; ghost?: boolean }) {
  const W = m.Width,
    s = m.Flip ? 1 : -1;
  if (m.Kind === "Label")
    return (
      <text
        className={"planlabel" + (ghost ? " ghost" : "")}
        x={m.X}
        y={m.Y}
        fontSize={m.Size}
        textAnchor="middle"
        dominantBaseline="middle"
        transform={m.Angle ? `rotate(${m.Angle} ${m.X} ${m.Y})` : undefined}
      >
        {m.Text}
      </text>
    );
  return (
    <g className={"door" + (ghost ? " ghost" : "")} transform={`translate(${m.X} ${m.Y}) rotate(${m.Angle})`}>
      <line className="gap" x1={0} y1={0} x2={W} y2={0} />
      <path className="swing" d={`M ${W} 0 A ${W} ${W} 0 0 ${m.Flip ? 1 : 0} 0 ${s * W}`} />
      <line className="leaf" x1={0} y1={0} x2={0} y2={s * W} />
      <title>Door</title>
    </g>
  );
}
