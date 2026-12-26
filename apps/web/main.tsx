import "./style.css";
import "./theme.css";
import "./dashboard.css";
import { useLanguage } from "./locale";
import { bridge, desktop } from "./transport";
import { Advisor } from "./Advisor";
import { Login } from "./Login";
import { Neighbours } from "./Neighbours";
import { Coverage, Addresses } from "./Planning";
import { Sites, Ports, Tickets, signals } from "./Operations";
import { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Sidebar, Toolbar, pages, type Go } from "./Navigation";
import { Dashboard } from "./Dashboard";

import { feedState } from "./telemetry";
import { BoundAdapters, Monitor, useTelemetry } from "./Monitor";
import type { Plan, Edit } from "./model";
import { Costs } from "./Costs";
import { Racks } from "./Racks";
import { Study } from "./Study";
import { Inventory, Links } from "./Records";
import { Timeline } from "./Timeline";
import { useFloor, Floors } from "./Floors";
import { Drawing } from "./Drawing";
const Twin = lazy(() => import("./Twin"));
function App() {
  const { t } = useLanguage();
  const [plan, set] = useState<Plan>();
  const feed = useTelemetry(desktop ? 0 : (plan?.SiteID ?? 0));
  const adapters = new Map(
    (feed.frames.at(-1) ?? [])
      .filter((a) => a.MAC)
      .map((a) => [a.Name + " | " + a.MAC, a]),
  );
  const [page, nav] = useState(8),
    [light, theme] = useState(
      () => localStorage.getItem("vision-theme") !== "dark",
    ),
    [range, span] = useState(5 * 60000),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    bridge.application.Workspace.Load()
      .then(set)
      .catch((e) => fail(String(e)));
  }, []);
  const edit: Edit = async (patch) => {
    if (!plan || busy) return false;
    lock(true);
    fail("");
    try {
      const next = { ...plan, ...patch };
      next.Revision = await bridge.application.Workspace.Patch(
        plan.SiteID,
        plan.Revision,
        JSON.stringify(patch),
      );
      set(next);
      return true;
    } catch (e) {
      fail(String(e));
      return false;
    } finally {
      lock(false);
    }
  };
  const { view, floor, save, select } = useFloor(plan, edit);
  const [filter, setFilter] = useState(""),
    [mini, collapse] = useState(false);
  const go: Go = (i, q = "") => {
    if (!busy) {
      nav(i);
      setFilter(q);
      fail("");
      if (matchMedia("(max-width: 780px)").matches) collapse(false);
    }
  };
  const latest = feed.frames.at(-1) ?? [],
    live = signals(latest, feed.now),
    condition = feedState(latest, feed.now, feed.error, desktop);
  async function open(id: number, name?: string) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      const api = bridge.application.Workspace;
      const next = await (id ? api.OpenSite(id) : api.CreateSite(name ?? ""));
      set(next);
      select("");
      nav(8);
      setFilter("");
    } catch (e) {
      fail(String(e));
    } finally {
      lock(false);
    }
  }
  return (
    <div
      className={
        "shell vision " + (light ? "light " : "") + (mini ? "mini" : "")
      }
    >
      <Sidebar go={go} page={page} filter={filter} busy={busy} />
      <main>
        {plan && (
          <Toolbar
            p={plan}
            go={go}
            feed={condition}
            collapse={() => collapse(!mini)}
            open={open}
            busy={busy}
            light={light}
            toggle={() => {
              localStorage.setItem("vision-theme", light ? "dark" : "light");
              theme(!light);
            }}
            range={range}
            span={span}
          />
        )}
        {page !== 8 && (
          <header>
            <h1>{t(pages[page])}</h1>
            <span>{busy ? "Saving..." : plan?.Site}</span>
          </header>
        )}
        {error && <strong role="alert">{error}</strong>}
        {plan && (
          <fieldset key={plan.SiteID} disabled={busy}>
            {page >= 1 && page <= 5 && (
              <BoundAdapters p={plan} adapters={adapters} now={feed.now} />
            )}
            {[2, 5, 14].includes(page) && (
              <Floors p={plan} edit={edit} id={floor} select={select} />
            )}
            {page === 16 && desktop ? (
              <Advisor p={plan} />
            ) : page === 15 ? (
              <Neighbours p={plan} items={latest} edit={edit} />
            ) : page === 13 ? (
              <Addresses p={plan} edit={edit} />
            ) : page === 14 ? (
              <Coverage key={floor} p={view!} edit={save} />
            ) : page === 10 ? (
              <Sites open={open} />
            ) : page === 11 ? (
              <Ports p={plan} live={live} />
            ) : page === 12 ? (
              <Tickets p={plan} edit={edit} live={live} />
            ) : page === 8 ? (
              <Dashboard
                p={plan}
                frames={feed.frames}
                now={feed.now}
                feed={condition}
                go={go}
                range={range}
              />
            ) : page === 9 ? (
              <Timeline
                key={plan.SiteID}
                p={plan}
                frames={feed.frames}
                now={feed.now}
                go={go}
              />
            ) : page === 0 ? (
              <Monitor
                key={filter}
                history={filter === "history"}
                feed={feed}
              />
            ) : page === 1 ? (
              <Inventory
                key={filter}
                initial={filter}
                p={plan}
                edit={edit}
                adapters={[...adapters.keys()]}
              />
            ) : page === 2 ? (
              <Drawing key={floor} live={live} p={view!} edit={save} all={plan} editAll={edit} floor={floor} />
            ) : page === 3 ? (
              <Links p={plan} edit={edit} />
            ) : page === 4 ? (
              <Racks live={live} p={plan} />
            ) : page === 5 ? (
              <Suspense fallback="Loading scene…">
                <Twin key={floor} live={live} p={view!} />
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
createRoot(document.getElementById("root")!).render(
  <Login>
    <App />
  </Login>,
);
