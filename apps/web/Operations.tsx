import { bridge } from "./transport";
import { useState, useEffect } from "react";
import {
  state,
  type Adapter,
  type Device,
  type Plan,
  type Edit,
  type Site,
  type Point,
  type Cable,
} from "./model";
import { rate } from "./metrics";
export type Snapshot = Map<string, Adapter>;
export function signals(items: Adapter[], now: number) {
  return new Map(
    items
      .filter(
        (a) => (a.MAC || a.Source === "SNMPv3") && state(a, now) !== "Stale",
      )
      .map((a) => [a.Name + " | " + a.MAC, a]),
  );
}
export function colour(a?: Adapter) {
  if (!a) return "#8e9bae";
  if (!a.Up) return "#ff4767";
  if (!a.Measured) return "#faab39";
  return a.Rx + a.Tx > 0 ? "#00dc88" : "#25c4ff";
}
export function Signal({ device, live }: { device: Device; live: Snapshot }) {
  if (!device.LocalAdapter) return null;
  const a = live.get(device.LocalAdapter);
  return (
    <small className="signal" style={{ borderColor: colour(a) }}>
      Host adapter ·{" "}
      {!a
        ? "Unavailable"
        : !a.Up
          ? "Down"
          : a.Measured
            ? rate(a.Rx + a.Tx)
            : "Unknown"}
    </small>
  );
}
export function route(c: Cable, nodes: Map<string, Device>): Point[] {
  return [nodes.get(c.From)!, ...(c.Route ?? []), nodes.get(c.To)!];
}
export function lengthMetres(points: Point[], scale: number) {
  return points
    .slice(1)
    .reduce(
      (n, b, i) => n + Math.hypot(b.X - points[i].X, b.Y - points[i].Y) * scale,
      0,
    );
}
export function Ports({ p, live }: { p: Plan; live: Snapshot }) {
  const [id, select] = useState(p.Devices[0]?.ID ?? "");
  const d = p.Devices.find((x) => x.ID === id);
  return (
    <>
      <p>
        Cable paths are documented. SNMPv3 rates are measured at the configured
        port.
      </p>
      <select
        aria-label="Equipment"
        value={id}
        onChange={(e) => select(e.target.value)}
      >
        {p.Devices.map((x) => (
          <option key={x.ID} value={x.ID}>
            {x.Name} · {x.Kind}
          </option>
        ))}
      </select>
      {d && <Signal device={d} live={live} />}
      {[...live.values()]
        .filter((a) => a.Source === "SNMPv3" && a.DeviceID === id)
        .map((a) => (
          <p key={a.Name}>
            {a.Port} / SNMPv3 /{" "}
            {!a.Up
              ? "Down"
              : a.Measured
                ? "Rx " + rate(a.Rx) + " Tx " + rate(a.Tx)
                : "Unknown"}
            <br />
            Advertised peers (unverified) / LLDP {a.LLDP || "unknown"} / CDP{" "}
            {a.CDP || "unknown"}
          </p>
        ))}
      <div className="ports">
        {p.Cables.filter((c) => c.From === id || c.To === id).map((c) => {
          const outgoing = c.From === id,
            peer = p.Devices.find((x) => x.ID === (outgoing ? c.To : c.From))!;
          return (
            <section key={c.ID}>
              <b>{(outgoing ? c.PortA : c.PortB) || "Port unspecified"}</b>
              <p>
                {c.Medium} · {c.Metres} m
              </p>
              {peer.Name} · {(outgoing ? c.PortB : c.PortA) || "Unspecified"}
              <Signal device={peer} live={live} />
            </section>
          );
        })}
      </div>
      {!p.Cables.some((c) => c.From === id || c.To === id) && (
        <p>No documented connections. Add endpoints in Cable Management.</p>
      )}
    </>
  );
}
export function Sites({ open }: { open: (id: number, name?: string) => void }) {
  const [list, set] = useState<Site[]>([]),
    [error, fail] = useState("");
  useEffect(() => {
    bridge.application.Workspace.Sites()
      .then(set)
      .catch((e) => fail(String(e)));
  }, []);
  return (
    <>
      <p>
        Each site has separate inventory, drawings and records. Live readings
        refer to this desktop or the configured site agent.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          open(0, String(new FormData(e.currentTarget).get("site")));
        }}
      >
        <label>
          Site name
          <input required name="site" maxLength={120} />
        </label>
        <button className="primary">Create site</button>
      </form>
      {error}
      {list.map((s) => (
        <section key={s.ID}>
          <button onClick={() => open(s.ID)}>Open {s.Name}</button>
        </section>
      ))}
    </>
  );
}
export function Tickets({
  p,
  edit,
  live,
}: {
  p: Plan;
  edit: Edit;
  live: Snapshot;
}) {
  const tickets = p.Tickets ?? [];
  const [title, set] = useState("");
  return (
    <>
      <h3>Current adapter alerts</h3>
      {p.Devices.filter(
        (d) => d.LocalAdapter && !live.get(d.LocalAdapter)?.Up,
      ).map((d) => (
        <section key={d.ID}>
          {d.Name}
          <Signal device={d} live={live} />
          <button onClick={() => set("Investigate adapter for " + d.Name)}>
            Prepare incident
          </button>
        </section>
      ))}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            await edit({
              Tickets: [
                ...tickets,
                {
                  ID: crypto.randomUUID(),
                  Title: title.trim(),
                  Kind: String(f.get("kind")),
                  Due: String(f.get("due")),
                  Status: "Open",
                },
              ],
            })
          )
            set("");
        }}
      >
        <label>
          Type
          <select name="kind">
            <option>Incident</option>
            <option>Maintenance</option>
          </select>
        </label>
        <label>
          Summary
          <input
            required
            value={title}
            onChange={(e) => set(e.target.value)}
            maxLength={240}
          />
        </label>
        <label>
          Due date
          <input name="due" type="date" />
        </label>
        <button className="primary">Create ticket</button>
      </form>
      {tickets.map((t) => (
        <section className="row" key={t.ID}>
          <b>{t.Title}</b>
          {t.Kind} · {t.Due || "No deadline"}
          <select
            aria-label={"Status of " + t.Title}
            value={t.Status}
            onChange={(e) =>
              edit({
                Tickets: tickets.map((x) =>
                  x.ID === t.ID ? { ...x, Status: e.target.value } : x,
                ),
              })
            }
          >
            {["Open", "Acknowledged", "Resolved"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </section>
      ))}
    </>
  );
}
