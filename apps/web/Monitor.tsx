import { http, desktop, bridge } from "./transport";
import { decodeRecording } from "./recording";
import { useState, useEffect } from "react";
import { type Adapter, type Plan, flow, state } from "./model";
import { ArrowDownLeft, ArrowUpRight, Network } from "lucide-react";
function rate(n: number) {
  return n >= 1e6
    ? (n / 1e6).toFixed(2) + " Mbps"
    : n >= 1000
      ? (n / 1000).toFixed(1) + " kbps"
      : Math.round(n) + " bps";
}
function Stream({ value, tx = false }: { value: number; tx?: boolean }) {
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
/** Readings of adapters explicitly linked to inventory records. */
export function BoundAdapters({
  p,
  adapters,
  now,
}: {
  p: Plan;
  adapters: Map<string, Adapter>;
  now: number;
}) {
  return p.Devices.filter((d) => d.LocalAdapter).map((d) => {
    const a = adapters.get(d.LocalAdapter),
      status = a ? state(a, now) : "Missing";
    return (
      <section className="adapter" key={d.ID}>
        <div>
          <b>{d.Name}</b>
          <code>{d.LocalAdapter}</code>
        </div>
        <div>
          {a && status === "Measured" && (
            <>
              <Stream value={a.Rx} />
              <Stream value={a.Tx} tx />
            </>
          )}
        </div>
        <small>{status}</small>
      </section>
    );
  });
}
export function useTelemetry(site: number) {
  const [saving, save] = useState(false);
  const [owner, assign] = useState(site);
  const [frames, set] = useState<Adapter[][]>([]),
    [now, tick] = useState(Date.now()),
    [error, fail] = useState(false);
  useEffect(() => {
    set([]);
    assign(site);
    let active = true,
      timer: number;
    let pushed = 0;
    function accept(a: Adapter[]) {
      if (!active) return;
      set((prev) =>
        !desktop &&
        prev.length &&
        (prev.at(-1)?.[0]?.At ?? 0) >= (a[0]?.At ?? 0)
          ? prev
          : [...prev.slice(-299), a],
      );
      fail(false);
      tick(Date.now());
    }
    const stop =
      !desktop && site
        ? http.subscribe(site, (a) => {
            pushed = Date.now();
            accept(a);
          })
        : undefined;
    async function read() {
      try {
        if (Date.now() - pushed > 5000)
          accept(await bridge.monitoring.Monitor.Interfaces());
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
      stop?.();
      clearTimeout(timer);
      clearInterval(clock);
    };
  }, [site]);
  return { frames: owner === site ? frames : [], now, error, saving, save };
}
export function Monitor({
  feed,
  history,
}: {
  feed: ReturnType<typeof useTelemetry>;
  history: boolean;
}) {
  const { frames, now, error } = feed;
  const [speed, pace] = useState(1),
    [message, notify] = useState("");
  async function archive() {
    try {
      const a = await bridge.monitoring.Monitor.History();
      if (!a.length) {
        notify("No saved frames yet");
        return;
      }
      notify("");
      freeze(a);
      source(false);
      seek(0);
      play(false);
    } catch (e) {
      notify(String(e));
    }
  }

  const [external, source] = useState(false),
    [invalid, warn] = useState(false);
  const [recording, freeze] = useState<Adapter[][] | undefined>(() =>
      history && frames.some((f) => f.length)
        ? frames.filter((f) => f.length)
        : undefined,
    ),
    [index, seek] = useState(0),
    [playing, play] = useState(false);
  useEffect(() => {
    if (!recording || !playing) return;
    if (index >= recording.length - 1) {
      play(false);
      return;
    }
    const gap = recording[index + 1][0].At - recording[index][0].At;
    let remaining = Math.max(0, gap / speed),
      timer: number;
    function schedule() {
      const delay = Math.min(remaining, 2147483647);
      remaining -= delay;
      timer = window.setTimeout(
        () => (remaining > 0 ? schedule() : seek(index + 1)),
        delay,
      );
    }
    schedule();
    return () => clearTimeout(timer);
  }, [recording, index, playing, speed]);
  const items = recording?.[index] ?? frames.at(-1) ?? [];
  return (
    <>
      <div className="row">
        {desktop && (
          <button
            onClick={async () => {
              try {
                await bridge.monitoring.Monitor.Recording(!feed.saving);
                feed.save(!feed.saving);
                notify("");
              } catch (e) {
                notify(String(e));
              }
            }}
          >
            {feed.saving
              ? "Stop saving host readings"
              : "Save host readings locally"}
          </button>
        )}
        <button onClick={archive}>Open saved history</button>
        {message && <span>{message}</span>}
        {recording ? (
          <>
            <label>
              Speed
              <select
                value={speed}
                onChange={(e) => pace(Number(e.target.value))}
              >
                {[0.5, 1, 2, 5, 10, 60].map((n) => (
                  <option key={n} value={n}>
                    {n}x
                  </option>
                ))}
              </select>
            </label>
            <b>
              Historical {external ? "(imported, unverified)" : "(local)"} ·{" "}
              {new Date(items[0].At).toLocaleString()}
            </b>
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
                source(false);
                play(false);
              }}
            >
              Return to live
            </button>
          </>
        ) : (
          <>
            <label>
              Open agent recording
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  try {
                    if (file.size > 8388608) throw Error();
                    freeze(decodeRecording(await file.text()));
                    source(true);
                    play(false);
                    seek(0);
                    warn(false);
                  } catch {
                    warn(true);
                  }
                }}
              />
            </label>
            {invalid && (
              <strong>Invalid recording or file exceeds 8 MiB</strong>
            )}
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
        {external
          ? "Imported adapter history"
          : desktop
            ? "Local interfaces"
            : "Site agent"}{" "}
        · Approximate 2 second interval ·{" "}
        {items.some((a) => a.Source === "SNMPv3")
          ? "Agent-reported SNMPv3 counters"
          : "Operating system counters"}
      </p>
      {error && <strong>Live interface sampling failed. Retrying…</strong>}
      {!items.length && !error && "Waiting for adapter samples…"}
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
              {a.Source === "SNMPv3" && (
                <code>
                  IF-MIB /{" "}
                  {a.SpeedMbps ? a.SpeedMbps + " Mbps" : "Speed unknown"} /
                  Advertised LLDP {a.LLDP || "unknown"} / CDP{" "}
                  {a.CDP || "unknown"}
                </code>
              )}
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
