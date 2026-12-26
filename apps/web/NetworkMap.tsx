import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  LocateFixed,
  Minus,
  Pause,
  Play,
  Plus,
} from "lucide-react";
import { MapPainter, scheduler, type Halo, type Viewport } from "./animation";
import { useLanguage } from "./locale";
import { rate } from "./metrics";
import { flow } from "./model";
import {
  buildScene,
  type Box,
  type Graph,
  type Layout,
  type MapLink,
  type MapNode,
  type Wire as WirePath,
} from "./scene";
import {
  percent,
  speed,
  statusLabel,
  type Category,
  type Evaluation,
  type LinkState,
  type NodeState,
  type Status,
} from "./status";

export { categoryIcon } from "./icons";
import { categoryIcon } from "./icons";
const glyph: Record<Status, string> = {
  online: "✓",
  warning: "!",
  offline: "×",
  unknown: "?",
};
const unknownLink: LinkState = {
  status: "unknown",
  detail: "No measurement source for this cable",
};
const unknownNode: NodeState = {
  status: "unknown",
  detail: "No monitoring source",
};
const fit = (name: string, w: number) => {
  const n = Math.floor((w - 70) / 8);
  return name.length > n ? name.slice(0, n - 1) + "…" : name;
};

const Node = memo(function Node({
  node,
  box,
  status,
  links,
  hot,
  tab,
}: {
  node: MapNode;
  box: Box;
  status: Status;
  links: number;
  hot: boolean;
  tab: boolean;
}) {
  const Icon = categoryIcon[node.category],
    left = -box.w / 2;
  return (
    <g
      className={`node ${status} ${node.category} ${hot ? "hot" : ""}`}
      transform={`translate(${box.x} ${box.y})`}
      data-node={node.id}
      tabIndex={tab ? 0 : -1}
      role="img"
      aria-label={`${node.name}, ${node.type}, ${statusLabel[status]}, ${links} links`}
    >
      <rect
        className="pill"
        x={left}
        y={-box.h / 2}
        width={box.w}
        height={box.h}
        rx={box.h / 2}
      />
      <circle className="badge" cx={left + 24} r="17" />
      <Icon x={left + 14} y={-10} width={20} height={20} />
      <text className="name" x={left + 48} y={-3}>
        {fit(node.name, box.w)}
      </text>
      <text className="type" x={left + 48} y={13}>
        {fit(node.type, box.w)}
      </text>
      <circle className="mark" cx={-left - 14} cy={-box.h / 2 + 4} r="8" />
      <text className="glyph" x={-left - 14} y={-box.h / 2 + 8}>
        {glyph[status]}
      </text>
    </g>
  );
});

const Wire = memo(function Wire({
  link,
  wire,
  status,
  width,
  label,
  hot,
  traced,
  tab,
}: {
  link: MapLink;
  wire: WirePath;
  status: Status;
  width: number;
  label: string;
  hot: boolean;
  traced: boolean;
  tab: boolean;
}) {
  const d = "M" + wire.points.map((p) => p.x + " " + p.y).join("L");
  return (
    <g
      className={`wire ${status} ${hot ? "hot" : ""} ${traced ? "traced" : ""}`}
      data-link={link.id}
      tabIndex={tab ? 0 : -1}
      role="img"
      aria-label={label}
    >
      <path className="line" d={d} style={{ strokeWidth: width }} />
      <path className="hit" d={d} />
    </g>
  );
});

const Ports = memo(function Ports({ wires }: { wires: WirePath[] }) {
  return (
    <g className="portNames" aria-hidden="true">
      {wires.map((w, i) =>
        w.labels.map(
          (l, j) =>
            l.text && (
              <text
                key={i + "/" + j}
                transform={`translate(${l.x} ${l.y})${l.vertical ? " rotate(-90)" : ""}`}
                textAnchor={
                  l.vertical && w.points[j ? w.points.length - 2 : 1].y > l.y
                    ? "end"
                    : "start"
                }
              >
                {l.text}
              </text>
            ),
        ),
      )}
    </g>
  );
});

type Target = { kind: "node" | "link"; id: string; x: number; y: number };

/** Steps focus through one group so a large map is a single tab stop per group. */
function step(e: KeyboardEvent, ids: string[], current: string) {
  const i = ids.indexOf(current);
  const next = {
    ArrowRight: i + 1,
    ArrowDown: i + 1,
    ArrowLeft: i - 1,
    ArrowUp: i - 1,
    Home: 0,
    End: ids.length - 1,
  }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  return ids[Math.max(0, Math.min(ids.length - 1, next))];
}

const inferredId = (p: InferredLink) =>
  "inferred:" + p.from + "/" + p.to + "/" + (p.port ?? "");
