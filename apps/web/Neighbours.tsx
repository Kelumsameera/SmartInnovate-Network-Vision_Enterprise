import { bridge } from "./transport";
import { useEffect, useMemo, useState } from "react";
import type { Adapter, Device, Edit, Flow, Plan, Neighbour } from "./model";

type Mode = "Passive" | "Scan" | "Connections";
type Found = Neighbour & { Ports?: number[] | null };

const services: Record<number, string> = {
  21: "FTP",
  22: "SSH",
  23: "Telnet",
  53: "DNS",
  80: "HTTP",
  135: "RPC",
  139: "NetBIOS",
  443: "HTTPS",
  445: "SMB",
  502: "Modbus",
  554: "RTSP",
  1883: "MQTT",
  3389: "RDP",
  5900: "VNC",
  8080: "HTTP alt",
  8443: "HTTPS alt",
  9100: "Printing",
};

function reconcile(p: Plan, n: Neighbour) {
  const mac = n.MAC;
  const matches = mac
    ? p.Devices.filter(
        (d) => d.MAC.trim().toLowerCase().replaceAll("-", ":") === mac,
      )
    : [];
  const owner = p.Devices.find((d) => d.IP === n.IP);
  if (matches.length > 1 || (owner && matches[0] && owner !== matches[0]))
    return { text: "Identity conflict", known: true };
  const d = matches[0] ?? owner;
  if (!d) return { text: "New", known: false };
  return {
    text:
      d.Name +
      (d.IP && d.IP !== n.IP
        ? " · address changed"
        : matches[0]
          ? " · MAC match"
          : " · IP match"),
    known: true,
  };
}

/** Best guess of a device kind from its open ports and vendor. Always editable later. */
function guess(f: Found) {
  const ports = new Set(f.Ports ?? []),
    v = (f.Vendor ?? "").toLowerCase();
  if (ports.has(9100) || /epson|brother|canon/.test(v)) return "Printer";
  if (ports.has(554) || /hikvision|dahua|axis/.test(v)) return "Camera";
  if (ports.has(502) || /siemens|schneider|rockwell/.test(v)) return "PLC";
  if (/ubiquiti|aruba|meraki/.test(v)) return "Access point";
  if (/fortinet|palo alto/.test(v)) return "Firewall";
  if (/mikrotik|cisco/.test(v) || (ports.has(53) && ports.has(80)))
    return "Router";
  if (/synology|qnap/.test(v) || ports.has(3389) || ports.has(445))
    return "Server";
  return "Laptop";
}

function suggest(a?: Adapter) {
  for (const s of a?.Addresses ?? []) {
    const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/.exec(s);
    if (!m) continue;
    const bits = Math.max(+m[5], 22),
      n =
        ((+m[1] << 24) | (+m[2] << 16) | (+m[3] << 8) | +m[4]) &
        (bits === 0 ? 0 : -1 << (32 - bits));
    return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".") + "/" + bits;
  }
  return "";
}

