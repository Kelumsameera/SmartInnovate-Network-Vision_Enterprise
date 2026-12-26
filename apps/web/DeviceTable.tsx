import { useMemo, useState } from "react";
import { useLanguage } from "./locale";
import type { Plan } from "./model";
import type { Go } from "./Navigation";
import { statusLabel, type Evaluation, type Status } from "./status";
import { unassessedLabel, type Unassessed } from "./telemetry";

const PAGE = 100;
const columns = ["Name", "Type", "IP", "Status", "Links"] as const;
type Column = (typeof columns)[number];
const severity: Record<Status, number> = {
  offline: 0,
  warning: 1,
  online: 2,
  unknown: 3,
};
interface Row {
  id: string;
  Name: string;
  Type: string;
  IP: string;
  Status: Status;
  Reason?: Unassessed;
  Links: number;
}
function deviceRows(p: Plan, e: Evaluation): Row[] {
  const links = new Map<string, number>();
  for (const c of p.Cables)
    for (const id of [c.From, c.To]) links.set(id, (links.get(id) ?? 0) + 1);
  return p.Devices.map((d) => ({
    id: d.ID,
    Name: d.Name,
    Type: d.Kind,
    IP: d.IP,
    Status: e.nodes.get(d.ID)!.status,
    Reason: e.nodes.get(d.ID)!.reason,
    Links: links.get(d.ID) ?? 0,
  }));
}
function compare(a: Row, b: Row, by: Column) {
  if (by === "Links") return a.Links - b.Links;
  if (by === "Status") return severity[a.Status] - severity[b.Status];
  // Numeric collation orders 10.0.0.9 before 10.0.0.10.
  return a[by].localeCompare(b[by], "en", { numeric: true });
}

export function DeviceTable({
  p,
  states,
  go,
}: {
  p: Plan;
  states: Evaluation;
  go: Go;
}) {
  const { t } = useLanguage();
  const [status, filter] = useState<Status | "all">("all"),
    [query, search] = useState(""),
    [sort, order] = useState<{ by: Column; down: boolean }>({
      by: "Status",
      down: false,
    });
  const rows = useMemo(() => deviceRows(p, states), [p, states]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter(
        (r) =>
          (status === "all" || r.Status === status) &&
          (!q || `${r.Name} ${r.Type} ${r.IP}`.toLowerCase().includes(q)),
      )
      .sort(
        (a, b) =>
          compare(a, b, sort.by) * (sort.down ? -1 : 1) ||
          a.Name.localeCompare(b.Name),
      );
  }, [rows, status, query, sort]);
  const count = (s: Status) => rows.filter((r) => r.Status === s).length;
  return (
    <div className="card devices">
      <h3>
        {t("Devices")}
        <input
          type="search"
          aria-label="Filter devices"
          placeholder="Name, type or IP"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </h3>
      <div className="chips" role="group" aria-label="Device status">
        {(["all", "online", "warning", "offline", "unknown"] as const).map(
          (s) => (
            <button
              key={s}
              className={"chip " + s}
              aria-pressed={status === s}
              onClick={() => filter(s)}
            >
              {s !== "all" && <i className={"dot " + s} />}
              {t(s === "all" ? "All" : statusLabel[s])}{" "}
              <b>{s === "all" ? rows.length : count(s)}</b>
            </button>
          ),
        )}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c}
                  className={c === "Links" ? "number" : ""}
                  aria-sort={
                    sort.by !== c
                      ? "none"
                      : sort.down
                        ? "descending"
                        : "ascending"
                  }
                >
                  <button
                    onClick={() =>
                      order({ by: c, down: sort.by === c && !sort.down })
                    }
                  >
                    {t(c)}
                    <span aria-hidden="true">
                      {sort.by !== c ? "" : sort.down ? "↓" : "↑"}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, PAGE).map((r) => (
              <tr key={r.id}>
                <td>
                  <button onClick={() => go(1, r.IP || r.Name)}>
                    {r.Name}
                  </button>
                </td>
                <td>{r.Type}</td>
                <td>{r.IP || "–"}</td>
                <td title={states.nodes.get(r.id)?.detail}>
                  <i className={"dot " + r.Status} />
                  {t(statusLabel[r.Status])}
                  {r.Reason && <small> · {t(unassessedLabel[r.Reason])}</small>}
                </td>
                <td className="number">{r.Links}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && (
          <p>
            {rows.length
              ? "No device matches these filters."
              : "No devices documented. Add them in Inventory."}
          </p>
        )}
      </div>
      {shown.length > PAGE && (
        <small>
          Showing {PAGE} of {shown.length}. Narrow the search to see others.
        </small>
      )}
    </div>
  );
}
