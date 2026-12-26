// Regression checks for the Overview Bandwidth empty state, its English and Sinhala text,
// the Cable Map note at a 1150px window, and Cable Map wire routing.
// Run from the repository root: node --test apps/web/regression.test.mts
// Browser checks need Chrome or Edge; set VISION_CHROME to a browser path to choose one.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, test } from "node:test";
import react from "@vitejs/plugin-react";
import { createServer, type ViteDevServer } from "vite";

const root = dirname(fileURLToPath(import.meta.url));
let vite: ViteDevServer;
before(async () => {
  vite = await createServer({
    root,
    // No proxy or dev sign-in token: the harness needs neither a backend nor readings.
    configFile: false,
    plugins: [react()],
    logLevel: "silent",
    // Port 0 keeps clear of a running dev server on 5173.
    server: { port: 0, strictPort: false, host: "127.0.0.1", hmr: false },
  });
  await vite.listen();
});
after(async () => {
  await vite?.close();
});
const load = <T,>(path: string) => vite.ssrLoadModule(path) as Promise<T>;

// ---------- Routing: pure geometry from the real layout code ----------
type XY = { x: number; y: number };
type Box = XY & { w: number; h: number };
type Scene = { boxes: Map<string, Box>; wires: Map<string, { points: XY[] }> };
type Link = { from: string; to: string; port?: string; protocol: string };

async function discoveredScene() {
  const { buildScene, planGraph } = await load<typeof import("./scene.ts")>(
    "/scene.ts",
  );
  const { subnetPeers } = await load<typeof import("./peers.ts")>("/peers.ts");
  const { plan } = await load<typeof import("./regression/fixture.ts")>(
    "/regression/fixture.ts",
  );
  const graph = planGraph(plan);
  const peers: Link[] = subnetPeers(plan);
  // Same merge as NetworkMap: discovered links are laid out and routed like cables.
  const links = peers.map((p, i) => ({
    id: "inferred:" + i,
    from: p.from,
    to: p.to,
    portA: "",
    portB: "",
    medium: p.protocol,
  }));
  const scene = buildScene(
    { nodes: graph.nodes, links: [...graph.links, ...links] },
    "Tiers",
  ) as Scene;
  return { scene, links, peers };
}
const segments = (points: XY[]) =>
  points.slice(1).map((q, i) => [points[i], q] as const);
const near = (a: number, b: number) => Math.abs(a - b) < 0.5;
/** Shortest gap between an axis-aligned segment and a box edge; 0 when they touch. */
function gap([p, q]: readonly [XY, XY], r: Box) {
  const dx = Math.max(r.x - r.w / 2 - Math.max(p.x, q.x), Math.min(p.x, q.x) - (r.x + r.w / 2), 0),
    dy = Math.max(r.y - r.h / 2 - Math.max(p.y, q.y), Math.min(p.y, q.y) - (r.y + r.h / 2), 0);
  return Math.hypot(dx, dy);
}
const CLEARANCE = 12,
  SPACING = 4;

