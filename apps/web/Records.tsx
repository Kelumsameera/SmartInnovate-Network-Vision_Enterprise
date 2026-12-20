import { useState } from "react";
import type { Plan, Edit, Device, Cable } from "./model";
import { linkCapacity, speed } from "./status";
type Props = { p: Plan; edit: Edit };
function fields(form: HTMLFormElement) {
  const data = new FormData(form);
  return (k: string) => String(data.get(k) ?? "").trim();
}
export function Inventory({
  p,
  edit,
  adapters,
  initial,
}: Props & { initial: string; adapters: string[] }) {
  const [d, select] = useState<Device>(),
    [filter, search] = useState(initial);
  return (
    <>
      <form
        key={d?.ID ?? p.Revision}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = fields(e.currentTarget);
          const i = p.Devices.length;
          const item: Device = {
            FloorID: d?.FloorID ?? "",
            Coverage: d?.Kind === f("Kind") ? d.Coverage : null,
            ID: d?.ID ?? crypto.randomUUID(),
            Name: f("Name"),
            Kind: f("Kind"),
            IP: f("IP"),
            Serial: f("Serial"),
            LocalAdapter: f("LocalAdapter"),
            MAC: f("MAC"),
            Rack: f("Rack"),
            U: +f("U"),
            Height: +f("Height"),
            Status: f("Status"),
            CostCents: Math.round(+f("Cost") * 100),
            X: d?.X ?? 70 + (i % 8) * 120,
            Y: d?.Y ?? 60 + (Math.floor(i / 8) % 8) * 75,
          };
          if (
            await edit({
              Devices: d
                ? p.Devices.map((x) => (x.ID === item.ID ? item : x))
                : [...p.Devices, item],
            })
          )
            select(undefined);
        }}
      >
        <label>
          Local measurement source
          <select name="LocalAdapter" defaultValue={d?.LocalAdapter ?? ""}>
            <option value="">Unlinked</option>
            {[...new Set([...adapters, d?.LocalAdapter])]
              .filter(Boolean)
              .map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
          </select>
        </label>
        {(["Name", "Kind", "IP", "MAC", "Serial", "Rack"] as const).map((k) => (
          <label key={k}>
            {k}
            <input
              required={k === "Name" || k === "Kind"}
              name={k}
              list={k === "Kind" ? "kinds" : undefined}
              defaultValue={d?.[k]}
              maxLength={100}
            />
          </label>
        ))}
        <datalist id="kinds">
          {[
            "Internet",
            "Router",
            "Core switch",
            "Switch",
            "Gateway",
            "Scanner",
            "Server",
            "Camera",
            "Access point",
            "Firewall",
            "PLC",
            "UPS",
            "Printer",
            "Patch panel",
            "Laptop",
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </datalist>
        <label>
          Start U
          <input
            name="U"
            type="number"
            min="1"
            max="42"
            defaultValue={d?.U || 1}
          />
        </label>
        <label>
          Height (U)
          <input
            name="Height"
            type="number"
            min="1"
            max="42"
            defaultValue={d?.Height || 1}
          />
        </label>
        <label>
          Cost (LKR)
          <input
            name="Cost"
            type="number"
            step=".01"
            min="0"
            defaultValue={(d?.CostCents ?? 0) / 100}
          />
        </label>
        <label>
          Installation
          <select name="Status" defaultValue={d?.Status}>
            <option>Existing</option>
            <option>Proposed</option>
          </select>
        </label>
        <button className="primary">{d ? "Save device" : "Add device"}</button>
        {d && (
          <button type="button" onClick={() => select(undefined)}>
            Cancel
          </button>
        )}
      </form>
      <p>{p.Devices.length} documented devices · Manual records</p>
      <input
        aria-label="Search inventory"
        placeholder="Find name, IP or serial"
        value={filter}
        onChange={(e) => search(e.target.value)}
      />
      {p.Devices.filter((x) =>
        [x.Name, x.Kind, x.IP, x.MAC, x.Serial]
          .join(" ")
          .toLowerCase()
          .includes(filter.toLowerCase()),
      ).map((x) => (
        <section className="row" key={x.ID}>
          <b>{x.Name}</b>
          <span>
            {x.Kind} · {x.Status}
          </span>
          <code>{x.IP || "No IP"}</code>
          <button onClick={() => select(x)}>Edit</button>
          <button
            disabled={p.Cables.some((c) => c.From === x.ID || c.To === x.ID)}
            onClick={async () => {
              if (
                confirm("Remove " + x.Name + "?") &&
                (await edit({
                  Devices: p.Devices.filter((y) => y.ID !== x.ID),
                })) &&
                x.ID === d?.ID
              )
                select(undefined);
            }}
          >
            Remove
          </button>
        </section>
      ))}
    </>
  );
}
export function Links({ p, edit }: Props) {
  const [c, select] = useState<Cable>();
  const name = (id: string) => p.Devices.find((d) => d.ID === id)?.Name;
  return (
    <>
      <p>
        Document physical links between inventory devices. Length is the
        installed run. Enter the configured port speed to see utilisation. Leave
        it empty if unknown. To show this PC's traffic on a cable, link the
        device to its adapter in Inventory and name the port after that adapter.
      </p>
      <form
        key={c?.ID ?? p.Revision}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = fields(e.currentTarget);
          const item: Cable = {
            ...c,
            ID: c?.ID ?? crypto.randomUUID(),
            From: f("From"),
            To: f("To"),
            PortA: f("PortA"),
            PortB: f("PortB"),
            SpeedA: +f("SpeedA"),
            SpeedB: +f("SpeedB"),
            Medium: f("Medium"),
            Metres: +f("Metres"),
            CostCents: Math.round(+f("Cost") * 100),
          };
          if (
            await edit({
              Cables: c
                ? p.Cables.map((x) => (x.ID === c.ID ? item : x))
                : [...p.Cables, item],
            })
          )
            select(undefined);
        }}
      >
        {(["From", "To"] as const).map((k, i) => (
          <div key={k}>
            <label>
              {k}
              <select
                name={k}
                aria-label={k}
                required
                defaultValue={c?.[k] ?? ""}
              >
                <option value="">Choose device</option>
                {p.Devices.map((d) => (
                  <option key={d.ID} value={d.ID}>
                    {d.Name} {d.IP}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Port
              <input
                name={i ? "PortB" : "PortA"}
                aria-label={k + " port"}
                defaultValue={i ? c?.PortB : c?.PortA}
              />
            </label>
            <label>
              Port speed (Mbps)
              <input
                name={i ? "SpeedB" : "SpeedA"}
                aria-label={k + " port speed (Mbps)"}
                type="number"
                min="0"
                max="1600000"
                step="1"
                list="speeds"
                defaultValue={(i ? c?.SpeedB : c?.SpeedA) || ""}
              />
            </label>
          </div>
        ))}
        <label>
          Medium
          <input name="Medium" required defaultValue={c?.Medium ?? "CAT6"} />
        </label>
        <label>
          Metres
          <input
            name="Metres"
            type="number"
            min="0"
            step=".01"
            required
            defaultValue={c?.Metres}
          />
        </label>
        <label>
          Cost (LKR)
          <input
            name="Cost"
            type="number"
            step=".01"
            min="0"
            defaultValue={c ? c.CostCents / 100 : undefined}
          />
        </label>
        <button className="primary" disabled={p.Devices.length < 2}>
          {c ? "Save cable" : "Connect"}
        </button>
        {c && (
          <button type="button" onClick={() => select(undefined)}>
            Cancel
          </button>
        )}
        <datalist id="speeds">
          {[10, 100, 1000, 2500, 5000, 10000, 25000, 40000, 100000].map((n) => (
            <option key={n} value={n}>
              {speed(n)}
            </option>
          ))}
        </datalist>
      </form>
      {p.Cables.map((x) => (
        <section className="row" key={x.ID}>
          <b>
            {name(x.From)} {x.PortA} — {name(x.To)} {x.PortB}
          </b>
          <span>
            {x.Medium} · {x.Metres} m ·{" "}
            {linkCapacity(x) ? speed(linkCapacity(x)!) : "speed not documented"}
          </span>
          <button onClick={() => select(x)}>Edit</button>
          <button
            onClick={async () => {
              if (
                confirm("Remove cable?") &&
                (await edit({
                  Cables: p.Cables.filter((y) => y.ID !== x.ID),
                })) &&
                x.ID === c?.ID
              )
                select(undefined);
            }}
          >
            Remove
          </button>
        </section>
      ))}
    </>
  );
}
