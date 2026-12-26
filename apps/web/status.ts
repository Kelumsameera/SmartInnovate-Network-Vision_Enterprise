import {
  state,
  type Adapter,
  type Cable,
  type Device,
  type Plan,
} from "./model";
import type { Unassessed } from "./telemetry";

export type Status = "online" | "warning" | "offline" | "unknown";
export const statusLabel: Record<Status, string> = {
  online: "Online",
  warning: "Warning",
  offline: "Offline",
  unknown: "Unknown",
};
export type Category =
  | "internet"
  | "firewall"
  | "router"
  | "core"
  | "switch"
  | "server"
  | "gateway"
  | "camera"
  | "wireless"
  | "scanner"
  | "desktop"
  | "laptop"
  | "printer"
  | "plc"
  | "iot"
  | "rack"
  | "ups"
  | "device";

const rules: [Category, RegExp][] = [
  ["internet", /\b(internet|isp|wan)\b/],
  ["firewall", /firewall|\b(vpn|utm|ids|ips)\b/],
  ["router", /router/],
  ["core", /(core|layer 3|l3).*switch|switch.*(core|layer 3|l3)/],
  ["switch", /switch/],
  // A PLC is its own kind; IoT gateways stay gateways, other IoT devices are IoT.
  ["plc", /\bplc\b|programmable logic/],
  ["gateway", /\b(hmi|scada|vfd)\b|industrial|gateway/],
  ["iot", /\biot\b|sensor/],
  ["camera", /camera|cctv/],
  ["wireless", /access point|wireless|wi-?fi/],
  ["server", /server|\b(nas|nvr|dvr|san)\b|hypervisor|esxi|virtual/],
  ["scanner", /scan|barcode|rfid|fingerprint|reader/],
  ["ups", /\bups\b|uninterruptible/],
  ["rack", /\brack\b|cabinet|enclosure/],
  ["printer", /printer|\bmfp\b|plotter/],
  ["laptop", /laptop|notebook/],
  ["desktop", /desktop|workstation|\bpc\b|computer/],
];
/** The documented kind decides. A name only separates core from access switches. */
export function classify(kind: string, name = ""): Category {
  const k = kind.toLowerCase();
  const found = rules.find(([, r]) => r.test(k))?.[0] ?? "device";
  return found === "switch" && /\bcore\b/i.test(name) ? "core" : found;
}

export interface NodeState {
  status: Status;
  detail: string;
  /** Present only for unknown: why the device could not be assessed. */
  reason?: Unassessed;
}
export interface LinkState {
  status: Status;
  /** Bits per second relative to the From device. Present only when freshly measured. */
  rates?: { in: number; out: number };
  /** Documented capacity in Mbps. */
  capacity?: number;
  utilisation?: number;
  detail: string;
}
export interface Evaluation {
  nodes: Map<string, NodeState>;
  links: Map<string, LinkState>;
}
/** Utilisation at which a link is shown as a warning. */
const CONGESTED = 0.8;
const STALE = "Last reading is older than six seconds";

const port = (id: string, name: string) =>
  JSON.stringify([id, name.trim().toLowerCase()]);

/** A link runs no faster than its slower documented port. */
export function linkCapacity(c: Pick<Cable, "SpeedA" | "SpeedB">) {
  const speeds = [c.SpeedA, c.SpeedB].filter((n): n is number => !!n && n > 0);
  return speeds.length ? Math.min(...speeds) : undefined;
}
function measure(
  rates: { in: number; out: number },
  capacity: number | undefined,
  detail: string,
): LinkState {
  const utilisation = capacity
    ? Math.max(rates.in, rates.out) / (capacity * 1e6)
    : undefined;
  return {
    status:
      utilisation !== undefined && utilisation >= CONGESTED
        ? "warning"
        : "online",
    rates,
    capacity,
    utilisation,
    detail,
  };
}

/**
 * Joins fresh readings to the plan. Evidence for a cable must name its port:
 * either a verified SNMPv3 row for that device and port, or this computer's
 * adapter when the device is bound to it and the cable port carries the
 * adapter's name. A cable never inherits the traffic of its endpoint.
 */
class Evidence {
  private readonly ports = new Map<string, Adapter[]>();
  private readonly devices = new Map<string, Adapter[]>();
  private readonly stale = new Set<string>();

  constructor(
    private readonly plan: Plan,
    items: Adapter[],
    now: number,
  ) {
    const bound = new Map<string, string>(),
      ids = new Set<string>();
    for (const d of plan.Devices) {
      if (d.Status === "Proposed") continue;
      ids.add(d.ID);
      if (d.LocalAdapter) bound.set(d.LocalAdapter, d.ID);
    }
    for (const a of items) {
      const snmp = a.Source === "SNMPv3",
        id = snmp
          ? a.DeviceID
          : a.MAC
            ? bound.get(a.Name + " | " + a.MAC)
            : undefined,
        name = (snmp ? a.Port : a.Name) ?? "";
      if (!id || !ids.has(id)) continue;
      const key = port(id, name);
      if (state(a, now) === "Stale") {
        this.stale.add(id).add(key);
        continue;
      }
      push(this.devices, id, a);
      if (name.trim()) push(this.ports, key, a);
    }
  }

