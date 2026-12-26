import { useMemo, useState } from "react";
import type { Point } from "./model";
import { fit, parseDxf, unitChoices, type Drawing } from "./dxf";

type Walls = { A: Point; B: Point }[];

/** Imports an AutoCAD DXF drawing as floor walls after a layer and unit preview. */
export function DxfImport({
  walls,
  apply,
}: {
  walls: number;
  apply: (walls: Walls, scale: number, replace: boolean) => Promise<boolean>;
}) {
  const [file, setFile] = useState<{ name: string; d: Drawing }>(),
    [layers, setLayers] = useState<Set<string>>(new Set()),
    [unit, setUnit] = useState(0.001),
    [replace, setReplace] = useState(true),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);

  const limit = Math.max(0, 9000 - (replace ? 0 : walls));
  const result = useMemo(() => {
    if (!file) return;
    try {
      return fit(
        file.d.segments.filter((s) => layers.has(s.layer)),
        unit,
        limit,
      );
    } catch (e) {
      return String(e);
    }
  }, [file, layers, unit, limit]);

  return (
    <section className="dxf">
      <header>
        <div>
          <h3>Import AutoCAD plan</h3>
          <p>
            DXF drawings become walls on this floor, scaled to real metres. For
            a DWG file, use Save As → DXF in AutoCAD first.
          </p>
        </div>
        <label className="filebtn">
          Choose DXF file
          <input
            type="file"
            accept=".dxf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              fail("");
              if (f.size > 40_000_000) {
                fail("Choose a DXF file below 40 MB");
                return;
              }
              const r = new FileReader();
              r.onload = () => {
                try {
                  const d = parseDxf(String(r.result));
                  if (!d.segments.length)
                    throw Error("No lines, polylines, arcs or circles were found");
                  setFile({ name: f.name, d });
                  // Text, dimension and hatch layers are usually noise: start with the rest.
                  const noisy = /dim|text|hatch|anno|furn|symbol|title/i;
                  const pick = d.layers.filter((l) => !noisy.test(l.name));
                  setLayers(new Set((pick.length ? pick : d.layers).map((l) => l.name)));
                  if (d.units) setUnit(d.units);
                } catch (x) {
                  setFile(undefined);
                  fail(x instanceof Error ? x.message : String(x));
                }
              };
              r.onerror = () => fail("File read failed");
              r.readAsText(f);
            }}
          />
        </label>
      </header>
      {error && <strong role="alert">{error}</strong>}
      {file && (
        <div className="dxfbody">
          <div className="dxfside">
            <p>
              <b>{file.name}</b>
              <br />
              {file.d.segments.length.toLocaleString()} lines on {file.d.layers.length}{" "}
              layers
              {file.d.skipped > 0 && <> · {file.d.skipped.toLocaleString()} text, block or other items skipped</>}
            </p>
            <label>
              Drawing units
              <select value={unit} onChange={(e) => setUnit(+e.target.value)}>
                {unitChoices.map(([n, v]) => (
                  <option key={n} value={v}>
                    {n}
                    {file.d.units === v ? " (from file)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="layers">
              <legend>Layers</legend>
              {file.d.layers.map((l) => (
                <label key={l.name} className="check">
                  <input
                    type="checkbox"
                    checked={layers.has(l.name)}
                    onChange={(e) => {
                      const s = new Set(layers);
                      if (e.target.checked) s.add(l.name);
                      else s.delete(l.name);
                      setLayers(s);
                    }}
                  />
                  <span>{l.name}</span>
                  <small>{l.count.toLocaleString()}</small>
                </label>
              ))}
            </fieldset>
            <label className="check">
              <input type="checkbox" checked={replace} onChange={() => setReplace(!replace)} />
              Replace existing walls
            </label>
            {typeof result === "object" && (
              <p>
                {result.size[0].toFixed(1)} × {result.size[1].toFixed(1)} m ·{" "}
                {result.walls.length.toLocaleString()} walls
                {result.dropped > 0 && <> · {result.dropped.toLocaleString()} tiny or extra lines left out</>}
              </p>
            )}
            {typeof result === "string" && <strong>{result}</strong>}
            <div className="row">
              <button
                className="primary"
                disabled={busy || typeof result !== "object" || !result.walls.length}
                onClick={async () => {
                  if (typeof result !== "object") return;
                  lock(true);
                  if (await apply(result.walls, result.scale, replace)) setFile(undefined);
                  lock(false);
                }}
              >
                {busy ? "Importing…" : "Import walls"}
              </button>
              <button onClick={() => setFile(undefined)}>Cancel</button>
            </div>
          </div>
          <svg viewBox="0 0 1000 650" className="dxfpreview" aria-label="DXF preview">
            {typeof result === "object" &&
              result.walls.map((w, i) => (
                <line key={i} x1={w.A.X} y1={w.A.Y} x2={w.B.X} y2={w.B.Y} />
              ))}
          </svg>
        </div>
      )}
    </section>
  );
}
