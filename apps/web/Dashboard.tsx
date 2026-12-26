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
import {
  age,
  alertSummary,
  coverage,
  feedGuidance,
  feedLabel,
  type Coverage,
  type Feed,
} from "./telemetry";

export function Dashboard({
  p,
  frames,
  now,
  feed,
  go,
  range,
}: {
  p: Plan;
  frames: Adapter[][];
  now: number;
  feed: Feed;
  go: Go;
  range: number;
}) {
  const { t, f } = useLanguage();
  const items = frames.at(-1) ?? none;
  const states = useMemo(() => evaluate(p, items, now), [p, items, now]);
  const cover = useMemo(() => coverage(p, states), [p, states]);
  const measured = items
    .filter((a) => state(a, now) === "Measured")
    .sort((a, b) => b.Rx + b.Tx - a.Rx - a.Tx);
  const floor = useMemo(() => project(p, ""), [p]);
  const guidance = f(feedGuidance(feed), {
    age: feed.last ? age(now - feed.last) : "",
  });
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
      {(guidance || cover.unmonitored > 0) && (
        <div className="card notice" role="status">
          {guidance && (
            <p>
              <b>{t(feedLabel(feed))}.</b> {guidance}
            </p>
          )}
          {cover.unmonitored > 0 && (
            <p>
              <b>{f("{n} not monitored", { n: cover.unmonitored })}.</b>{" "}
              {t(
                "Devices without a monitoring source stay Unknown. Link one to a reporting adapter in Inventory, or add its switch port to a publisher SNMPv3 port profile.",
              )}
            </p>
          )}
        </div>
      )}
      <Kpis p={p} states={states} cover={cover} feed={feed} busiest={measured[0]} />
      <div className="primaryRow">
        <Topology items={items} now={now} p={p} go={go} />
        <Alerts list={alerts(p, states)} cover={cover} go={go} />
      </div>
      <div className="dataRow">
        <DeviceTable p={p} states={states} go={go} />
        <div className="stack">
          <Bandwidth frames={frames} now={now} range={range} feed={feed} />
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
          {!measured.length && (
            <p>
              {feed.state === "live"
                ? t("No adapter reports a rate yet")
                : t(feedLabel(feed))}
            </p>
          )}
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
  cover,
  feed,
  busiest,
}: {
  p: Plan;
  states: Evaluation;
  cover: Coverage;
  feed: Feed;
  busiest?: Adapter;
}) {
  const { t, f } = useLanguage();
  const all = [...states.nodes.values()].map((s) => s.status),
    reachable = all.filter((s) => s === "online" || s === "warning").length;
  const link = p.Cables.flatMap((c) => {
    const r = states.links.get(c.ID)?.rates;
    return r ? [{ c, total: r.in + r.out }] : [];
  }).sort((a, b) => b.total - a.total)[0];
  const name = (id: string) => p.Devices.find((d) => d.ID === id)?.Name ?? id;
  // Each reason is counted separately so "not monitored" never reads as "stale".
  const missing = (
    [
      ["{n} not monitored", cover.unmonitored],
      ["{n} stale", cover.stale],
      ["{n} not reporting", cover.silent],
    ] as const
  )
    .filter(([, n]) => n > 0)
    .map(([key, n]) => f(key, { n }))
    .join(" · ");
  const cards: [string, typeof Clock, string, string][] = [
    [
      "Devices reachable",
      Monitor,
      cover.assessed ? `${reachable} / ${cover.assessed}` : "–",
      missing ||
        t(
          cover.total
            ? "All documented devices reporting"
            : "No devices documented",
        ),
    ],
    [
      "Average latency",
      Timer,
      "–",
      t("Not collected: this version has no latency collector"),
    ],
    [
      "Packet loss",
      PackageX,
      "–",
      t("Not collected: this version has no packet loss collector"),
    ],
    [
      "Throughput",
      Activity,
      link ? rate(link.total) : busiest ? rate(busiest.Rx + busiest.Tx) : "–",
      link
        ? f("Busiest link: {a} to {b}", {
            a: name(link.c.From),
            b: name(link.c.To),
          })
        : busiest
          ? f("Busiest adapter: {a}", { a: busiest.Name })
          : feed.state === "live"
            ? t("No adapter reports a rate yet")
            : t(feedLabel(feed)),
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

function Alerts({
  list,
  cover,
  go,
}: {
  list: Alert[];
  cover: Coverage;
  go: Go;
}) {
  const { t, f } = useLanguage();
  // A zero is shown only when at least one device was actually assessed.
  const summary = alertSummary(list.length, cover);
  return (
    <section className="card alerts" aria-label="Alerts">
      <h3>
        {t("Alerts")}{" "}
        <b
          className={"count" + (summary.assessed ? "" : " unknown")}
          title={summary.assessed ? undefined : t("Not assessed")}
        >
          {summary.badge}
        </b>
        <button onClick={() => go(12)}>{t("View all")}</button>
      </h3>
      {summary.note && (
        <p>
          {f(summary.note, {
            a: cover.assessed,
            n: cover.total - cover.assessed,
            t: cover.total,
          })}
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
