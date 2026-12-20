import { state, type Plan, type Adapter, type Device } from "./model";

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