describe("Cable Map routing", () => {
  test("every discovered device links to the .1 gateway on its subnet", async () => {
    const { peers } = await discoveredScene();
    assert.deepEqual(
      peers.map((p) => [p.from, p.to]).sort(),
      [
        ["lap", "gw"],
        ["r2", "gw"],
        ["srv", "gw"],
      ],
    );
  });

  test("wires are orthogonal: every segment is horizontal or vertical", async () => {
    const { scene, links } = await discoveredScene();
    for (const l of links) {
      const wire = scene.wires.get(l.id);
      assert.ok(wire, `${l.id} has a route`);
      for (const [p, q] of segments(wire.points))
        assert.ok(
          near(p.x, q.x) || near(p.y, q.y),
          `${l.from}→${l.to} has a slanted segment (${p.x},${p.y})→(${q.x},${q.y})`,
        );
    }
  });

  test(`wires keep ${CLEARANCE}px clear of devices they do not connect`, async () => {
    const { scene, links } = await discoveredScene();
    for (const l of links)
      for (const s of segments(scene.wires.get(l.id)!.points))
        for (const [id, box] of scene.boxes) {
          if (id === l.from || id === l.to) continue;
          assert.ok(
            gap(s, box) >= CLEARANCE,
            `${l.from}→${l.to} passes ${gap(s, box).toFixed(1)}px from ${id}`,
          );
        }
  });

  test(`parallel runs of different wires stay ${SPACING}px apart`, async () => {
    const { scene, links } = await discoveredScene();
    const runs = links.flatMap((l) =>
      segments(scene.wires.get(l.id)!.points).map((s) => ({ l, s })),
    );
    for (const [i, a] of runs.entries())
      for (const b of runs.slice(i + 1)) {
        if (a.l === b.l) continue;
        const [p, q] = a.s,
          [r, t] = b.s;
        const vertical = near(p.x, q.x) && near(r.x, t.x) && !near(p.y, q.y) && !near(r.y, t.y),
          horizontal = near(p.y, q.y) && near(r.y, t.y) && !near(p.x, q.x) && !near(r.x, t.x);
        if (!vertical && !horizontal) continue;
        // Overlap along the run, excluding a shared end point at a common device.
        const [lo1, hi1] = vertical ? [Math.min(p.y, q.y), Math.max(p.y, q.y)] : [Math.min(p.x, q.x), Math.max(p.x, q.x)],
          [lo2, hi2] = vertical ? [Math.min(r.y, t.y), Math.max(r.y, t.y)] : [Math.min(r.x, t.x), Math.max(r.x, t.x)];
        if (Math.min(hi1, hi2) - Math.max(lo1, lo2) <= 1) continue;
        const apart = vertical ? Math.abs(p.x - r.x) : Math.abs(p.y - r.y);
        assert.ok(
          apart >= SPACING,
          `${a.l.from}→${a.l.to} and ${b.l.from}→${b.l.to} run ${apart.toFixed(1)}px apart`,
        );
      }
  });
});

// ---------- Browser: real components and CSS in headless Chrome ----------
function browserPath() {
  return [
    process.env.VISION_CHROME,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find((p) => p && existsSync(p));
}
class Page {
  private id = 0;
  private waiting = new Map<number, (m: { result?: unknown; error?: { message: string } }) => void>();
  private ws: WebSocket;
  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data));
      this.waiting.get(m.id)?.(m);
      this.waiting.delete(m.id);
    };
  }
  static async open(url: string) {
    const ws = new WebSocket(url);
    await new Promise((ok, fail) => {
      ws.onopen = ok;
      ws.onerror = fail;
    });
    return new Page(ws);
  }
  send(method: string, params: object = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise<any>((ok, fail) =>
      this.waiting.set(id, (m) => (m.error ? fail(Error(m.error.message)) : ok(m.result))),
    );
  }
  async eval<T>(expression: string): Promise<T> {
    const r = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? "evaluate failed");
    return r.result.value as T;
  }
  close() {
    this.ws.close();
  }
}

