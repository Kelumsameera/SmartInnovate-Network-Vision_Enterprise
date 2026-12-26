import { state, type Plan, type Adapter, type Device } from "./model";
import { classify } from "./status";

// Name-only matches are suggestions. They never mutate inventory or create cable records.
export function inferredPeers(p: Plan, items: Adapter[], now: number) {
  const byName = new Map<string, Device | null>();
  const ids = new Set<string>();
  for (const d of p.Devices) {
    if (d.Status !== "Existing") continue;
    ids.add(d.ID);
    const name = d.Name.trim().toLowerCase();
    byName.set(name, byName.has(name) ? null : d);
  }
  return items.flatMap((a) => {
    if (
      a.Source !== "SNMPv3" ||
      !a.Up ||
      !a.DeviceID ||
      !ids.has(a.DeviceID) ||
      state(a, now) === "Stale"
    )
      return [];
    const names = new Set(
      [a.LLDP, a.CDP].map((x) => x?.trim().toLowerCase()).filter(Boolean),
    );
    if (names.size !== 1) return [];
    const peer = byName.get([...names][0]!);
    if (!peer || peer.ID === a.DeviceID) return [];
    return [
      {
        from: a.DeviceID,
        to: peer.ID,
        port: a.Port,
        protocol: [a.LLDP && "LLDP", a.CDP && "CDP"].filter(Boolean).join("/"),
      },
    ];
  });
}

const v4 = (ip: string) => {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip.trim());
  return m ? m.slice(1).map(Number) : null;
};

// Discovered devices on one /24 reach the network through its router.
// Like LLDP matches, these are drawn as suggestions and never become cable records.
export function subnetPeers(p: Plan) {
  const cabled = new Set(p.Cables.flatMap((c) => [c.From, c.To]));
  const gateways = new Map<string, { d: Device; last: number }>();
  for (const d of p.Devices) {
    const ip = v4(d.IP);
    if (!ip || classify(d.Kind, d.Name) !== "router") continue;
    const net = ip.slice(0, 3).join("."),
      best = gateways.get(net);
    // Prefer the conventional .1 / lowest address as the gateway.
    if (!best || ip[3] < best.last) gateways.set(net, { d, last: ip[3] });
  }
  return p.Devices.flatMap((d) => {
    const ip = v4(d.IP);
    if (!ip || cabled.has(d.ID)) return [];
    const gw = gateways.get(ip.slice(0, 3).join("."))?.d;
    if (!gw || gw.ID === d.ID) return [];
    return [{ from: d.ID, to: gw.ID, port: d.IP, protocol: "Subnet" }];
  });
}