  device(d: Device): NodeState {
    const rows = this.devices.get(d.ID);
    if (!rows)
      return this.stale.has(d.ID)
        ? { status: "unknown", detail: STALE, reason: "stale" }
        : d.LocalAdapter && d.Status !== "Proposed"
          ? {
              status: "unknown",
              detail: "Linked adapter is not reporting",
              reason: "silent",
            }
          : {
              status: "unknown",
              detail: "No monitoring source",
              reason: "unmonitored",
            };
    const down = rows.filter((a) => !a.Up).length,
      // An answering SNMP agent proves the equipment is up even if a port is not.
      answering = rows.some((a) => a.Source === "SNMPv3");
    if (!down)
      return {
        status: "online",
        detail: answering ? "SNMPv3 agent responding" : "Linked adapter is up",
      };
    return answering
      ? {
          status: "warning",
          detail: `${down} of ${rows.length} monitored ports down`,
        }
      : { status: "offline", detail: "Linked adapter is down" };
  }

  link(c: Cable, shared: ReadonlySet<string>): LinkState {
    const capacity = linkCapacity(c);
    const ends = [
      { key: port(c.From, c.PortA ?? ""), name: c.PortA, from: true },
      { key: port(c.To, c.PortB ?? ""), name: c.PortB, from: false },
    ].filter((e) => e.name?.trim() && !shared.has(e.key));
    let detail = ends.some((e) => this.stale.has(e.key))
      ? STALE
      : "No measurement source for this cable";
    let measured: LinkState | undefined;
    for (const e of ends) {
      const rows = this.ports.get(e.key);
      if (!rows) continue;
      if (rows.length > 1) {
        detail = "Conflicting readings for " + e.name;
        continue;
      }
      const [a] = rows;
      if (!a.Up)
        return {
          status: "offline",
          capacity,
          detail: e.name + " reports down",
        };
      if (!a.Measured) {
        detail = e.name + " is up, rate not available";
        continue;
      }
      // Received at From is inbound to From. At the far end it is reversed.
      measured ??= measure(
        e.from ? { in: a.Rx, out: a.Tx } : { in: a.Tx, out: a.Rx },
        capacity,
        `Measured at ${e.name} (${a.Source || "this computer"})`,
      );
    }
    return measured ?? { status: "unknown", capacity, detail };
  }

  evaluate(): Evaluation {
    const used = new Set<string>(),
      shared = new Set<string>();
    for (const c of this.plan.Cables)
      for (const k of [port(c.From, c.PortA ?? ""), port(c.To, c.PortB ?? "")])
        (used.has(k) ? shared : used).add(k);
    return {
      nodes: new Map(this.plan.Devices.map((d) => [d.ID, this.device(d)])),
      links: new Map(this.plan.Cables.map((c) => [c.ID, this.link(c, shared)])),
    };
  }
}
function push<T>(m: Map<string, T[]>, k: string, v: T) {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
}
export function evaluate(p: Plan, items: Adapter[], now: number) {
  return new Evidence(p, items, now).evaluate();
}

export interface Alert {
  id: string;
  level: "offline" | "warning" | "unknown";
  title: string;
  detail: string;
}
export function alerts(p: Plan, e: Evaluation): Alert[] {
  const name = new Map(p.Devices.map((d) => [d.ID, d.Name])),
    out: Alert[] = [];
  for (const d of p.Devices) {
    const { status, detail, reason } = e.nodes.get(d.ID)!;
    // Unmonitored devices are reported as not assessed, not as alerts.
    if (
      status === "offline" ||
      status === "warning" ||
      (status === "unknown" && (reason === "silent" || reason === "stale"))
    )
      out.push({ id: d.ID, level: status, title: d.Name, detail });
  }
  for (const c of p.Cables) {
    const s = e.links.get(c.ID)!;
    if (s.status !== "offline" && s.status !== "warning") continue;
    out.push({
      id: "link-" + c.ID,
      level: s.status,
      title: `${name.get(c.From)} to ${name.get(c.To)}`,
      detail:
        s.status === "offline"
          ? "Link down. " + s.detail
          : `Utilisation ${percent(s.utilisation!)}`,
    });
  }
  for (const t of p.Tickets ?? [])
    if (t.Kind === "Incident" && t.Status !== "Resolved")
      out.push({
        id: "ticket-" + t.ID,
        level: "warning",
        title: t.Title,
        detail: "Incident record, " + t.Status.toLowerCase(),
      });
  const order = { offline: 0, warning: 1, unknown: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
export function percent(n: number) {
  const v = n * 100;
  return (
    (v > 0 && v < 0.1 ? "<0.1" : v < 10 ? v.toFixed(1) : v.toFixed(0)) + "%"
  );
}
export function speed(mbps: number) {
  return mbps >= 1000 ? mbps / 1000 + " Gbps" : mbps + " Mbps";
}
