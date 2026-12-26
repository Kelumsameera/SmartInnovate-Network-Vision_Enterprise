import type { Plan } from "./model";

const lkr = new Intl.NumberFormat("en-LK", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function Costs({ p }: { p: Plan }) {
  const rows = [...p.Devices, ...p.Cables];
  const total = rows.reduce((sum, d) => sum + d.CostCents, 0);
  return (
    <div className="costs">
      <header>
        <div>
          <h3>SmartInnovate · {p.Site}</h3>
          <p>Equipment and cable estimates in LKR</p>
        </div>
        <button className="print" onClick={() => window.print()}>
          Print or save PDF
        </button>
      </header>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Type</th>
            <th className="num">LKR</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.ID}>
              <td>{"Name" in d ? d.Name : d.PortA + " – " + d.PortB}</td>
              <td>{"Name" in d ? d.Kind : d.Medium + " cable"}</td>
              <td className="num">{lkr.format(d.CostCents / 100)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan={2}>Total</th>
            <td className="num">{lkr.format(total / 100)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
