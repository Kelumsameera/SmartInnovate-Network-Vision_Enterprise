import { useMemo, useState } from "react";
import { Maximize } from "lucide-react";
import { CableGraph } from "./graph";
import { useLanguage } from "./locale";
import type { Adapter, Plan } from "./model";
import type { Go } from "./Navigation";
import { NetworkMap } from "./NetworkMap";
import { inferredPeers, subnetPeers } from "./peers";
import {
  HOST_LIMIT,
  hostGraph,
  hostStates,
  layouts,
  planGraph,
  type Layout,
} from "./scene";
import { evaluate } from "./status";

export function Topology({
  items,
  now,
  p,
  go,
  large = false,
}: {
  items: Adapter[];
  now: number;
  p: Plan;
  go: Go;
  large?: boolean;
}) {
  const { t } = useLanguage();
  const [manual, mode] = useState(p.Devices.length > 0),
    [layout, arrange] = useState<Layout>("Tiers"),
    [origin, start] = useState(""),
    [end, finish] = useState("");
  const nodes = useMemo(() => new Map(p.Devices.map((d) => [d.ID, d])), [p]);
  const root = nodes.has(origin) ? origin : (p.Devices[0]?.ID ?? "");
  const trace = useMemo(() => new CableGraph(p), [p]);
  const hops = useMemo(() => trace.trace(root, end), [trace, root, end]);
  const traced = useMemo(() => new Set(hops.map((h) => h.c.ID)), [hops]);
  const options = p.Devices.map((d) => (
    <option key={d.ID} value={d.ID}>
      {d.Name}
    </option>
  ));
  const expand = !large && (
    <button aria-label="Expand topology" onClick={() => go(9)}>
      <Maximize />
    </button>
  );
  return (
    <div className={"topology card " + (large ? "large" : "")}>
      <div className="tabs">
        <button
          className={!manual ? "selected" : ""}
          aria-pressed={!manual}
          onClick={() => mode(false)}
        >
          {t("Live Network Topology")}
        </button>
        <button
          className={manual ? "selected" : ""}
          aria-pressed={manual}
          onClick={() => mode(true)}
        >
          {t("Cable Map")}
        </button>
        <button onClick={() => go(5)}>3D Digital Twin</button>
        <button onClick={() => go(0)}>{t("Traffic Flow")}</button>
      </div>
      {large && manual && (
        <>
          <div className="row">
            <label>
              Layout
              <select
                aria-label="Layout"
                value={layout}
                onChange={(e) => arrange(e.target.value as Layout)}
              >
                {layouts.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              From
              <select value={root} onChange={(e) => start(e.target.value)}>
                {options}
              </select>
            </label>
            <label>
              Trace to
              <select
                aria-label="Trace to"
                value={end}
                onChange={(e) => finish(e.target.value)}
              >
                <option value="">Choose endpoint</option>
                {options}
              </select>
            </label>
          </div>
          {end && (
            <div>
              {hops.length
                ? hops.map(({ from, to, c }) => (
                    <code key={c.ID}>
                      {nodes.get(from)?.Name} [
                      {from === c.From ? c.PortA : c.PortB}] - {c.Medium} -{" "}
                      {nodes.get(to)?.Name} [{to === c.To ? c.PortB : c.PortA}]
                    </code>
                  ))
                : "No route between distinct devices"}
            </div>
          )}
        </>
      )}
      {manual ? (
        <CableMap
          {...{ p, items, now, layout, root, traced }}
          actions={expand}
        />
      ) : (
        <HostMap {...{ items, now }} actions={expand} />
      )}
    </div>
  );
}

function CableMap({
  p,
  items,
  now,
  layout,
  root,
  traced,
  actions,
}: {
  p: Plan;
  items: Adapter[];
  now: number;
  layout: Layout;
  root: string;
  traced: ReadonlySet<string>;
  actions: React.ReactNode;
}) {
  const { t } = useLanguage();
  const graph = useMemo(() => planGraph(p), [p]);
  const states = useMemo(() => evaluate(p, items, now), [p, items, now]);
  const peers = useMemo(
    () => [...inferredPeers(p, items, now), ...subnetPeers(p)],
    [p, items, now],
  );
  return (
    <>
      {peers.length > 0 && (
        <small className="maplegend">
          {t(
            "Dashed line: discovered connection (same subnet or SNMP neighbour), not a recorded cable",
          )}
        </small>
      )}
      <NetworkMap
        {...{ graph, states, layout, traced, actions }}
        root={layout === "Tiers" || layout === "Floor" ? "" : root}
        inferred={peers}
        empty="Add devices in Inventory and connect them in Cable Management to see the network map."
      />
    </>
  );
}

function HostMap({
  items,
  now,
  actions,
}: {
  items: Adapter[];
  now: number;
  actions: React.ReactNode;
}) {
  // Geometry follows the adapter set, not every reading.
  const shape = JSON.stringify(
    items.map((a) => [a.Name, a.Up, a.Addresses[0], a.Source]),
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const graph = useMemo(() => hostGraph(items), [shape]);
  const states = useMemo(() => hostStates(items, now), [items, now]);
  return (
    <>
      <NetworkMap {...{ graph, states, actions }} layout="Tree" />
      {items.length > HOST_LIMIT && (
        <small>
          Showing {HOST_LIMIT} of {items.length} interfaces
        </small>
      )}
    </>
  );
}
