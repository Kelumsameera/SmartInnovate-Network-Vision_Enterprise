import type { Point } from "./model";

export interface Segment {
  a: Point;
  b: Point;
  layer: string;
}
export interface Drawing {
  segments: Segment[];
  layers: { name: string; count: number }[];
  /** Metres per drawing unit from $INSUNITS, or 0 when the file does not say. */
  units: number;
  skipped: number;
}

export const unitChoices: [string, number][] = [
  ["Millimetres", 0.001],
  ["Centimetres", 0.01],
  ["Metres", 1],
  ["Inches", 0.0254],
  ["Feet", 0.3048],
];
const insunits: Record<number, number> = {
  1: 0.0254,
  2: 0.3048,
  4: 0.001,
  5: 0.01,
  6: 1,
};

function arc(
  c: Point,
  r: number,
  from: number,
  to: number,
  layer: string,
  out: Segment[],
) {
  let sweep = to - from;
  while (sweep <= 0) sweep += 360;
  const steps = Math.max(4, Math.min(64, Math.ceil(sweep / 10)));
  let prev = {
    X: c.X + r * Math.cos((from * Math.PI) / 180),
    Y: c.Y + r * Math.sin((from * Math.PI) / 180),
  };
  for (let i = 1; i <= steps; i++) {
    const t = ((from + (sweep * i) / steps) * Math.PI) / 180,
      next = { X: c.X + r * Math.cos(t), Y: c.Y + r * Math.sin(t) };
    out.push({ a: prev, b: next, layer });
    prev = next;
  }
}

/** Reads 2D geometry from an ASCII DXF file. Blocks (INSERT) and text are skipped. */
export function parseDxf(text: string): Drawing {
  if (text.startsWith("AC10"))
    throw Error("This is a DWG file. In AutoCAD use Save As → DXF, then import the DXF.");
  if (text.startsWith("AutoCAD Binary DXF"))
    throw Error("Binary DXF is not supported. Save as ASCII DXF.");
  const lines = text.split(/\r?\n/);
  const pairs: [number, string][] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = parseInt(lines[i].trim(), 10);
    if (Number.isNaN(code)) throw Error("Not a valid DXF file");
    pairs.push([code, lines[i + 1].trim()]);
  }
  let units = 0;
  for (let i = 0; i < pairs.length - 1; i++)
    if (pairs[i][0] === 9 && pairs[i][1] === "$INSUNITS")
      units = insunits[+pairs[i + 1][1]] ?? 0;

  const start = pairs.findIndex(
    ([c, v], i) => c === 0 && v === "SECTION" && pairs[i + 1]?.[1] === "ENTITIES",
  );
  if (start < 0) throw Error("The DXF file has no ENTITIES section");

  const out: Segment[] = [];
  let skipped = 0;
  // Group entity records: each starts at a code-0 pair.
  const entities: { type: string; data: [number, string][] }[] = [];
  for (let i = start + 2; i < pairs.length; i++) {
    const [c, v] = pairs[i];
    if (c === 0) {
      if (v === "ENDSEC") break;
      entities.push({ type: v, data: [] });
    } else entities.at(-1)?.data.push([c, v]);
  }
  const num = (d: [number, string][], code: number, fallback = 0) => {
    const f = d.find(([c]) => c === code);
    return f ? parseFloat(f[1]) : fallback;
  };
  const layerOf = (d: [number, string][]) =>
    d.find(([c]) => c === 8)?.[1] || "0";

  for (let i = 0; i < entities.length; i++) {
    const { type, data } = entities[i],
      layer = layerOf(data);
    if (type === "LINE") {
      out.push({
        a: { X: num(data, 10), Y: num(data, 20) },
        b: { X: num(data, 11), Y: num(data, 21) },
        layer,
      });
    } else if (type === "LWPOLYLINE") {
      const pts: Point[] = [];
      for (const [c, v] of data) {
        if (c === 10) pts.push({ X: parseFloat(v), Y: 0 });
        else if (c === 20 && pts.length) pts[pts.length - 1].Y = parseFloat(v);
      }
      const closed = (num(data, 70) & 1) === 1;
      for (let k = 1; k < pts.length; k++)
        out.push({ a: pts[k - 1], b: pts[k], layer });
      if (closed && pts.length > 2)
        out.push({ a: pts[pts.length - 1], b: pts[0], layer });
    } else if (type === "POLYLINE") {
      const closed = (num(data, 70) & 1) === 1,
        pts: Point[] = [];
      while (entities[i + 1]?.type === "VERTEX") {
        i++;
        pts.push({ X: num(entities[i].data, 10), Y: num(entities[i].data, 20) });
      }
      if (entities[i + 1]?.type === "SEQEND") i++;
      for (let k = 1; k < pts.length; k++)
        out.push({ a: pts[k - 1], b: pts[k], layer });
      if (closed && pts.length > 2)
        out.push({ a: pts[pts.length - 1], b: pts[0], layer });
    } else if (type === "CIRCLE") {
      arc({ X: num(data, 10), Y: num(data, 20) }, num(data, 40), 0, 360, layer, out);
    } else if (type === "ARC") {
      arc(
        { X: num(data, 10), Y: num(data, 20) },
        num(data, 40),
        num(data, 50),
        num(data, 51),
        layer,
        out,
      );
    } else skipped++;
  }
  const finite = out.filter(
    (s) =>
      [s.a.X, s.a.Y, s.b.X, s.b.Y].every(Number.isFinite) &&
      (s.a.X !== s.b.X || s.a.Y !== s.b.Y),
  );
  const counts = new Map<string, number>();
  for (const s of finite) counts.set(s.layer, (counts.get(s.layer) ?? 0) + 1);
  return {
    segments: finite,
    layers: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    units,
    skipped,
  };
}

