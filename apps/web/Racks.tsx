import type { Plan } from "./model";
import { Signal, type Snapshot } from "./Operations";

export function Racks({ p, live }: { p: Plan; live: Snapshot }) {
  const racks = new Set(p.Devices.map((d) => d.Rack).filter(Boolean));
  return (
    <>
      <p>Assign a rack and unit range in Inventory. Each rack has 42 units.</p>
      <div className="racks">
        {[...racks].map((r) => (
          <section key={r}>
            <h3>{r}</h3>
            {Array.from({ length: 42 }, (_, i) => {
              const u = 42 - i,
                d = p.Devices.find(
                  (d) => d.Rack === r && u >= d.U && u < d.U + d.Height,
                );
              return (
                <code key={u} className={d ? "occupied" : ""}>
                  U{u}　{d?.Name}
                  {d && d.U === u && <Signal device={d} live={live} />}
                </code>
              );
            })}
          </section>
        ))}
      </div>
    </>
  );
}
