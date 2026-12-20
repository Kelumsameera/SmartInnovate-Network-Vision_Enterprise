import { useState } from "react";
import type { Plan, Edit, Point } from "./model";
export function Drawing({ p, edit }: { p: Plan; edit: Edit }) {
  const [mode, tool] = useState("Move"),
    [start, mark] = useState<Point>(),
    [id, choose] = useState(""),
    [dist, setDist] = useState(1),
    [error, fail] = useState(""),
    [snap, grid] = useState(false);
  const nodes = new Map(p.Devices.map((d) => [d.ID, d]));
  function place(pt: Point) {
    if (mode === "Move") {
      if (id)
        edit({
          Devices: p.Devices.map((d) => (d.ID === id ? { ...d, ...pt } : d)),
        });
      return;
    }
    if (!start) {
      mark(pt);
      return;
    }
    const length = Math.hypot(pt.X - start.X, pt.Y - start.Y);
    if (!length) return;
    if (mode === "Wall") edit({ Walls: [...p.Walls, { A: start, B: pt }] });
    else edit({ Scale: dist / length });
    mark(undefined);
  }
  return (
    <>
      <div className="row">
        {["Move", "Wall", "Calibrate"].map((m) => (
          <button
            key={m}
            className={m === mode ? "primary" : ""}
            onClick={() => {
              tool(m);
              mark(undefined);
            }}
          >
            {m}
          </button>
        ))}
        {mode === "Move" && (
          <select
            aria-label="Device"
            value={id}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Select device</option>
            {p.Devices.map((d) => (
              <option key={d.ID} value={d.ID}>
                {d.Name}
              </option>
            ))}
          </select>
        )}
        {mode === "Calibrate" && (
          <label>
            Reference (m)
            <input
              type="number"
              min=".01"
              step=".01"
              value={dist}
              onChange={(e) => setDist(+e.target.value)}
            />
          </label>
        )}
        <label>
          <input type="checkbox" checked={snap} onChange={() => grid(!snap)} />
          Snap
        </label>
        <button
          disabled={!p.Walls.length}
          onClick={() => edit({ Walls: p.Walls.slice(0, -1) })}
        >
          Undo last wall
        </button>
      </div>
      <p>
        {mode === "Move"
          ? "Select a device, then click its destination."
          : start
            ? "Click the end point."
            : "Click the first point."}{" "}
        Grid spacing {(p.Scale * 10).toFixed(3)} m · Manual links
      </p>
      <svg
        className="drawing"
        viewBox="0 0 1000 650"
        onClick={(e) => {
          const svg = e.currentTarget,
            m = svg.getScreenCTM();
          if (!m) return;
          const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            m.inverse(),
          );
          const unit = snap ? 10 : 1;
          place({
            X: Math.round(q.x / unit) * unit,
            Y: Math.round(q.y / unit) * unit,
          });
        }}
      >
        <defs>
          <pattern
            id="grid"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="1" cy="1" r=".8" fill="currentColor" opacity=".32" />
          </pattern>
        </defs>
        {p.Background && (
          <image href={p.Background} width="1000" height="650" opacity=".55" />
        )}
        <rect width="1000" height="650" fill="url(#grid)" />
        {p.Walls.map(({ A, B }, i) => (
          <line
            key={i}
            x1={A.X}
            y1={A.Y}
            x2={B.X}
            y2={B.Y}
            stroke="currentColor"
            strokeWidth="5"
          >
            <title>
              {(Math.hypot(A.X - B.X, A.Y - B.Y) * p.Scale).toFixed(2)} m
            </title>
          </line>
        ))}
        {p.Cables.map((c) => {
          const a = nodes.get(c.From)!,
            b = nodes.get(c.To)!;
          return (
            <line
              key={c.ID}
              x1={a.X}
              y1={a.Y}
              x2={b.X}
              y2={b.Y}
              stroke="#3b91ff"
              strokeWidth="3"
            >
              <title>
                {c.Medium} {c.PortA} — {c.PortB}
              </title>
            </line>
          );
        })}
        {p.Devices.map((d) => (
          <g
            key={d.ID}
            transform={"translate(" + d.X + " " + d.Y + ")"}
            onClick={(e) => {
              if (mode === "Move") {
                e.stopPropagation();
                choose(d.ID);
              }
            }}
          >
            <circle
              r="11"
              stroke="#082440"
              strokeWidth="3"
              fill={id === d.ID ? "#fba937" : "#35dded"}
            />
            <text y="28" textAnchor="middle" fill="currentColor">
              {d.Name}
            </text>
          </g>
        ))}
        {start && <circle cx={start.X} cy={start.Y} r="5" fill="orange" />}
      </svg>
      <label>
        Background (PNG or JPEG)
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            fail("");
            if (f.size > 5500000) {
              fail("Choose an image below 5.5 MB");
              return;
            }
            const r = new FileReader();
            r.onload = () => edit({ Background: String(r.result) });
            r.onerror = () => fail("Image read failed");
            r.readAsDataURL(f);
          }}
        />
      </label>
      {p.Background && (
        <button onClick={() => edit({ Background: "" })}>
          Remove background
        </button>
      )}
      {error}
    </>
  );
}
