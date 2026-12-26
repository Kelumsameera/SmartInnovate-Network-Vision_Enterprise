import type { Device, Plan } from "../model";

// Four devices on one /24 with no recorded cables: the case from the Cable Map review,
// where a laptop's discovered link to the gateway ran through the server in between.
const device = (ID: string, Name: string, Kind: string, IP: string, X: number, Y: number): Device => ({
  ID,
  Name,
  Kind,
  Status: "Existing",
  IP,
  X,
  Y,
  Rack: "",
  U: 0,
  Height: 1,
  Serial: "",
  LocalAdapter: "",
  MAC: "",
  CostCents: 0,
});
export const plan: Plan = {
  SiteID: 1,
  Site: "Regression site",
  Revision: 1,
  Devices: [
    // Spread out so each device can be clicked on the floor plan.
    device("gw", "dialog", "Router", "192.168.1.1", 200, 100),
    device("r2", "Host 192.168.1.20", "Router", "192.168.1.20", 500, 100),
    device("srv", "DESKTOP-0AUF", "Server", "192.168.1.5", 200, 300),
    device("lap", "Host 192.168.1.40", "Laptop", "192.168.1.40", 200, 500),
  ],
  Cables: [],
  Walls: [],
  Scale: 0.1,
  Background: "",
} as unknown as Plan;