const chrome = browserPath();
describe("Overview in a 1150px window", { skip: !chrome && "no Chrome or Edge found" }, () => {
  let proc: ChildProcess, profile: string, port: number;
  before(async () => {
    profile = mkdtempSync(join(tmpdir(), "vision-regression-"));
    proc = spawn(chrome!, [
      "--headless=new",
      "--remote-debugging-port=0",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      `--user-data-dir=${profile}`,
      "about:blank",
    ]);
    const file = join(profile, "DevToolsActivePort");
    for (let i = 0; i < 100 && !existsSync(file); i++) await new Promise((r) => setTimeout(r, 100));
    port = Number(readFileSync(file, "utf8").split("\n")[0]);
  });
  after(() => {
    proc?.kill();
    // Chrome may hold the profile briefly after exit.
    setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500).unref();
  });

  async function render(lang: "en" | "si") {
    const target = await (
      await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })
    ).json();
    const page = await Page.open(target.webSocketDebuggerUrl);
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: 1150,
      height: 760,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const address = vite.httpServer!.address() as { port: number };
    await page.send("Page.navigate", {
      url: `http://127.0.0.1:${address.port}/regression/harness.html?lang=${lang}`,
    });
    await page.eval(`new Promise((ok, fail) => {
      const end = Date.now() + 20000;
      (function wait() {
        if (window.ready && document.querySelector(".bandwidth") && document.querySelector(".maplegend")) ok(true);
        else if (Date.now() > end) fail(new Error("harness did not render"));
        else setTimeout(wait, 50);
      })();
    })`);
    // Let fonts and layout settle before measuring.
    await page.eval("document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => r(true))))");
    return page;
  }

  const expected = {
    en: {
      title: "Bandwidth",
      empty: "No interface is being monitored",
      guidance: "Open Interfaces to check monitoring",
      legend: "Dashed line: discovered connection",
    },
    si: {
      title: "කලාප පළල",
      empty: "කිසිදු අතුරුමුහුණතක් නිරීක්ෂණය නොවේ",
      guidance: "අතුරුමුහුණත් විවෘත කරන්න",
      legend: "කඩ ඉර: සොයාගත් සම්බන්ධතාවය",
    },
  } as const;

  for (const lang of ["en", "si"] as const)
    test(`${lang}: Bandwidth empty state and Cable Map note`, async () => {
      const page = await render(lang);
      try {
        const r = await page.eval<{
          width: number;
          title: string;
          status: string;
          selects: number;
          charts: number;
          titleBackground: string;
          legend: string;
          legendBox: number[];
          cardBox: number[];
          legendScroll: number[];
          wires: number;
        }>(`(() => {
          const bw = document.querySelector(".bandwidth");
          const note = document.querySelector(".maplegend");
          const card = note.closest(".card");
          const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; };
          return {
            width: innerWidth,
            title: bw.querySelector("h3").innerText,
            status: bw.querySelector('[role="status"]')?.innerText ?? "",
            selects: bw.querySelectorAll("select").length,
            charts: bw.querySelectorAll("svg").length,
            titleBackground: getComputedStyle(bw.querySelector(".empty .title")).backgroundColor,
            legend: note.innerText,
            legendBox: box(note),
            cardBox: box(card),
            legendScroll: [note.scrollWidth, note.clientWidth],
            wires: document.querySelectorAll(".topology path.inferred").length,
          };
        })()`);
        const want = expected[lang];
        assert.equal(r.width, 1150);
        // Bandwidth: guidance instead of a blank selector over an empty chart.
        assert.equal(r.title.trim(), want.title);
        assert.equal(r.selects, 0, "no interface selector without interfaces");
        assert.equal(r.charts, 0, "no empty chart without interfaces");
        assert.ok(r.status.includes(want.empty), `status: ${r.status}`);
        assert.ok(r.status.includes(want.guidance), `guidance: ${r.status}`);
        assert.ok(!/\d+(\.\d+)?\s*[kMG]?bps/.test(r.status), "no invented readings");
        assert.equal(r.titleBackground, "rgba(0, 0, 0, 0)", "plain heading, not an error banner");
        // Cable Map note: translated, wraps inside its card, nothing clipped.
        assert.ok(r.legend.startsWith(want.legend), `legend: ${r.legend}`);
        const [left, right] = r.legendBox,
          [cardLeft, cardRight] = r.cardBox;
        assert.ok(left >= cardLeft && right <= cardRight, `note ${left}-${right} inside card ${cardLeft}-${cardRight}`);
        assert.ok(r.legendScroll[0] <= r.legendScroll[1], `note overflows: ${r.legendScroll}`);
        assert.equal(r.wires, 3, "three discovered links drawn");
      } finally {
        page.close();
      }
    });
});