export function Neighbours({
  p,
  items,
  edit,
}: {
  p: Plan;
  items: Adapter[];
  edit: Edit;
}) {
  const [mode, setMode] = useState<Mode>("Passive"),
    [adapter, choose] = useState(""),
    [prefix, scope] = useState(""),
    [approved, allow] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [schedule, repeat] = useState(false),
    [picked, pick] = useState<Set<string>>(new Set()),
    [flows, setFlows] = useState<Flow[]>();
  const [result, set] = useState<{ data: Found[]; label: string }>();
  const [serial, again] = useState(0);
  const service = bridge.discovery.Service;

  useEffect(() => {
    if (!serial) return;
    let active = true,
      timer: number,
      pending = false;
    async function read() {
      pending = true;
      lock(true);
      fail("");
      try {
        const data: Found[] =
          mode === "Scan"
            ? await service.Scan(adapter, prefix, approved)
            : await service.Observe(adapter, prefix, approved);
        if (active) {
          set({
            data,
            label:
              (mode === "Scan" ? "Active scan" : "Neighbour cache") +
              " · " +
              prefix +
              " · " +
              new Date().toLocaleTimeString(),
          });
          pick(new Set());
          if (schedule && mode === "Passive")
            timer = window.setTimeout(read, 60000);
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
  }, [serial]);

  const rows = useMemo(
    () => (result?.data ?? []).map((n) => ({ n, m: reconcile(p, n) })),
    [result, p],
  );
  const fresh = rows.filter((r) => !r.m.known);

  async function add() {
    const chosen = fresh.filter((r) => picked.has(r.n.IP));
    if (!chosen.length) return;
    const base = p.Devices.length;
    const devices: Device[] = chosen.map(({ n }, k) => {
      const i = base + k;
      return {
        FloorID: "",
        Coverage: null,
        ID: crypto.randomUUID(),
        Name: (n.Host || (n.Vendor && !n.Vendor.startsWith("Private") ? n.Vendor + " " : "Host ") + n.IP).slice(0, 120),
        Kind: guess(n),
        IP: p.Devices.some((d) => d.IP === n.IP) ? "" : n.IP,
        Serial: "",
        LocalAdapter: "",
        MAC: n.MAC,
        Rack: "",
        U: 1,
        Height: 1,
        Status: "Existing",
        CostCents: 0,
        X: 70 + (i % 8) * 120,
        Y: Math.min(610, 80 + Math.floor(i / 8) * 90),
      };
    });
    if (await edit({ Devices: [...p.Devices, ...devices] })) pick(new Set());
  }

  const ready =
    approved && !!prefix && !!adapter && items.some((a) => a.Name === adapter);

  return (
    <div className="discovery">
      <div className="row segmented" role="tablist">
        {(
          [
            ["Passive", "Passive cache"],
            ["Scan", "Active scan"],
            ["Connections", "Connections"],
          ] as [Mode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            className={mode === m ? "primary" : ""}
            disabled={busy}
            onClick={() => {
              setMode(m);
              allow(false);
              fail("");
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "Passive" && (
        <p>
          Reads the adapter's Windows neighbour cache and DNS client cache. No
          packets are sent, so entries can be stale or incomplete.
        </p>
      )}
      {mode === "Scan" && (
        <p className="caution">
          Sends TCP connection attempts to every address in the scope on ports{" "}
          {Object.keys(services).join(", ")}, then reads the neighbour cache.
          Only networks attached to the adapter, /22 or smaller, one scan every
          30 seconds. Each scan is recorded in scan-audit.log. Security tools on
          the network may flag it. Scan only networks you are authorized to
          test.
        </p>
      )}
      {mode === "Connections" && (
        <p>
          Lists this computer's open TCP connections and listening ports from
          the Windows connection table, grouped by remote address. No packets
          are captured or sent. Packet-level capture is not included.
        </p>
      )}

      {mode !== "Connections" ? (
        <fieldset disabled={!!serial}>
          <div className="row">
            <label>
              Adapter
              <select
                value={adapter}
                onChange={(e) => {
                  choose(e.target.value);
                  scope(suggest(items.find((a) => a.Name === e.target.value)));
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
                  scope(e.target.value.trim());
                  allow(false);
                }}
              />
            </label>
            {mode === "Passive" && (
              <label className="check">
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
            )}
            <label className="check">
              <input
                type="checkbox"
                checked={approved}
                onChange={(e) => allow(e.target.checked)}
              />
              I am authorized for this adapter and scope
            </label>
            <button
              disabled={!ready}
              className="primary"
              onClick={() => {
                set(undefined);
                again((n) => n + 1);
              }}
            >
              {mode === "Scan" ? "Start scan" : "Read cache"}
            </button>
          </div>
        </fieldset>
      ) : (
        <div className="row">
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              lock(true);
              fail("");
              try {
                setFlows(await service.Flows());
              } catch (e) {
                fail(String(e));
              } finally {
                lock(false);
              }
            }}
          >
            {busy ? "Reading…" : flows ? "Refresh" : "Read connections"}
          </button>
        </div>
      )}

      {!!serial && (
        <button
          onClick={() => {
            again(0);
            lock(false);
            allow(false);
          }}
        >
          {busy
            ? mode === "Scan"
              ? "Cancel scan"
              : "Cancel read"
            : "Stop refresh"}
        </button>
      )}
      {busy && mode === "Scan" && (
        <p className="scanning" role="status">
          Scanning {prefix}. This can take up to three minutes.
        </p>
      )}
      {error && <strong role="alert">{error}</strong>}

      {mode === "Connections" && flows && <Connections flows={flows} />}

      {mode !== "Connections" && result && (
        <>
          <header className="found">
            <h3>
              {result.label} · {result.data.length} hosts
            </h3>
            <button
              className="primary"
              disabled={!picked.size}
              onClick={add}
            >
              Add {picked.size || ""} to plan
            </button>
          </header>
          <HostMap rows={rows} />
          <table className="hosts">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Select all new hosts"
                    disabled={!fresh.length}
                    checked={!!fresh.length && fresh.every((r) => picked.has(r.n.IP))}
                    onChange={(e) =>
                      pick(
                        new Set(e.target.checked ? fresh.map((r) => r.n.IP) : []),
                      )
                    }
                  />
                </th>
                <th>IP address</th>
                <th>MAC address</th>
                <th>Vendor</th>
                <th>Hostname</th>
                <th>Open ports</th>
                <th>Plan</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ n, m }) => (
                <tr key={n.IP + n.MAC}>
                  <td>
                    {!m.known && (
                      <input
                        type="checkbox"
                        aria-label={"Select " + n.IP}
                        checked={picked.has(n.IP)}
                        onChange={(e) => {
                          const s = new Set(picked);
                          if (e.target.checked) s.add(n.IP);
                          else s.delete(n.IP);
                          pick(s);
                        }}
                      />
                    )}
                  </td>
                  <td>
                    <code>{n.IP}</code>
                  </td>
                  <td>
                    <code>{n.MAC || "—"}</code>
                  </td>
                  <td>{n.Vendor || "—"}</td>
                  <td>{n.Host || "—"}</td>
                  <td>
                    {n.Ports?.length
                      ? n.Ports.map((x) => (
                          <span className="port" key={x} title={services[x]}>
                            {x}
                            <small>{services[x]}</small>
                          </span>
                        ))
                      : mode === "Scan"
                        ? "None open"
                        : "Not scanned"}
                  </td>
                  <td className={m.known ? "" : "new"}>{m.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

function HostMap({ rows }: { rows: { n: Found; m: { known: boolean } }[] }) {
  const shown = rows.slice(0, 24),
    count = shown.length;
  return (
    <>
      <svg viewBox="0 0 900 380" className="drawing discoverymap">
        <circle cx="450" cy="190" r="34" className="hub" />
        <text x="450" y="195" textAnchor="middle" className="hublabel">
          This PC
        </text>
        {shown.map(({ n, m }, i) => {
          const t = ((i + 0.5) * 2 * Math.PI) / Math.max(count, 1) - Math.PI / 2,
            ring = count > 12 && i % 2 ? 0.62 : 1,
            x = 450 + 360 * ring * Math.cos(t),
            y = 190 + 150 * ring * Math.sin(t);
          return (
            <g key={n.IP + n.MAC} className={m.known ? "known" : "fresh"}>
              <line x1={450} y1={190} x2={x} y2={y} />
              <rect x={x - 70} y={y - 17} width="140" height="34" rx="9" />
              <text x={x} y={y - 1} textAnchor="middle">
                {n.IP}
              </text>
              <text x={x} y={y + 11} textAnchor="middle" className="sub">
                {(n.Host || n.Vendor || n.MAC || "").slice(0, 22)}
              </text>
            </g>
          );
        })}
      </svg>
      {rows.length > 24 && <p>Diagram shows the first 24 hosts.</p>}
    </>
  );
}

function Connections({ flows }: { flows: Flow[] }) {
  const external = flows.filter((f) => !f.Listen && !f.Private).length;
  return (
    <>
      <h3>
        {flows.filter((f) => !f.Listen).length} remote addresses · {external}{" "}
        on the internet
      </h3>
      <table className="hosts">
        <thead>
          <tr>
            <th>Remote address</th>
            <th>Hostname</th>
            <th>Ports</th>
            <th>Processes</th>
            <th className="num">Connections</th>
          </tr>
        </thead>
        <tbody>
          {flows.map((f) => (
            <tr key={f.Remote}>
              <td>
                {f.Listen ? <b>{f.Remote}</b> : <code>{f.Remote}</code>}{" "}
                {!f.Listen && (
                  <span className={"tag " + (f.Private ? "lan" : "wan")}>
                    {f.Private ? "LAN" : "Internet"}
                  </span>
                )}
              </td>
              <td>{f.Host || "—"}</td>
              <td>
                {(f.Listen ? f.Locals : f.Ports)?.slice(0, 16).map((x) => (
                  <span className="port" key={x}>
                    {x}
                  </span>
                ))}
              </td>
              <td>{(f.Processes ?? []).join(", ") || "—"}</td>
              <td className="num">{f.Connections}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
