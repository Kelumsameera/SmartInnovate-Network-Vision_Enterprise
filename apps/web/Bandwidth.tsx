import { useMemo, useState } from "react";
import { useLanguage } from "./locale";
import { rate } from "./metrics";
import { state, type Adapter } from "./model";

const W = 560,
  H = 210,
  LEFT = 76,
  RIGHT = 12,
  TOP = 10,
  BOTTOM = 26;
interface Sample {
  at: number;
  rx: number;
  tx: number;
}
/** One interface over time. A gap or an unmeasured frame breaks the line. */
function series(frames: Adapter[][], name: string, from: number): Sample[][] {
  const runs: Sample[][] = [];
  let run: Sample[] | undefined;
  for (const frame of frames) {
    const a = frame.find((x) => x.Name === name);
    if (!a || a.At < from) continue;
    if (state(a, a.At) !== "Measured") {
      run = undefined;
      continue;
    }
    if (!run || a.At - run.at(-1)!.at > 6000) runs.push((run = []));
    run.push({ at: a.At, rx: a.Rx, tx: a.Tx });
  }
  return runs;
}
export function ceiling(n: number) {
  const base = 10 ** Math.floor(Math.log10(Math.max(1, n)));
  return [1, 2, 5, 10].map((m) => m * base).find((v) => v >= n)!;
}
const clock = (at: number) =>
  new Date(at).toLocaleTimeString("en-GB", { timeZone: "Asia/Colombo" });

export function Bandwidth({
  frames,
  now,
  range,
}: {
  frames: Adapter[][];
  now: number;
  range: number;
}) {
  const { t } = useLanguage();
  const [choice, choose] = useState(""),
    [hover, aim] = useState<number>();
  const latest = frames.at(-1) ?? [];
  const busiest = [...latest].sort((a, b) => b.Rx + b.Tx - a.Rx - a.Tx)[0];
  // The first busy interface stays selected so the line does not swap identity.
  if (!choice && busiest && busiest.Rx + busiest.Tx > 0) choose(busiest.Name);
  const name = choice || busiest?.Name || "";
  const runs = useMemo(
    () => series(frames, name, now - range),
    [frames, name, now, range],
  );
  const points = runs.flat(),
    top = ceiling(Math.max(1000, ...points.map((s) => Math.max(s.rx, s.tx))));
  const x = (at: number) =>
      LEFT + (W - LEFT - RIGHT) * (1 - (now - at) / range),
    y = (v: number) => TOP + (H - TOP - BOTTOM) * (1 - v / top);
  const near =
    hover === undefined || !points.length
      ? undefined
      : points.reduce((a, b) =>
          Math.abs(x(b.at) - hover) < Math.abs(x(a.at) - hover) ? b : a,
        );
  return (
    <div className="card bandwidth">
      <h3>
        {t("Bandwidth")}
        <select
          aria-label="Bandwidth source"
          value={name}
          onChange={(e) => choose(e.target.value)}
        >
          {[...new Set([name, ...latest.map((a) => a.Name)])].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </h3>
      <ul className="legend">
        <li>
          <i className="lane in" />
          {t("Inbound")}
        </li>
        <li>
          <i className="lane out" />
          {t("Outbound")}
        </li>
        <li className="readout">
          {near
            ? `${clock(near.at)}  In ${rate(near.rx)}  Out ${rate(near.tx)}`
            : "One interface, not a WAN total"}
        </li>
      </ul>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        role="img"
        aria-label={`Inbound and outbound rate of ${name || "no interface"}`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          aim(((e.clientX - r.left) / r.width) * W);
        }}
        onPointerLeave={() => aim(undefined)}
      >
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <path
              className="gridline"
              d={`M${LEFT} ${y(top * f)}H${W - RIGHT}`}
            />
            <text x={LEFT - 8} y={y(top * f) + 4} textAnchor="end">
              {rate(top * f)}
            </text>
          </g>
        ))}
        <text x={LEFT} y={H - 6}>
          {clock(now - range)}
        </text>
        <text x={W - RIGHT} y={H - 6} textAnchor="end">
          {clock(now)}
        </text>
        {(["rx", "tx"] as const).map((k) =>
          runs.map((run) => (
            <path
              key={k + run[0].at}
              className={k === "rx" ? "series in" : "series out"}
              d={
                "M" +
                run.map((s) => `${x(s.at)} ${y(s[k])}`).join("L") +
                (run.length === 1 ? "h.1" : "")
              }
            />
          )),
        )}
        {near && (
          <>
            <path
              className="crosshair"
              d={`M${x(near.at)} ${TOP}V${H - BOTTOM}`}
            />
            <circle
              className="point in"
              cx={x(near.at)}
              cy={y(near.rx)}
              r="4"
            />
            <circle
              className="point out"
              cx={x(near.at)}
              cy={y(near.tx)}
              r="4"
            />
          </>
        )}
        {!points.length && (
          <text x={(W + LEFT) / 2} y={H / 2} textAnchor="middle">
            {t("No measured data")}
          </text>
        )}
      </svg>
      <details>
        <summary>{t("Recent readings")}</summary>
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>In</th>
              <th>Out</th>
            </tr>
          </thead>
          <tbody>
            {points
              .slice(-10)
              .reverse()
              .map((s) => (
                <tr key={s.at}>
                  <td>{clock(s.at)}</td>
                  <td>{rate(s.rx)}</td>
                  <td>{rate(s.tx)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
