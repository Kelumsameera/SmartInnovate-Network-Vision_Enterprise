import { useState } from "react";
import { impact, type Plan } from "./model";

export function Study({ p }: { p: Plan }) {
  const [root, setRoot] = useState(""),
    [failed, setFailed] = useState<string[]>([]);
  const choices = p.Devices.map((d) => (
    <option key={d.ID} value={d.ID}>
      {d.Name}
    </option>
  ));
  return (
    <>
      <p>
        Simulation only. Compare undirected cable reachability before and after
        selected devices fail. Routing and power dependencies are excluded.
      </p>
      <label>
        Origin
        <select value={root} onChange={(e) => setRoot(e.target.value)}>
          <option value="">Choose device</option>
          {choices}
        </select>
      </label>
      <label>
        Failed devices (Ctrl to select several)
        <select
          multiple
          value={failed}
          onChange={(e) =>
            setFailed(Array.from(e.target.selectedOptions, (o) => o.value))
          }
        >
          {choices}
        </select>
      </label>
      {root && failed.length > 0 && (
        <section>
          <h3>Lost reachability including failed device</h3>
          {impact(p, root, failed)
            .map((d) => d.Name)
            .join(", ") || "No change"}
        </section>
      )}
    </>
  );
}
