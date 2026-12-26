// Test-only page: the real Sidebar and Dashboard with the app's CSS and a fixed plan,
// no backend and no readings. ?lang=si renders Sinhala. Served only by regression.test.mts.
import "../style.css";
import "../theme.css";
import "../dashboard.css";

const lang = new URLSearchParams(location.search).get("lang") === "si" ? "si" : "en";
localStorage.setItem("vision-lang", lang);

// The locale module reads the language when it loads, so load the app after setting it.
const [{ createRoot }, { createElement: h }, { Sidebar }, { Dashboard }, { plan }] =
  await Promise.all([
    import("react-dom/client"),
    import("react"),
    import("../Navigation"),
    import("../Dashboard"),
    import("./fixture"),
  ]);
const go = () => {};
const now = Date.UTC(2026, 11, 21, 4, 0);
createRoot(document.getElementById("root")!).render(
  h(
    "div",
    { className: "shell vision light" },
    h(Sidebar, { go, page: 0, filter: "", busy: false }),
    h(
      "main",
      null,
      h(Dashboard, {
        p: plan,
        frames: [],
        now,
        feed: { state: "live", publisher: false },
        go,
        range: 5 * 60_000,
      }),
    ),
  ),
);
(window as unknown as { ready: boolean }).ready = true;
