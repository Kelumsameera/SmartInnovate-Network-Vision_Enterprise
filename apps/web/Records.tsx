import { useState } from "react";
import type { Plan, Edit, Device } from "./model";
type Props = { p: Plan; edit: Edit };
function fields(form: HTMLFormElement) {
  const data = new FormData(form);
  return (k: string) => String(data.get(k) ?? "").trim();
}
export function Inventory({
  p,
  edit,
  adapters,
}: Props & { adapters: string[] }) {
  const [d, select] = useState<Device>(),
    [filter, search] = useState("");
  return (
    <>
      <form
        key={d?.ID ?? p.Revision}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = fields(e.currentTarget);
          const i = p.Devices.length;
          const item: Device = {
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
            "Router",
            "Switch",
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
  const name = (id: string) => p.Devices.find((d) => d.ID === id)?.Name;
  return (
    <>
      <p>
        Document physical links between inventory devices. Length is the
        installed run.
      </p>
      <form
        key={p.Revision}
        onSubmit={(e) => {
          e.preventDefault();
          const f = fields(e.currentTarget);
          edit({
            Cables: [
              ...p.Cables,
              {
                ID: crypto.randomUUID(),
                From: f("From"),
                To: f("To"),
                PortA: f("PortA"),
                PortB: f("PortB"),
                Medium: f("Medium"),
                Metres: +f("Metres"),
                CostCents: Math.round(+f("Cost") * 100),
              },
            ],
          });
        }}
      >
        {["From", "To"].map((k, i) => (
          <div key={k}>
            <label>
              {k}
              <select name={k} required>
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
              <input name={i ? "PortB" : "PortA"} />
            </label>
          </div>
        ))}
        <label>
          Medium
          <input name="Medium" required defaultValue="CAT6" />
        </label>
        <label>
          Metres
          <input name="Metres" type="number" min="0" step=".01" required />
        </label>
        <label>
          Cost (LKR)
          <input name="Cost" type="number" step=".01" min="0" />
        </label>
        <button className="primary" disabled={p.Devices.length < 2}>
          Connect
        </button>
      </form>
      {p.Cables.map((c) => (
        <section className="row" key={c.ID}>
          <b>
            {name(c.From)} {c.PortA} — {name(c.To)} {c.PortB}
          </b>
          {c.Medium} · {c.Metres} m
          <button
            onClick={() =>
              confirm("Remove cable?") &&
              edit({ Cables: p.Cables.filter((x) => x.ID !== c.ID) })
            }
          >
            Remove
          </button>
        </section>
      ))}
    </>
  );
}
