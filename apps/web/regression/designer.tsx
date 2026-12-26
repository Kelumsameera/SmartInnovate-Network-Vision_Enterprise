// Test-only page: the real Floor Plan Designer saving through the app's floor save path
// into an in-memory plan. No backend and no database. ?lang=si renders Sinhala.
import "../style.css";
import "../theme.css";
import "../dashboard.css";

const query = new URLSearchParams(location.search);
localStorage.setItem("vision-lang", query.get("lang") === "si" ? "si" : "en");
localStorage.removeItem("vision-palette");

const [{ createRoot }, React, { Drawing }, { useFloor }, { plan: seed }] = await Promise.all([
  import("react-dom/client"),
  import("react"),
  import("../Drawing"),
  import("../Floors"),
  import("./fixture"),
]);
import type { Plan } from "../model";

type Saved = { patch: Partial<Plan>; plan: Plan };
const w = window as unknown as { saves: Saved[]; plan: Plan; ready: boolean; failNext: boolean };
w.saves = [];

function App() {
  const [plan, setPlan] = React.useState<Plan>(() => JSON.parse(JSON.stringify(seed)));
  const latest = React.useRef(plan);
  // Mirrors the server: a patch replaces whole top-level fields and bumps the revision.
  const edit = async (patch: Partial<Plan>) => {
    if (w.failNext) {
      w.failNext = false;
      return false;
    }
    const p = latest.current;
    const next: Plan = { ...p, ...JSON.parse(JSON.stringify(patch)), Revision: p.Revision + 1 };
    latest.current = next;
    setPlan(next);
    w.saves.push({ patch, plan: next });
    w.plan = next;
    return true;
  };
  w.plan = plan;
  const { view, floor, save } = useFloor(plan, edit);
  return (
    <div className={"shell vision" + (query.get("theme") === "dark" ? "" : " light")}>
      <main style={{ padding: 16, gridColumn: "1 / -1" }}>
        <Drawing p={view!} edit={save} all={plan} editAll={edit} floor={floor} live={new Map()} />
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(React.createElement(App));
w.ready = true;