const noLinks: InferredLink[] = [];
interface InferredLink {
  from: string;
  to: string;
  port?: string;
  protocol: string;
}
export function NetworkMap({
  graph,
  states,
  layout,
  root,
  traced,
  inferred = noLinks,
  empty,
  actions,
}: {
  graph: Graph;
  states: Evaluation;
  layout: Layout;
  root?: string;
  traced?: ReadonlySet<string>;
  inferred?: InferredLink[];
  empty?: ReactNode;
  actions?: ReactNode;
}) {
  const { t } = useLanguage();
  const surface = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    painter = useRef<MapPainter>(null),
    nodeLayer = useRef<SVGSVGElement>(null),
    wireLayer = useRef<SVGSVGElement>(null),
    drag = useRef<{
      x: number;
      y: number;
      dx: number;
      dy: number;
      moved: boolean;
    }>(null);
  const [size, resize] = useState({ w: 0, h: 0 }),
    [manual, move] = useState<Viewport>(),
    [target, aim] = useState<Target>(),
    [activeNode, setNode] = useState(""),
    [activeLink, setLink] = useState("");
  const paused = useSyncExternalStore(
      scheduler.subscribe,
      () => scheduler.paused,
    ),
    reduced = useSyncExternalStore(
      scheduler.subscribe,
      () => scheduler.reduced,
    );
  // Discovered links join the layout so they are ranked and routed like cables.
  const scene = useMemo(
    () =>
      buildScene(
        {
          nodes: graph.nodes,
          links: [
            ...graph.links,
            ...inferred.map((p) => ({
              id: inferredId(p),
              from: p.from,
              to: p.to,
              portA: "",
              portB: "",
              medium: p.protocol,
            })),
          ],
        },
        layout,
        root,
      ),
    [graph, inferred, layout, root],
  );
  const index = useMemo(() => {
    const nodes = new Map(graph.nodes.map((n) => [n.id, n])),
      near = new Map<string, MapLink[]>(graph.nodes.map((n) => [n.id, []]));
    for (const l of graph.links) {
      near.get(l.from)?.push(l);
      near.get(l.to)?.push(l);
    }
    return {
      nodes,
      near,
      links: new Map(graph.links.map((l) => [l.id, l])),
      nodeIds: graph.nodes.map((n) => n.id),
      linkIds: graph.links
        .filter((l) => scene.wires.has(l.id))
        .map((l) => l.id),
      wires: [...scene.wires.values()],
    };
  }, [graph, scene]);
  const fitted = useMemo(() => {
    const b = scene.bounds,
      k = Math.max(0.02, Math.min(size.w / b.w, size.h / b.h, 1.15));
    return {
      k,
      x: size.w / 2 - (b.x + b.w / 2) * k,
      y: size.h / 2 - (b.y + b.h / 2) * k,
    };
  }, [scene, size]);
  const view = manual ?? fitted;
  useEffect(() => move(undefined), [scene]);

  useEffect(() => {
    const el = surface.current!,
      p = new MapPainter(canvas.current!);
    painter.current = p;
    const remove = scheduler.add(p);
    const watch = new ResizeObserver(() =>
      resize({ w: el.clientWidth, h: el.clientHeight }),
    );
    watch.observe(el);
    // React wheel handlers are passive, so zoom needs a native listener.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomRef.current(Math.exp(-e.deltaY / 300), e.offsetX, e.offsetY);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      remove();
      watch.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, []);
  useEffect(() => {
    const halos: Halo[] = [];
    for (const [id, box] of scene.boxes) {
      const s = states.nodes.get(id)?.status;
      if (s === "warning" || s === "offline") halos.push({ ...box, status: s });
    }
    painter.current!.data(
      graph.links.flatMap((l) => {
        const wire = scene.wires.get(l.id),
          s = states.links.get(l.id);
        return wire && s ? [{ id: l.id, points: wire.points, ...s }] : [];
      }),
      halos,
    );
  }, [graph, scene, states]);
  // Runs after every render so theme, size and data reach the canvas together.
  useEffect(() => {
    painter.current!.look(view, size.w, size.h);
    const d = drag.current;
    if (d?.moved) painter.current!.shift(view.x + d.dx, view.y + d.dy);
    scheduler.wake(painter.current!);
  });

  function zoom(by: number, cx = size.w / 2, cy = size.h / 2) {
    const k = Math.min(4, Math.max(Math.min(0.1, fitted.k), view.k * by));
    move({
      k,
      x: cx - ((cx - view.x) * k) / view.k,
      y: cy - ((cy - view.y) * k) / view.k,
    });
  }
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  function pick(from: EventTarget): Pick<Target, "kind" | "id"> | undefined {
    const el = (from as Element).closest?.<SVGElement>(
      "[data-node],[data-link]",
    );
    if (!el) return;
    return el.dataset.node !== undefined
      ? { kind: "node", id: el.dataset.node }
      : { kind: "link", id: el.dataset.link! };
  }
  function focused(hit: Pick<Target, "kind" | "id">) {
    const points = scene.wires.get(hit.id)?.points;
    const at =
      hit.kind === "node"
        ? scene.boxes.get(hit.id)!
        : {
            x: (points![1].x + points!.at(-2)!.x) / 2,
            y: (points![1].y + points!.at(-2)!.y) / 2,
          };
    let x = at.x * view.k + view.x,
      y = at.y * view.k + view.y;
    if (x < 0 || y < 0 || x > size.w || y > size.h) {
      move({
        k: view.k,
        x: view.x + size.w / 2 - x,
        y: view.y + size.h / 2 - y,
      });
      x = size.w / 2;
      y = size.h / 2;
    }
    aim({ ...hit, x, y: y + (hit.kind === "node" ? 26 * view.k : 6) });
  }
  function keys(e: KeyboardEvent) {
    if (e.key === "Escape") {
      aim(undefined);
      return;
    }
    const hit = pick(e.target);
    if (!hit) return;
    const next = step(
      e,
      hit.kind === "node" ? index.nodeIds : index.linkIds,
      hit.id,
    );
    if (next === undefined) return;
    (hit.kind === "node" ? setNode : setLink)(next);
    surface.current
      ?.querySelector<SVGElement>(`[data-${hit.kind}="${CSS.escape(next)}"]`)
      ?.focus();
  }

  function slide(transform: string) {
    nodeLayer.current!.style.transform = transform;
    wireLayer.current!.style.transform = transform;
  }
  function drop() {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    slide("");
    move({ k: view.k, x: view.x + d.dx, y: view.y + d.dy });
  }

  const hotLinks = new Set<string>(),
    hotNodes = new Set<string>();
  if (target?.kind === "node" && index.nodes.has(target.id)) {
    hotNodes.add(target.id);
    for (const l of index.near.get(target.id)!) {
      hotLinks.add(l.id);
      hotNodes.add(l.from).add(l.to);
    }
  } else if (target && index.links.has(target.id)) {
    const l = index.links.get(target.id)!;
    hotLinks.add(l.id);
    hotNodes.add(l.from).add(l.to);
  }
  const firstNode = index.nodes.has(activeNode) ? activeNode : index.nodeIds[0],
    firstLink = index.links.has(activeLink) ? activeLink : index.linkIds[0];
  const place = `translate(${view.x} ${view.y}) scale(${view.k})`;
  const text = (id: string) => index.nodes.get(id)?.name ?? "";
  return (
    <div className="mapFrame">
      <div
        ref={surface}
        className={"netmap " + (hotNodes.size ? "focusing " : "") + (paused ? "paused" : "")}
        onPointerDown={(e) => {
          if (e.button === 0)
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              dx: 0,
              dy: 0,
              moved: false,
            };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d && e.buttons === 1) {
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y;
            if (!d.moved && Math.hypot(dx, dy) < 4) return;
            if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
            if (!d.moved) aim(undefined);
            Object.assign(d, { dx, dy, moved: true });
            // Move the finished layers. React renders once, on release.
            slide(`translate(${dx}px,${dy}px)`);
            painter.current!.shift(view.x + dx, view.y + dy);
            scheduler.wake(painter.current!);
            return;
          }
          const hit = pick(e.target);
          if (!hit) {
            if (target) aim(undefined);
            return;
          }
          const r = e.currentTarget.getBoundingClientRect();
          aim({ ...hit, x: e.clientX - r.left, y: e.clientY - r.top + 14 });
        }}
        onPointerUp={drop}
        onPointerCancel={drop}
        onPointerLeave={() => aim(undefined)}
        onFocus={(e) => {
          const hit = pick(e.target);
          if (hit && e.target.matches(":focus-visible")) focused(hit);
        }}
        onBlur={() => aim(undefined)}
        onKeyDown={keys}
      >
        <svg ref={nodeLayer} className="nodes">
          <g transform={place} role="group" aria-label={t("Devices")}>
            {graph.nodes.map((n) => (
              <Node
                key={n.id}
                node={n}
                box={scene.boxes.get(n.id)!}
                status={(states.nodes.get(n.id) ?? unknownNode).status}
                links={index.near.get(n.id)!.length}
                hot={hotNodes.has(n.id)}
                tab={n.id === firstNode}
              />
            ))}
            <Ports wires={index.wires} />
          </g>
        </svg>
        <canvas ref={canvas} aria-hidden="true" />
        <svg ref={wireLayer} className="wires">
          <g transform={place} role="group" aria-label={t("Cables")}>
            {inferred.map((p) => {
              const wire = scene.wires.get(inferredId(p));
              return (
                wire && (
                  <path
                    key={inferredId(p)}
                    className="inferred"
                    d={"M" + wire.points.map((q) => q.x + " " + q.y).join("L")}
                  >
                    <title>
                      {p.protocol === "Subnet"
                        ? `Discovered on the same subnet as the gateway (${p.port})`
                        : `Inferred ${p.protocol} neighbour on ${p.port} (unverified)`}
                    </title>
                  </path>
                )
              );
            })}
            {graph.links.map((l) => {
              const wire = scene.wires.get(l.id);
              if (!wire) return null;
              const s = states.links.get(l.id) ?? unknownLink;
              const bps = s.rates ? Math.max(s.rates.in, s.rates.out) : 0;
              return (
                <Wire
                  key={l.id}
                  link={l}
                  wire={wire}
                  status={s.status}
                  width={1.5 + Math.round(flow(bps)) / 6}
                  label={`Link ${text(l.from)} ${l.portA} to ${text(l.to)} ${l.portB}, ${statusLabel[s.status]}`}
                  hot={hotLinks.has(l.id)}
                  traced={!!traced?.has(l.id)}
                  tab={l.id === firstLink}
                />
              );
            })}
          </g>
        </svg>
        {target && hotNodes.size > 0 && (
          <div
            className="mapTip"
            role="tooltip"
            style={{
              left: Math.max(4, Math.min(target.x, size.w - 268)),
              ...(target.y > size.h * 0.6
                ? { bottom: size.h - target.y + 24 }
                : { top: target.y + 4 }),
            }}
          >
            {target.kind === "node" ? (
              <NodeTip
                node={index.nodes.get(target.id)!}
                state={states.nodes.get(target.id) ?? unknownNode}
                links={index.near.get(target.id)!.length}
              />
            ) : (
              <LinkTip
                link={index.links.get(target.id)!}
                state={states.links.get(target.id) ?? unknownLink}
                name={text}
              />
            )}
          </div>
        )}
        {!graph.nodes.length && <div className="mapEmpty">{empty}</div>}
      </div>
      <div className="controls">
        {actions}
        <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
          <Plus />
        </button>
        <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
          <Minus />
        </button>
        <button aria-label="Fit view" onClick={() => move(undefined)}>
          <LocateFixed />
        </button>
      </div>
      <div className="mapFoot">
        <button
          className="pause"
          aria-pressed={paused}
          disabled={reduced}
          onClick={() => scheduler.pause(!paused)}
        >
          {paused ? <Play /> : <Pause />}
          {t(paused ? "Resume animation" : "Pause animation")}
        </button>
        <ul className="legend">
          {(["online", "warning", "offline", "unknown"] as const).map((s) => (
            <li key={s}>
              <i className={"dot " + s}>{glyph[s]}</i>
              {t(statusLabel[s])}
            </li>
          ))}
          <li>
            <i className="lane in" />
            {t("Inbound")}
          </li>
          <li>
            <i className="lane out" />
            {t("Outbound")}
          </li>
        </ul>
        {reduced && <span>{t("Motion is off in system settings")}</span>}
      </div>
    </div>
  );
}

