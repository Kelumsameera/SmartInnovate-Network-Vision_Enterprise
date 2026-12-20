import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Clock,
  Cpu,
  HardDrive,
  MemoryStick,
  Monitor,
  PackageX,
  Timer,
} from "lucide-react";
import { Bandwidth } from "./Bandwidth";
import { DeviceTable } from "./DeviceTable";
import { project } from "./Floors";
import { useLanguage } from "./locale";
import { rate, type Health } from "./metrics";
import { state, type Adapter, type Plan, type Site } from "./model";
import type { Go } from "./Navigation";
import {
  alerts,
  classify,
  evaluate,
  type Alert,
  type Evaluation,
} from "./status";
import { Topology } from "./Topology";
import { bridge } from "./transport";
import { Floor } from "./Views";

export function Dashboard({
  p,
  frames,
  now,
  go,
  range,
}: {
  p: Plan;
  frames: Adapter[][];
  now: number;
  go: Go;
  range: number;
}) {
  const { t } = useLanguage();
  const items = frames.at(-1) ?? none;
  const states = useMemo(() => evaluate(p, items, now), [p, items, now]);
  const measured = items
    .filter((a) => state(a, now) === "Measured")
    .sort((a, b) => b.Rx + b.Tx - a.Rx - a.Tx);
  const floor = useMemo(() => project(p, ""), [p]);
  return (
    <div className="dashboard">
      <header className="title">
        <h1>{t("Network operations")}</h1>
        <span>{p.Site}</span>
        <time>
          {new Date(now).toLocaleString("en-GB", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Colombo",
          })}{" "}
          (Asia/Colombo)
        </time>
      </header>
      <Kpis p={p} states={states} busiest={measured[0]} />
      <div className="primaryRow">
        <Topology items={items} now={now} p={p} go={go} />
        <Alerts list={alerts(p, states)} go={go} />
      </div>
      <div className="dataRow">
        <DeviceTable p={p} states={states} go={go} />
        <div className="stack">
          <Bandwidth frames={frames} now={now} range={range} />
          <SiteTraffic p={p} states={states} />
        </div>
      </div>
      <div className="supportRow">
        <Floor p={floor} go={go} />
        <div className="card">
          <h3>
            {t("Top Adapters")}
            <button onClick={() => go(0)}>{t("View all")}</button>
          </h3>
          {!measured.length && <p>Waiting for counters</p>}
          {measured.slice(0, 5).map((a) => (
            <div key={a.Name} className="band">
              <span title={a.Name}>{a.Name}</span>
              {rate(a.Rx + a.Tx)}
              <Meter
                value={a.Rx + a.Tx}
                max={measured[0].Rx + measured[0].Tx}
              />
            </div>
          ))}
        </div>
        <Gauges />
      </div>
    </div>
  );
}
const none: Adapter[] = [];

function Meter({ value, max }: { value: number; max: number }) {
  return (
    <div className="bar" aria-hidden="true">
      <i style={{ width: (100 * value) / (max || 1) + "%" }} />
    </div>
  );
}

