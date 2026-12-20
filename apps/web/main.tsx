import { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Boxes,
  Cable,
  Server,
  Sun,
  Network,
  Layers,
  ClipboardList,
  GitBranch,
  RadioTower,
} from "lucide-react";
import { Monitor, useTelemetry, Stream } from "./Monitor";
import { state } from "./model";
import { type Plan, type Edit, impact } from "./model";
import { Inventory, Links } from "./Records";
import { Drawing } from "./Drawing";
import "./style.css";
const Twin = lazy(() => import("./Twin"));
const pages = [
  "Interfaces",
  "Inventory",
  "Floor plan",
  "Cables",
  "Racks",
  "3D view",
  "Failure study",
  "Costs",
];
const icons = [
  Activity,
  Network,
  Layers,
  Cable,
  Server,
  Boxes,
  GitBranch,
  ClipboardList,
];
function Study({ p }: { p: Plan }) {
  const [root, setRoot] = useState(""),
    [failed, setFailed] = useState("");
  const choices = p.Devices.map((d) => (
    <option key={d.ID} value={d.ID}>
      {d.Name}
    </option>
  ));
  return (
    <>
      <p>
        Simulation only. Compare undirected cable reachability before and after
        one device fails. Routing and power dependencies are excluded.
      </p>
      <label>
        Origin
        <select value={root} onChange={(e) => setRoot(e.target.value)}>
          <option value="">Choose device</option>
          {choices}
        </select>
      </label>
      <label>
        Failed device
        <select value={failed} onChange={(e) => setFailed(e.target.value)}>
          <option value="">Choose device</option>
          {choices}
        </select>
      </label>
      {root && failed && (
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
function App() {
  const feed = useTelemetry();
  const adapters = new Map(
    (feed.frames.at(-1) ?? [])
      .filter((a) => a.MAC)
      .map((a) => [a.Name + " | " + a.MAC, a]),
  );
  const [page, nav] = useState(0),
    [light, theme] = useState(false),
    [plan, set] = useState<Plan>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    window.go?.application.Workspace.Load()
      .then(set)
      .catch((e) => fail(String(e)));
    if (!window.go)
      fail("Open the SmartInnovate desktop app to access local data.");
  }, []);
  const edit: Edit = async (patch) => {
    if (!plan || busy) return false;
    lock(true);
    fail("");
    try {
      const next = { ...plan, ...patch };
      next.Revision = await window.go.application.Workspace.Save(next);
      set(next);
      return true;
    } catch (e) {
      fail(String(e));
      return false;
    } finally {
      lock(false);
    }
  };
  return (
    <div className={light ? "shell light" : "shell"}>
      <aside>
        <h3>
          <RadioTower />
          SmartInnovate
        </h3>
        <p>Network Vision Enterprise</p>
        {pages.map((name, i) => {
          const Icon = icons[i];
          return (
            <button
              key={name}
              disabled={busy}
              className={page === i ? "current" : ""}
              onClick={() => {
                nav(i);
                fail("");
              }}
            >
              <Icon />
              {name}
            </button>
          );
        })}
        <button onClick={() => theme(!light)}>
          <Sun />
          {light ? "Dark" : "Light"} theme
        </button>
      </aside>
      <main>
        <header>
          <h1>{pages[page]}</h1>
          <span>
            {plan?.Site} · {busy ? "Saving…" : "Local workspace"}
          </span>
        </header>
        {error && <strong role="alert">{error}</strong>}
        {plan && (
          <fieldset disabled={busy}>
            {page >= 1 &&
              page <= 5 &&
              plan.Devices.filter((d) => d.LocalAdapter).map((d) => {
                const a = adapters.get(d.LocalAdapter),
                  status = a ? state(a, feed.now) : "Missing";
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
              })}
            {page === 0 ? (
              <Monitor feed={feed} />
            ) : page === 1 ? (
              <Inventory p={plan} edit={edit} adapters={[...adapters.keys()]} />
            ) : page === 2 ? (
              <Drawing p={plan} edit={edit} />
            ) : page === 3 ? (
              <Links p={plan} edit={edit} />
            ) : page === 4 ? (
              <Racks p={plan} />
            ) : page === 5 ? (
              <Suspense fallback="Loading scene…">
                <Twin p={plan} />
              </Suspense>
            ) : page === 6 ? (
              <Study p={plan} />
            ) : (
              <Costs p={plan} />
            )}
          </fieldset>
        )}
      </main>
    </div>
  );
}
function Costs({ p }: { p: Plan }) {
  const rows = [...p.Devices, ...p.Cables];
  return (
    <>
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
function Racks({ p }: { p: Plan }) {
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
                </code>
              );
            })}
          </section>
        ))}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
