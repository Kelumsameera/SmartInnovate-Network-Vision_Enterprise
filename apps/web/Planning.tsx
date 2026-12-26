import { bridge } from "./transport";
import { useEffect, useState } from "react";
import type { Plan, Edit, Device, Pool } from "./model";
export function Addresses({ p, edit }: { p: Plan; edit: Edit }) {
  const [pools, set] = useState<Pool[]>([]),
    [error, fail] = useState("");
  const subnets = p.Subnets ?? [];
  useEffect(() => {
    let current = true;
    bridge.application.Workspace.Pools(p.SiteID)
      .then((data) => {
        if (current) set(data);
      })
      .catch((e) => {
        if (current) fail(String(e));
      });
    return () => {
      current = false;
    };
  }, [p]);
  return (
    <>
      <p>
        Counts include proposed devices. Unassigned means absent from this
        inventory. DHCP and external allocations are unknown.
      </p>
      <form
        key={p.Revision}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          edit({
            Subnets: [
              ...subnets,
              {
                Prefix: String(f.get("prefix")).trim(),
                Department: String(f.get("department")).trim(),
                VLAN: Number(f.get("vlan")),
              },
            ],
          });
        }}
      >
        <label>
          Network prefix
          <input name="prefix" required placeholder="192.0.2.0/24" />
        </label>
        <label>
          Department
          <input name="department" />
        </label>
        <label>
          VLAN (0 unspecified)
          <input
            type="number"
            name="vlan"
            min="0"
            max="4094"
            defaultValue={0}
          />
        </label>
        <button className="primary">Add subnet</button>
      </form>
      {error}
      {subnets.map((s) => {
        const pool = pools[subnets.indexOf(s)];
        return (
          <section key={s.Prefix}>
            <h3>
              {s.Prefix} · VLAN {s.VLAN} · {s.Department}
            </h3>
            {pool && (
              <p>
                {pool.Assigned} assigned / {pool.Total} usable ·{" "}
                {pool.Unassigned} unassigned
              </p>
            )}
            <button
              onClick={() =>
                confirm(
                  "Remove subnet definition? Devices will stay in inventory.",
                ) && edit({ Subnets: subnets.filter((x) => x !== s) })
              }
            >
              Remove subnet
            </button>
          </section>
        );
      })}
      {p.Devices.filter((d) => d.IP).map((d) => (
        <section className="row" key={d.ID}>
          <b>{d.Name}</b>
          <code>{d.IP}</code>
          {d.Status}
        </section>
      ))}
    </>
  );
}
export function Coverage({ p, edit }: { p: Plan; edit: Edit }) {
  const assets = p.Devices.filter((d) =>
    /camera|access point|wi-fi/i.test(d.Kind),
  );
  const [id, select] = useState("");
  const d = assets.find((x) => x.ID === id);
  function overlay(x: Device, i: number) {
    const c = x.Coverage;
    if (!c) return null;
    const r = c.Range / p.Scale,
      angle = (c.Angle * Math.PI) / 360;
    return (
      <g
        key={x.ID}
        transform={`translate(${x.X} ${x.Y}) rotate(${c.Direction})`}
      >
        {/camera/i.test(x.Kind) ? (
          <path
            d={`M0 0 L${r * Math.cos(angle)} ${-r * Math.sin(angle)} A${r} ${r} 0 0 1 ${r * Math.cos(angle)} ${r * Math.sin(angle)} Z`}
            stroke="#814be0"
            fill="#8f51ff55"
          />
        ) : (
          <>
            <defs>
              <radialGradient id={"ap" + i}>
                <stop stopColor="#00cf78" stopOpacity=".85" />
                <stop offset=".65" stopColor="#ffc118" stopOpacity=".45" />
                <stop offset="1" stopColor="#ff4128" stopOpacity=".12" />
              </radialGradient>
            </defs>
            <circle r={r} fill={`url(#ap${i})`} />
          </>
        )}
      </g>
    );
  }
  return (
    <>
      <p>
        Estimated geometry only. Set the floor scale and place Camera or Access
        point devices first. Wi-Fi colours show relative distance, not measured
        signal. Walls and obstructions are ignored.
      </p>
      <select
        aria-label="Coverage device"
        value={id}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">Select device</option>
        {assets.map((x) => (
          <option key={x.ID} value={x.ID}>
            {x.Name}
          </option>
        ))}
      </select>
      {d && (
        <form
          key={id}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const Coverage = {
              Range: Number(f.get("range")),
              Angle: Number(f.get("angle") ?? 90),
              Direction: Number(f.get("direction") ?? 0),
            };
            edit({
              Devices: p.Devices.map((x) => (x === d ? { ...x, Coverage } : x)),
            });
          }}
        >
          <label>
            Range (m)
            <input
              type="number"
              name="range"
              required
              step=".1"
              min=".1"
              max="5000"
              defaultValue={d.Coverage?.Range ?? 10}
            />
          </label>
          {/camera/i.test(d.Kind) && (
            <>
              <label>
                Direction (° clockwise from right)
                <input
                  type="number"
                  required
                  name="direction"
                  min="0"
                  max="359"
                  defaultValue={d.Coverage?.Direction ?? 0}
                />
              </label>
              <label>
                Field of view (°)
                <input
                  type="number"
                  name="angle"
                  required
                  min="1"
                  max="180"
                  defaultValue={d.Coverage?.Angle ?? 90}
                />
              </label>
            </>
          )}
          <button className="primary">Save estimate</button>
          <button
            type="button"
            onClick={() =>
              edit({
                Devices: p.Devices.map((x) =>
                  x === d ? { ...x, Coverage: null } : x,
                ),
              })
            }
          >
            Clear estimate
          </button>
        </form>
      )}
      <svg viewBox="0 0 1000 650" className="drawing">
        {p.Background && (
          <image href={p.Background} width="1000" height="650" opacity=".6" />
        )}
        {assets.map(overlay)}
        {p.Walls.map((w, i) => (
          <line
            key={i}
            x1={w.A.X}
            y1={w.A.Y}
            x2={w.B.X}
            y2={w.B.Y}
            stroke="currentColor"
            strokeWidth="4"
          />
        ))}
        {assets.map((x) => (
          <g key={x.ID}>
            <circle cx={x.X} cy={x.Y} r="8" fill="var(--draw-node)" stroke="var(--panel)" strokeWidth="3" />
            <text x={x.X} y={x.Y + 24} fill="currentColor">
              {x.Name}
            </text>
          </g>
        ))}
      </svg>
    </>
  );
}