/** Figures without a collector stay empty. They are never estimated. */
function Kpis({
  p,
  states,
  busiest,
}: {
  p: Plan;
  states: Evaluation;
  busiest?: Adapter;
}) {
  const { t } = useLanguage();
  const all = [...states.nodes.values()].map((s) => s.status),
    known = all.filter((s) => s !== "unknown").length,
    reachable = all.filter((s) => s === "online" || s === "warning").length;
  const link = p.Cables.flatMap((c) => {
    const r = states.links.get(c.ID)?.rates;
    return r ? [{ c, total: r.in + r.out }] : [];
  }).sort((a, b) => b.total - a.total)[0];
  const name = (id: string) => p.Devices.find((d) => d.ID === id)?.Name;
  const cards: [string, typeof Clock, string, string][] = [
    [
      "Devices reachable",
      Monitor,
      known ? `${reachable} / ${all.length}` : "–",
      known < all.length
        ? `${all.length - known} without a fresh reading`
        : all.length
          ? "All documented devices reporting"
          : "No devices documented",
    ],
    ["Average latency", Timer, "–", "Not measured, no latency collector"],
    ["Packet loss", PackageX, "–", "Not measured, no loss collector"],
    [
      "Throughput",
      Activity,
      link ? rate(link.total) : busiest ? rate(busiest.Rx + busiest.Tx) : "–",
      link
        ? `Busiest link: ${name(link.c.From)} to ${name(link.c.To)}`
        : busiest
          ? `Busiest adapter: ${busiest.Name}`
          : "No measured data",
    ],
  ];
  return (
    <div className="kpis">
      {cards.map(([label, Icon, value, note]) => (
        <div className="card kpi" key={label}>
          <Icon />
          <div>
            <span>{t(label)}</span>
            <b>{value}</b>
            <small>{note}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

function Alerts({ list, go }: { list: Alert[]; go: Go }) {
  const { t } = useLanguage();
  return (
    <section className="card alerts" aria-label="Alerts">
      <h3>
        {t("Alerts")} <b className="count">{list.length}</b>
        <button onClick={() => go(12)}>{t("View all")}</button>
      </h3>
      {!list.length && (
        <p>
          No alerts from the available readings. Unmonitored devices are not
          checked.
        </p>
      )}
      <ul>
        {list.slice(0, 50).map((a) => (
          <li key={a.id}>
            <i className={"dot " + a.level} />
            <div>
              <b>{a.title}</b>
              <span>{a.detail}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Only measured cables documented to an Internet device count as site traffic. */
function siteEdge(p: Plan, states: Evaluation) {
  const outside = new Set(
    p.Devices.filter((d) => classify(d.Kind, d.Name) === "internet").map(
      (d) => d.ID,
    ),
  );
  let total: { in: number; out: number } | undefined;
  for (const c of p.Cables) {
    const r = states.links.get(c.ID)?.rates,
      from = outside.has(c.From);
    if (!r || from === outside.has(c.To)) continue;
    total ??= { in: 0, out: 0 };
    // Rates are relative to From. Into the Internet device is out of the site.
    total.in += from ? r.out : r.in;
    total.out += from ? r.in : r.out;
  }
  return total;
}
function SiteTraffic({ p, states }: { p: Plan; states: Evaluation }) {
  const { t } = useLanguage();
  const [sites, set] = useState<Site[]>([]);
  useEffect(() => {
    let alive = true;
    bridge.application.Workspace.Sites()
      .then((s) => alive && set(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [p.SiteID]);
  const edge = siteEdge(p, states),
    top = Math.max(edge?.in ?? 0, edge?.out ?? 0);
  return (
    <div className="card">
      <h3>{t("Traffic by site")}</h3>
      {(sites.length ? sites : [{ ID: p.SiteID, Name: p.Site }]).map((s) => (
        <div className="siteRow" key={s.ID}>
          <b>{s.Name}</b>
          {s.ID !== p.SiteID ? (
            <span>Open this site to read its links</span>
          ) : !edge ? (
            <span>No measured Internet link</span>
          ) : (
            (["in", "out"] as const).map((k) => (
              <div className={"band " + k} key={k}>
                <span>{k === "in" ? t("Inbound") : t("Outbound")}</span>
                {rate(edge[k])}
                <Meter value={edge[k]} max={top} />
              </div>
            ))
          )}
        </div>
      ))}
    </div>
  );
}
function Gauges() {
  const { t: tr } = useLanguage();
  const [h, set] = useState<Health>();
  useEffect(() => {
    let alive = true,
      timer: number;
    async function read() {
      try {
        const v = await bridge.monitoring.Monitor.Health();
        if (alive) set(v);
      } catch {
        if (alive) set(undefined);
      } finally {
        if (alive) timer = window.setTimeout(read, 5000);
      }
    }
    read();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);
  const up = h?.Uptime;
  return (
    <div className="card">
      <h3>{tr("System Health")}</h3>
      <div className="gauges">
        {(["CPU", "RAM", "Storage", "Uptime"] as const).map((k, i) => {
          const Icon = [Cpu, MemoryStick, HardDrive, Clock][i],
            v = h?.[k];
          return (
            <div key={k}>
              <div
                style={{
                  background: `conic-gradient(var(--accent) ${i === 3 ? 100 : (v ?? 0)}%,var(--line) 0)`,
                }}
              >
                <b>
                  <Icon />
                </b>
              </div>
              {k}
              <strong>
                {v == null
                  ? "–"
                  : i === 3 && up != null
                    ? Math.floor(up / 86400) +
                      "d " +
                      Math.floor((up / 3600) % 24) +
                      "h"
                    : Math.round(v) + "%"}
              </strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}
