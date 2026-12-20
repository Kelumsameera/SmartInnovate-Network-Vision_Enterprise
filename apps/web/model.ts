export interface Point {
  X: number;
  Y: number;
}
export interface Device extends Point {
  ID: string;
  Name: string;
  Kind: string;
  Status: string;
  Rack: string;
  U: number;
  Height: number;
  IP: string;
  Serial: string;
  LocalAdapter: string;
  MAC: string;
  CostCents: number;
}
export interface Cable {
  ID: string;
  From: string;
  To: string;
  Medium: string;
  PortA: string;
  PortB: string;
  Metres: number;
  CostCents: number;
}
export interface Plan {
  Site: string;
  Revision: number;
  Devices: Device[];
  Cables: Cable[];
  Background: string;
  Scale: number;
  Walls: { A: Point; B: Point }[];
}
export interface Adapter {
  Name: string;
  MAC: string;
  Up: boolean;
  Addresses: string[];
  Measured: boolean;
  Rx: number;
  Tx: number;
  At: number;
}
export type Edit = (patch: Partial<Plan>) => Promise<boolean>;
declare global {
  interface Window {
    go: {
      application: {
        Workspace: { Load(): Promise<Plan>; Save(p: Plan): Promise<number> };
      };
      monitoring: { Monitor: { Interfaces(): Promise<Adapter[]> } };
    };
  }
}
export function state(a: Adapter, now: number) {
  if (now - a.At > 6000 || now < a.At) return "Stale";
  if (!a.Up) return "Down";
  return a.Measured ? "Measured" : "Unknown";
}
export function flow(bps: number) {
  return bps > 0 ? Math.min(9, Math.max(1, Math.log10(bps))) : 0;
}
export function impact(plan: Plan, root: string, failed: string) {
  function reachable(skip: string) {
    const edges = new Map(plan.Devices.map((d) => [d.ID, [] as string[]]));
    for (const c of plan.Cables) {
      edges.get(c.From)?.push(c.To);
      edges.get(c.To)?.push(c.From);
    }
    const seen = new Set<string>();
    if (root !== skip) seen.add(root);
    for (const id of seen)
      for (const next of edges.get(id) ?? []) if (next !== skip) seen.add(next);
    return seen;
  }
  const before = reachable(""),
    after = reachable(failed);
  return plan.Devices.filter((d) => before.has(d.ID) && !after.has(d.ID));
}
