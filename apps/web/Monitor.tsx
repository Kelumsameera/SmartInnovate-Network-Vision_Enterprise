import { useState, useEffect } from "react";
import { type Adapter, flow, state } from "./model";
import { ArrowDownLeft, ArrowUpRight, Network } from "lucide-react";
function rate(n: number) {
  return n >= 1e6
    ? (n / 1e6).toFixed(2) + " Mbps"
    : n >= 1000
      ? (n / 1000).toFixed(1) + " kbps"
      : Math.round(n) + " bps";
}
export function Stream({ value, tx = false }: { value: number; tx?: boolean }) {
  const level = flow(value);
  return (
    <div className={tx ? "tx" : "rx"}>
      {tx ? <ArrowUpRight /> : <ArrowDownLeft />}
      <span>{tx ? "Send" : "Receive"}</span>
      <svg viewBox="0 0 220 16" preserveAspectRatio="none">
        <path d="M0 8H220" stroke="var(--line)" />
        {level > 0 && (
          <path
            d={tx ? "M0 8H220" : "M220 8H0"}
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth={1 + level / 2}
            strokeDasharray={"3 " + (46 - level * 4)}
            style={
              {
                animationDuration: 3 / level + "s",
                "--step": -(49 - level * 4),
              } as React.CSSProperties
            }
            className="flow"
          />
        )}
      </svg>
      <b>{rate(value)}</b>
    </div>
  );
}
export function useTelemetry() {
  const [frames, set] = useState<Adapter[][]>([]),
    [now, tick] = useState(Date.now()),
    [error, fail] = useState(false);
  useEffect(() => {
    let active = true,
      timer: number;
    async function read() {
      try {
        const a = await window.go.monitoring.Monitor.Interfaces();
        if (active) {
          set((prev) => [...prev.slice(-299), a]);
          fail(false);
          tick(Date.now());
        }
      } catch {
        if (active) fail(true);
      } finally {
        if (active) timer = window.setTimeout(read, 2000);
      }
    }
    read();
    const clock = setInterval(() => tick(Date.now()), 1000);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(clock);
    };
  }, []);
  return { frames, now, error };
}
export function Monitor({ feed }: { feed: ReturnType<typeof useTelemetry> }) {
  const { frames, now, error } = feed;
  const [recording, freeze] = useState<Adapter[][]>(),
    [index, seek] = useState(0),
    [playing, play] = useState(false);
  useEffect(() => {
    if (!recording || !playing) return;
    if (index >= recording.length - 1) {
      play(false);
      return;
    }
    const gap = recording[index + 1][0].At - recording[index][0].At;
    const timer = setTimeout(
      () => seek(index + 1),
      Math.max(50, Math.min(60000, gap)),
    );
    return () => clearTimeout(timer);
  }, [recording, index, playing]);
  const items = recording?.[index] ?? frames.at(-1) ?? [];
  return (
    <>
      <div className="row">
        {recording ? (
          <>
            <b>Historical · {new Date(items[0].At).toLocaleTimeString()}</b>
            <input
              aria-label="Recorded sample"
              type="range"
              min="0"
              max={recording.length - 1}
              value={index}
              onChange={(e) => {
                play(false);
                seek(Number(e.target.value));
              }}
            />
            <button
              onClick={() => {
                if (index === recording.length - 1) seek(0);
                play(!playing);
              }}
            >
              {playing ? "Pause" : "Play"}
            </button>
            <button
              className="primary"
              onClick={() => {
                freeze(undefined);
                play(false);
              }}
            >
              Return to live
            </button>
          </>
        ) : (
          <>
            <b>Live · {frames.length} samples</b>
            <button
              disabled={frames.filter((f) => f.length).length < 2}
              onClick={() => {
                freeze(frames.filter((f) => f.length));
                seek(0);
              }}
            >
              Review session
            </button>
          </>
        )}
      </div>
      <p>
        Local interfaces · Approximate 2 second interval · Operating system
        counters
      </p>
      {error && <strong>Live interface sampling failed. Retrying…</strong>}
      {!items.length && !error && "Reading local adapters…"}
      {items.map((a) => {
        const s = state(a, recording ? a.At : now);
        return (
          <section key={a.Name} className="adapter">
            <div>
              <h3>
                <Network />
                {a.Name}
              </h3>
              <code>{a.MAC}</code>
              {a.Addresses.map((ip) => (
                <code key={ip}>{ip}</code>
              ))}
            </div>
            <div>
              {s === "Measured" ? (
                <>
                  <Stream value={a.Rx} />
                  <Stream value={a.Tx} tx />
                </>
              ) : (
                <p>No current rate</p>
              )}
            </div>
            <small className={s}>{s}</small>
          </section>
        );
      })}
    </>
  );
}
