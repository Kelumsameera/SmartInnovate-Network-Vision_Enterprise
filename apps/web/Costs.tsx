import type { Plan } from "./model";

export function Costs({ p }: { p: Plan }) {
  const rows = [...p.Devices, ...p.Cables];
  return (
    <>
      <button className="print" onClick={() => window.print()}>
        Print or save PDF
      </button>
      <h3>SmartInnovate · {p.Site}</h3>
      <p>Equipment and cable estimates · LKR</p>
      {rows.map((d) => (
        <section key={d.ID}>
          {"Name" in d ? d.Name : d.Medium} · {(d.CostCents / 100).toFixed(2)}
        </section>
      ))}
      <h2>
        Total LKR{" "}
        {(rows.reduce((sum, d) => sum + d.CostCents, 0) / 100).toFixed(2)}
      </h2>
    </>
  );
}