/**
 * Fits segments into the 1000 × 650 plan, flipping Y (CAD Y points up).
 * Returns walls and the plan scale in metres per plan unit.
 */
export function fit(segments: Segment[], metresPerUnit: number, limit: number) {
  if (!segments.length) throw Error("No lines on the chosen layers");
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const s of segments)
    for (const p of [s.a, s.b]) {
      minX = Math.min(minX, p.X);
      maxX = Math.max(maxX, p.X);
      minY = Math.min(minY, p.Y);
      maxY = Math.max(maxY, p.Y);
    }
  const w = maxX - minX || 1,
    h = maxY - minY || 1,
    k = Math.min(960 / w, 610 / h),
    ox = (1000 - w * k) / 2,
    oy = (650 - h * k) / 2;
  const at = (p: Point) => ({
    X: Math.min(1000, Math.max(0, Math.round((ox + (p.X - minX) * k) * 10) / 10)),
    Y: Math.min(650, Math.max(0, Math.round((oy + (maxY - p.Y) * k) * 10) / 10)),
  });
  const seen = new Set<string>();
  const walls: { A: Point; B: Point }[] = [];
  let dropped = 0;
  for (const s of segments) {
    const A = at(s.a),
      B = at(s.b);
    if (Math.hypot(A.X - B.X, A.Y - B.Y) < 0.5) {
      dropped++;
      continue;
    }
    const key = [A.X, A.Y, B.X, B.Y].join(),
      rev = [B.X, B.Y, A.X, A.Y].join();
    if (seen.has(key) || seen.has(rev)) continue;
    seen.add(key);
    walls.push({ A, B });
  }
  if (walls.length > limit) {
    // Keep the longest lines: they carry the building outline.
    walls.sort(
      (p, q) =>
        Math.hypot(q.A.X - q.B.X, q.A.Y - q.B.Y) -
        Math.hypot(p.A.X - p.B.X, p.A.Y - p.B.Y),
    );
    dropped += walls.length - limit;
    walls.length = limit;
  }
  return {
    walls,
    scale: metresPerUnit / k,
    dropped,
    size: [w * metresPerUnit, h * metresPerUnit] as [number, number],
  };
}
