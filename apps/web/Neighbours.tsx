import { bridge } from "./transport";
import { useEffect, useState } from "react";
import type { Adapter, Plan, Neighbour } from "./model";
function reconcile(p: Plan, n: Neighbour) {
  const matches = p.Devices.filter(
    (d) => d.MAC.trim().toLowerCase().replaceAll("-", ":") === n.MAC,
  );
  const owner = p.Devices.find((d) => d.IP === n.IP);
  if (matches.length > 1 || (owner && owner !== matches[0]))
    return "Identity conflict";
  const d = matches[0];
  return d
    ? d.Name + (d.IP && d.IP !== n.IP ? " · address changed" : " · MAC match")
    : "Unmatched";
}
export function Neighbours({ p, items }: { p: Plan; items: Adapter[] }) {
  const [adapter, choose] = useState(""),
    [prefix, scope] = useState(""),
    [approved, allow] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [schedule, repeat] = useState(false);
  const [result, set] = useState<{
    data: Neighbour[];
    label: string;
  }>();
  const [serial, again] = useState(0);
  useEffect(() => {
    if (!serial) return;
    let active = true,
      timer: number,
      pending = false;
    const service = bridge.discovery.Service;
    async function read() {
      pending = true;
      lock(true);
      fail("");
      try {
        const data = await service.Observe(adapter, prefix, approved);
        if (active) {
          set({
            data,
            label:
              adapter +
              " · " +
              prefix +
              " · " +
              new Date().toLocaleTimeString(),
          });
          if (schedule) timer = window.setTimeout(read, 60000);
          else again(0);
        }
      } catch (e) {
        if (active) {
          fail(String(e));
          again(0);
        }
      } finally {
        pending = false;
        if (active) lock(false);
      }
    }
    read();
    return () => {
      active = false;
      clearTimeout(timer);
      if (pending) void service.Cancel();
    };
  }, [serial, adapter, prefix, approved, schedule]);
  return (
    <>
      <p>
        Read the selected Windows neighbour cache. No packets are sent. Cache
        entries may be stale. Lines represent address associations only.
      </p>
      <fieldset disabled={!!serial}>
        <div className="row">
          <label>
            Adapter
            <select
              value={adapter}
              onChange={(e) => {
                choose(e.target.value);
                allow(false);
              }}
            >
              <option value="">Choose adapter</option>
              {items.map((a) => (
                <option key={a.Name}>{a.Name}</option>
              ))}
            </select>
          </label>
          <label>
            Approved CIDR
            <input
              value={prefix}
              placeholder="192.0.2.0/24"
              onChange={(e) => {
                scope(e.target.value);
                allow(false);
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={schedule}
              onChange={(e) => {
                repeat(e.target.checked);
                allow(false);
              }}
            />
            Refresh every minute
          </label>
          <label>
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => allow(e.target.checked)}
            />
            I am authorized for this adapter and scope
          </label>
          <button
            disabled={
              !approved ||
              !prefix ||
              !adapter ||
              !items.some((a) => a.Name === adapter)
            }
            className="primary"
            onClick={() => {
              set(undefined);
              again(1);
            }}
          >
            Read cache
          </button>
        </div>
      </fieldset>
      {!!serial && (
        <button
          onClick={() => {
            again(0);
            lock(false);
            allow(false);
          }}
        >
          {busy ? "Cancel read" : "Stop refresh"}
        </button>
      )}
      {error && <strong>{error}</strong>}
      {result && (
        <>
          <h3>
            {result.label} · {result.data.length} entries
          </h3>
          <svg viewBox="0 0 800 340" className="drawing">
            <text fill="currentColor" x="400" y="175" textAnchor="middle">
              Adapter cache
            </text>
            {result.data.slice(0, 12).map((n, i) => {
              const theta =
                  (i * 2 * Math.PI) / Math.min(result.data.length, 12),
                x = 400 + 285 * Math.cos(theta),
                y = 170 + 135 * Math.sin(theta);
              return (
                <g key={n.IP + n.MAC}>
                  <line
                    x1={400 + 70 * Math.cos(theta)}
                    y1={170 + 30 * Math.sin(theta)}
                    x2={x}
                    y2={y}
                    stroke="#128cff"
                    strokeDasharray="5 4"
                  />
                  <rect
                    x={x - 85}
                    y={y - 16}
                    width="170"
                    height="32"
                    rx="8"
                    fill="#102a57"
                  />
                  <text x={x} y={y + 5} textAnchor="middle" fill="white">
                    {n.IP.length > 20 ? n.IP.slice(0, 17) + "…" : n.IP}
                  </text>
                </g>
              );
            })}
          </svg>
          {result.data.length > 12 && (
            <p>Diagram limited to first 12 entries.</p>
          )}
          {result.data.map((n) => (
            <section className="row" key={n.IP + n.MAC}>
              <code>{n.IP}</code>
              <code>{n.MAC}</code>
              {n.State}
              <b>{reconcile(p, n)}</b>
            </section>
          ))}
        </>
      )}
    </>
  );
}
