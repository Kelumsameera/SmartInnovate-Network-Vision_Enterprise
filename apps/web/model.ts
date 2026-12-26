import { stale } from "./telemetry";
export interface Point {
  X: number;
  Y: number;
}
export interface Device extends Point {
  FloorID?: string;
  Coverage?: { Range: number; Angle: number; Direction: number } | null;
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
  /** Floor plan rotation in degrees, 0 to 359. Absent means 0. */
  Angle?: number;
  /** Floor plan size factor, 0.5 to 4. Absent or 0 means 1. */
  Size?: number;
  /** Locked components ignore moves, alignment and deletion on the floor plan. */
  Locked?: boolean;
}
export interface Cable {
  Route?: Point[] | null;
  ID: string;
  From: string;
  To: string;
  Medium: string;
  PortA: string;
  PortB: string;
  Metres: number;
  CostCents: number;
  /** Documented port speeds in Mbps. 0 or absent means undocumented. */
  SpeedA?: number;
  SpeedB?: number;
  /** Optional tag drawn beside the cable on the floor plan, up to 60 characters. */
  Label?: string;
}
/** A door or text label drawn on a floor plan. Width and Size are plan units. */
export interface Mark extends Point {
  ID: string;
  Kind: "Door" | "Label";
  Text: string;
  Angle: number;
  Width: number;
  Size: number;
  Flip: boolean;
}
export interface Site {
  ID: number;
  Name: string;
}
export interface Pool {
  Prefix: string;
  Total: string;
  Assigned: number;
  Unassigned: string;
}
export interface Plan {
  Floors?:
    | {
        ID: string;
        Building: string;
        Name: string;
        Scale: number;
        Walls: Plan["Walls"];
        Marks?: Mark[] | null;
      }[]
    | null;
  Subnets?: { Prefix: string; VLAN: number; Department: string }[] | null;
  SiteID: number;
  Tickets?:
    | { ID: string; Kind: string; Title: string; Due: string; Status: string }[]
    | null;
  Site: string;
  Revision: number;
  Devices: Device[];
  Cables: Cable[];
  Background: string;
  Scale: number;
  Walls: { A: Point; B: Point }[];
  Marks?: Mark[] | null;
}
export interface Adapter {
  Source?: string;
  DeviceID?: string;
  Port?: string;
  LLDP?: string;
  CDP?: string;
  SpeedMbps?: number;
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
export interface Neighbour {
  IP: string;
  MAC: string;
  State: string;
  Vendor?: string;
  Host?: string;
}
export interface Host extends Neighbour {
  Ports: number[] | null;
  Alive: boolean;
}
export interface Flow {
  Remote: string;
  Host: string;
  Ports: number[] | null;
  Locals: number[] | null;
  Processes: string[] | null;
  Connections: number;
  Private: boolean;
  Listen: boolean;
}
declare global {
  interface Window {
    go: {
      advisor: {
        Advisor: {
          Review(
            model: string,
            devices: number,
            cables: number,
            tickets: number,
            missing: number,
          ): Promise<string>;
        };
      };
      discovery: {
        Service: {
          Observe(
            adapter: string,
            cidr: string,
            approved: boolean,
          ): Promise<Neighbour[]>;
          Scan(
            adapter: string,
            cidr: string,
            approved: boolean,
          ): Promise<Host[]>;
          Flows(): Promise<Flow[]>;
          Cancel(): Promise<void>;
        };
      };
      application: {
        Workspace: {
          Pools(id: number): Promise<Pool[]>;
          Sites(): Promise<Site[]>;
          OpenSite(id: number): Promise<Plan>;
          CreateSite(name: string): Promise<Plan>;
          Load(): Promise<Plan>;
          Patch(id: number, rev: number, raw: string): Promise<number>;
        };
      };
      monitoring: {
        Monitor: {
          Health(): Promise<import("./metrics").Health>;
          Recording(on: boolean): Promise<void>;
          History(): Promise<Adapter[][]>;
          Interfaces(): Promise<Adapter[]>;
        };
      };
    };
  }
}
export function state(a: Adapter, now: number) {
  if (stale(a.At, now)) return "Stale";
  if (!a.Up) return "Down";
  return a.Measured ? "Measured" : "Unknown";
}
export function flow(bps: number) {
  return bps > 0 ? Math.min(9, Math.max(1, Math.log10(bps))) : 0;
}
export function impact(plan: Plan, root: string, failed: string | string[]) {
  function reachable(skip: string | string[]) {
    const excluded = new Set(typeof skip === "string" ? [skip] : skip);
    const edges = new Map(plan.Devices.map((d) => [d.ID, [] as string[]]));
    for (const c of plan.Cables) {
      edges.get(c.From)?.push(c.To);
      edges.get(c.To)?.push(c.From);
    }
    const seen = new Set<string>();
    if (!excluded.has(root)) seen.add(root);
    for (const id of seen)
      for (const next of edges.get(id) ?? [])
        if (!excluded.has(next)) seen.add(next);
    return seen;
  }
  const before = reachable(""),
    after = reachable(failed);
  return plan.Devices.filter((d) => before.has(d.ID) && !after.has(d.ID));
}