function NodeTip({
  node,
  state,
  links,
}: {
  node: MapNode;
  state: NodeState;
  links: number;
}) {
  return (
    <>
      <b>{node.name}</b>
      <dl>
        <dt>Type</dt>
        <dd>{node.type}</dd>
        <dt>IP</dt>
        <dd>{node.ip || "Not documented"}</dd>
        <dt>Status</dt>
        <dd>
          <i className={"dot " + state.status}>{glyph[state.status]}</i>
          {statusLabel[state.status]}
        </dd>
        <dt>Links</dt>
        <dd>{links}</dd>
      </dl>
      <p>{state.detail}</p>
    </>
  );
}
function LinkTip({
  link,
  state,
  name,
}: {
  link: MapLink;
  state: LinkState;
  name: (id: string) => string;
}) {
  const { status, rates, capacity, utilisation } = state;
  return (
    <>
      <b>
        {name(link.from)} {link.portA && <code>{link.portA}</code>}
        {" ↔ "}
        {name(link.to)} {link.portB && <code>{link.portB}</code>}
      </b>
      {status === "offline" ? (
        <p className="strong">Link down, no traffic</p>
      ) : rates ? (
        <dl>
          <dt>
            <i className="lane in" />
            In
          </dt>
          <dd>{rate(rates.in)}</dd>
          <dt>
            <i className="lane out" />
            Out
          </dt>
          <dd>{rate(rates.out)}</dd>
          <dt>Utilisation</dt>
          <dd>
            {utilisation === undefined
              ? "Port speed not documented"
              : `${percent(utilisation)} of ${speed(capacity!)}`}
          </dd>
        </dl>
      ) : (
        <p className="strong">No measured data</p>
      )}
      <p>
        {state.detail}
        {rates && `. In and out are relative to ${name(link.from)}.`}
      </p>
    </>
  );
}
