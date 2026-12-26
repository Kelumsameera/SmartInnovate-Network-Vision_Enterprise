// Regression checks for the Floor Plan Designer: palette and icons, placement and
// duplicate prevention, positioning, alignment, copy, delete, cable routing and saving.
// Run from the repository root: node --test apps/web/designer.test.mts
// Browser checks need Chrome or Edge; set VISION_CHROME to choose one. No backend or
// database is used: the browser harness saves into an in-memory plan.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { ViteDevServer } from "vite";
import { Browser, browserPath, Page, startVite, viteUrl, waitFor } from "./regression/support.mts";

let vite: ViteDevServer;
before(async () => {
  vite = await startVite();
});
after(async () => {
  await vite?.close();
});
const load = <T,>(path: string) => vite.ssrLoadModule(path) as Promise<T>;
type D = typeof import("./designer.ts");
const designer = () => load<D>("/designer.ts");
const fixture = async () =>
  (await load<typeof import("./regression/fixture.ts")>("/regression/fixture.ts")).plan;

type Pt = { X: number; Y: number };
const orthogonal = (path: Pt[]) =>
  path.slice(1).every((q, i) => Math.abs(q.X - path[i].X) < 0.01 || Math.abs(q.Y - path[i].Y) < 0.01);

describe("Palette and icons", () => {
  test("offers the 15 requested component types, each with its own icon category", async () => {
    const { palette, categoryOf } = await designer();
    const { categoryIcon } = await load<typeof import("./icons.ts")>("/icons.ts");
    assert.deepEqual(
      palette.map((e) => e.label),
      [
        "Router",
        "Network switch",
        "Server",
        "Desktop computer",
        "Laptop",
        "Firewall",
        "Wireless access point",
        "CCTV camera",
        "Printer",
        "PLC",
        "Industrial gateway",
        "IoT device",
        "Network rack",
        "UPS unit",
        "Generic device",
      ],
    );
    const cats = palette.map(categoryOf);
    assert.equal(new Set(cats).size, 15, `categories collide: ${cats}`);
    for (const c of cats) assert.ok(categoryIcon[c], `no icon for ${c}`);
  });

  test("the Cable Map, Live Topology and Floor Plan share one icon table", async () => {
    const icons = await load<typeof import("./icons.ts")>("/icons.ts");
    const map = await load<typeof import("./NetworkMap.tsx")>("/NetworkMap.tsx");
    assert.equal(map.categoryIcon, icons.categoryIcon);
  });

  test("existing kinds keep their category; new kinds get specific ones", async () => {
    const { classify } = await load<typeof import("./status.ts")>("/status.ts");
    const cases: [string, string][] = [
      ["Router", "router"],
      ["Core switch", "core"],
      ["Switch", "switch"],
      ["Server", "server"],
      ["Rack server", "server"],
      ["IoT gateway", "gateway"],
      ["HMI", "gateway"],
      ["PLC", "plc"],
      ["Temperature sensor", "iot"],
      ["Laptop", "laptop"],
      ["Workstation", "desktop"],
      ["Network printer", "printer"],
      ["UPS", "ups"],
      ["42U cabinet", "rack"],
      ["Thing", "device"],
    ];
    for (const [kind, want] of cases) assert.equal(classify(kind), want, kind);
  });

  test("search matches English and translated labels", async () => {
    const { searchPalette } = await designer();
    assert.deepEqual(searchPalette("ups").map((e) => e.id), ["ups"]);
    assert.deepEqual(searchPalette("CAMERA").map((e) => e.id), ["camera"]);
    const si = (s: string) => (s === "Router" ? "රවුටරය" : s);
    assert.deepEqual(searchPalette("රවුටර", si).map((e) => e.id), ["router"]);
    assert.equal(searchPalette("").length, 15);
  });
});

describe("Placement and duplicates", () => {
  test("a planning-only component is Proposed with no identity or monitoring", async () => {
    const { createComponent, palette } = await designer();
    const plan = await fixture();
    const d = createComponent(palette[0], { X: 1200, Y: -5 }, "", plan.Devices, { mode: "planned" });
    assert.equal(d.Status, "Proposed");
    assert.equal(d.IP + d.MAC + d.LocalAdapter + d.Serial, "");
    assert.deepEqual([d.X, d.Y], [1000, 0], "clamped into the plan");
    assert.equal(d.Name, "Router", "no existing device is called Router");
    const again = createComponent(palette[0], { X: 1, Y: 1 }, "", [...plan.Devices, d], { mode: "planned" });
    assert.equal(again.Name, "Router 2");
  });

  test("duplicates are found by IP, MAC (any format) and name", async () => {
    const { findDuplicate } = await designer();
    const plan = await fixture();
    const devices = plan.Devices.map((d, i) => ({ ...d, MAC: i === 2 ? "AA-BB-CC-00-11-22" : "" }));
    assert.equal(findDuplicate(devices, { Name: "x", IP: "192.168.1.5", MAC: "" })?.device.ID, "srv");
    assert.equal(findDuplicate(devices, { Name: "x", IP: "", MAC: "aa:bb:cc:00:11:22" })?.field, "MAC");
    assert.equal(findDuplicate(devices, { Name: "  DIALOG ", IP: "", MAC: "" })?.device.ID, "gw");
    assert.equal(findDuplicate(devices, { Name: "new", IP: "10.0.0.9", MAC: "" }), undefined);
  });

  test("linking moves an existing record without creating one", async () => {
    const { linkDevice } = await designer();
    const plan = await fixture();
    const next = linkDevice(plan.Devices, "srv", { X: 300, Y: 200 }, "f2");
    assert.equal(next.length, plan.Devices.length);
    const srv = next.find((d) => d.ID === "srv")!;
    assert.deepEqual([srv.X, srv.Y, srv.FloorID, srv.IP], [300, 200, "f2", "192.168.1.5"]);
  });

  test("copies are planned and carry no IP, MAC, serial, rack slot or adapter", async () => {
    const { duplicate } = await designer();
    const plan = await fixture();
    const src = { ...plan.Devices[2], MAC: "aa", Serial: "S1", LocalAdapter: "eth0 | aa", Rack: "R1", U: 3, Locked: true };
    const { devices, added } = duplicate(plan.Devices, [src], 20, "");
    assert.equal(devices.length, plan.Devices.length + 1);
    const c = added[0];
    assert.notEqual(c.ID, src.ID);
    assert.deepEqual(
      [c.Status, c.IP, c.MAC, c.Serial, c.LocalAdapter, c.Rack, c.Locked, c.X, c.Y],
      ["Proposed", "", "", "", "", "", false, src.X + 20, src.Y + 20],
    );
    assert.equal(c.Name, "DESKTOP-0AUF 2");
  });
});

describe("Positioning", () => {
  test("moves snap to the grid, stay inside the plan and skip locked devices", async () => {
    const { moveDevices } = await designer();
    const plan = await fixture();
    const devices = plan.Devices.map((d) => (d.ID === "r2" ? { ...d, Locked: true } : d));
    const next = moveDevices(devices, new Set(["gw", "r2", "lap"]), 13, 2000, 10);
    const by = new Map(next.map((d) => [d.ID, d]));
    assert.deepEqual([by.get("gw")!.X, by.get("gw")!.Y], [210, 650]);
    assert.deepEqual([by.get("r2")!.X, by.get("r2")!.Y], [500, 100], "locked device stays");
    assert.equal(by.get("srv")!.X, 200, "unselected device stays");
  });

  test("alignment and distribution use device footprints", async () => {
    const { align } = await designer();
    const base = (await fixture()).Devices.map((d, i) => ({ ...d, X: [100, 400, 220, 300][i], Y: [50, 90, 70, 200][i] }));
    const ids = new Set(["gw", "r2", "srv"]);
    const left = align(base, ids, "left").filter((d) => ids.has(d.ID));
    assert.ok(left.every((d) => d.X === 100));
    const sized = base.map((d) => (d.ID === "srv" ? { ...d, Size: 2 } : d));
    const top = new Map(align(sized, ids, "top").map((d) => [d.ID, d]));
    assert.equal(top.get("gw")!.Y - 16, top.get("srv")!.Y - 32, "top edges line up");
    const spread = new Map(align(base, ids, "distribute-x").map((d) => [d.ID, d.X]));
    assert.deepEqual([spread.get("gw"), spread.get("srv"), spread.get("r2")], [100, 250, 400]);
    assert.equal(spread.get("lap"), 300, "unselected device untouched");
  });

  test("deleting a device removes its cables and never a locked device", async () => {
    const { removeDevices, connect } = await designer();
    const plan = await fixture();
    const cables = [connect([], "gw", "srv", "Ethernet", "")!, connect([], "r2", "lap", "Fiber", "")!];
    const locked = plan.Devices.map((d) => (d.ID === "lap" ? { ...d, Locked: true } : d));
    const r = removeDevices(locked, cables, new Set(["srv", "lap"]));
    assert.deepEqual(r.devices.map((d) => d.ID), ["gw", "r2", "lap"]);
    assert.deepEqual(r.cables.map((c) => c.From), ["r2"]);
  });
});

describe("Cable routing", () => {
  test("cable styles follow the medium", async () => {
    const { cableStyle, connect } = await designer();
    assert.equal(cableStyle("Fiber"), "fiber");
    assert.equal(cableStyle("OM4 fibre"), "fiber");
    assert.equal(cableStyle("Wireless"), "wireless");
    assert.equal(cableStyle("Wi-Fi bridge"), "wireless");
    assert.equal(cableStyle("Cat6"), "ethernet");
    assert.equal(connect([], "a", "a", "Ethernet", ""), undefined, "no self connection");
    assert.equal(connect([], "a", "b", "Ethernet", "x".repeat(80))!.Label!.length, 60);
  });

  test("automatic routes are orthogonal and keep clear of other devices", async () => {
    const { autoRoute, boxOf, CLEARANCE } = await designer();
    const plan = await fixture();
    // A device sits right between the two ends.
    const block = { ...plan.Devices[2], X: 300, Y: 300 };
    const path = autoRoute({ X: 300, Y: 100 }, { X: 300, Y: 500 }, [boxOf(block)]);
    assert.ok(orthogonal(path), JSON.stringify(path));
    const b = boxOf(block);
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1],
        q = path[i];
      const gapX = Math.max(b.x - Math.max(p.X, q.X), Math.min(p.X, q.X) - (b.x + b.w), 0),
        gapY = Math.max(b.y - Math.max(p.Y, q.Y), Math.min(p.Y, q.Y) - (b.y + b.h), 0);
      assert.ok(Math.hypot(gapX, gapY) >= CLEARANCE, `segment ${i} is ${Math.hypot(gapX, gapY)} from the device`);
    }
  });

  test("routes update when a device moves; manual bends are kept", async () => {
    const { cablePath, connect } = await designer();
    const plan = await fixture();
    const c = connect([], "gw", "lap", "Ethernet", "")!;
    const at = (x: number) =>
      new Map(plan.Devices.map((d) => [d.ID, d.ID === "lap" ? { ...d, X: x, Y: 300 } : { ...d, X: d.X * 10, Y: d.Y * 5 }]));
    const a = cablePath(c, at(600)),
      b = cablePath(c, at(800));
    assert.equal(a.at(-1)!.X, 600);
    assert.equal(b.at(-1)!.X, 800);
    assert.ok(orthogonal(a) && orthogonal(b));
    const manual = { ...c, Route: [{ X: 50, Y: 60 }] };
    assert.deepEqual(cablePath(manual, at(600))[1], { X: 50, Y: 60 });
  });
});

describe("Monitoring status", () => {
  test("only a bound adapter reading counts; nothing is inferred", async () => {
    const { watch } = await designer();
    const plan = await fixture();
    const d = plan.Devices[2];
    const reading = (o: object) => new Map([["eth0 | aa", { Name: "eth0", MAC: "aa", Up: true, Measured: true, Rx: 5, Tx: 0, At: 1, Addresses: [], ...o }]]);
    assert.equal(watch({ ...d, Status: "Proposed", LocalAdapter: "eth0 | aa" }, reading({})).kind, "planned");
    assert.equal(watch(d, reading({})).kind, "unmonitored");
    const bound = { ...d, LocalAdapter: "eth0 | aa" };
    assert.equal(watch(bound, new Map()).kind, "waiting");
    assert.equal(watch(bound, reading({ Up: false })).kind, "down");
    assert.equal(watch(bound, reading({ Measured: false })).kind, "unmeasured");
    assert.equal(watch(bound, reading({ Rx: 0 })).kind, "idle");
    assert.equal(watch(bound, reading({})).kind, "active");
  });
});

// ---------- Browser: the real editor, saving through the floor save path ----------
const chrome = browserPath();
describe("Floor Plan Designer in the browser", { skip: !chrome && "no Chrome or Edge found" }, () => {
  let browser: Browser, page: Page;
  before(async () => {
    browser = await Browser.launch(chrome!);
  });
  after(() => {
    page?.close();
    browser?.close();
  });
  /** Screen position of a plan point. */
  const screen = (x: number, y: number) =>
    page.eval<[number, number]>(`(() => {
      const svg = document.querySelector("svg.drawing");
      let p = new DOMPoint(${x}, ${y}).matrixTransform(svg.getScreenCTM());
      // Real input only reaches what is on screen: scroll the point into view first.
      if (p.y < 40 || p.y > innerHeight - 40) {
        scrollBy(0, p.y - innerHeight / 2);
        p = new DOMPoint(${x}, ${y}).matrixTransform(svg.getScreenCTM());
      }
      return [p.x, p.y];
    })()`);
  const plan = () => page.eval<any>("window.plan");
  const saves = () => page.eval<number>("window.saves.length");
  const device = async (id: string) => (await plan()).Devices.find((d: any) => d.ID === id);
  const dropComponent = (id: string, x: number, y: number) =>
    page.eval(`(() => {
      const svg = document.querySelector("svg.drawing");
      const p = new DOMPoint(${x}, ${y}).matrixTransform(svg.getScreenCTM());
      const dt = new DataTransfer();
      document.querySelector('[data-component="${id}"]').dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
      for (const type of ["dragover", "drop"])
        svg.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: p.x, clientY: p.y }));
      return dt.types.includes("application/x-vision-component");
    })()`);

  test("en: palette, drag-and-drop, move, lock, connect, undo and save", async () => {
    page = await browser.page(viteUrl(vite, "/regression/designer.html"), 1366, 900);
    await waitFor(page, `window.ready && document.querySelector("svg.drawing .planDevice")`, "designer");
    // The fixture's devices sit at small coordinates; spread them out first via the inspector-free path.
    const palette = await page.eval<{ items: number; icons: number; labels: string[] }>(`(() => {
      const items = [...document.querySelectorAll(".paletteItem")];
      return { items: items.length, icons: items.filter(i => i.querySelector("svg")).length, labels: items.map(i => i.innerText.trim()) };
    })()`);
    assert.equal(palette.items, 15);
    assert.equal(palette.icons, 15);
    assert.ok(palette.labels.includes("Wireless access point"));
    const glyphs = await page.eval<string[]>(
      `[...document.querySelectorAll(".planDevice")].map(g => g.getAttribute("class"))`,
    );
    assert.ok(glyphs.some((c) => c.includes("cat-router")) && glyphs.some((c) => c.includes("cat-laptop")), glyphs.join());

    // Drop a server: the dialog defaults to a planning-only component.
    assert.ok(await dropComponent("server", 500, 300), "drag data set");
    await waitFor(page, `document.querySelector(".placeDialog")`, "placement dialog");
    const before = await saves();
    await page.eval(`document.querySelector(".placeDialog button.primary").click()`);
    await waitFor(page, `window.saves.length > ${before}`, "save after placement");
    let p = await plan();
    const added = p.Devices.find((d: any) => d.Kind === "Server" && d.Status === "Proposed");
    assert.ok(added, "planned server saved");
    // Screen pixels map to plan units with at most one unit of rounding.
    assert.ok(Math.abs(added.X - 500) <= 1 && Math.abs(added.Y - 300) <= 1, `dropped at ${added.X},${added.Y}`);
    assert.deepEqual([added.FloorID, added.IP], ["", ""]);
    assert.equal(p.Devices.length, 5);

    // Creating a device that matches an existing one is blocked.
    await dropComponent("router", 700, 300);
    await waitFor(page, `document.querySelector(".placeDialog")`, "dialog");
    await page.eval(`document.querySelectorAll(".placeDialog input[type=radio]")[2].click()`);
    await waitFor(page, `document.querySelector(".placeDialog input[maxlength='120']")`, "create fields");
    await page.send("Runtime.evaluate", {
      expression: `(() => { const i = document.querySelector(".placeDialog input[maxlength='120']"); i.focus(); })()`,
    });
    await page.send("Input.insertText", { text: "dialog" });
    await waitFor(page, `document.querySelector(".placeDialog .warn")`, "duplicate warning");
    assert.equal(await page.eval(`document.querySelector(".placeDialog button.primary").disabled`), true);
    await page.eval(`[...document.querySelectorAll(".placeDialog button")].find(b => b.textContent === "Cancel").click()`);
    assert.equal((await plan()).Devices.length, 5, "nothing saved on cancel");

    // Drag the new server 100 units right with real mouse input.
    const from = await screen(added.X, added.Y),
      to = await screen(added.X + 100, added.Y);
    const n = await saves();
    await page.drag(from, to);
    await waitFor(page, `window.saves.length > ${n}`, "save after drag");
    const moved = await device(added.ID);
    assert.ok(Math.abs(moved.X - added.X - 100) <= 1 && Math.abs(moved.Y - added.Y) <= 1, `moved to ${moved.X},${moved.Y}`);
    assert.ok(await page.eval(`!!document.querySelector(".handles [data-handle=rotate]")`), "rotate handle shown");

    // Lock it, then a drag does not move it.
    await page.eval(`[...document.querySelectorAll(".inspector button")].find(b => b.textContent.includes("Lock position")).click()`);
    await waitFor(page, `window.plan.Devices.find(d => d.ID === ${JSON.stringify(added.ID)}).Locked`, "lock saved");
    await page.drag(await screen(moved.X, moved.Y), await screen(moved.X + 50, moved.Y + 50));
    const still = await device(added.ID);
    assert.deepEqual([still.X, still.Y], [moved.X, moved.Y], "locked device did not move");

    // Connect the server to the gateway with a fiber link.
    await page.eval(`[...document.querySelectorAll(".planbar button")].find(b => b.textContent === "Connect").click()`);
    await page.eval(`(() => { const s = [...document.querySelectorAll(".planoptions select")][0]; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(s, "Fiber"); s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    const gw = await device("gw");
    const c0 = await saves();
    await page.click(...(await screen(moved.X, moved.Y)));
    await page.click(...(await screen(gw.X, gw.Y)));
    await waitFor(page, `window.saves.length > ${c0}`, "cable saved");
    p = await plan();
    assert.equal(p.Cables.length, 1);
    assert.deepEqual([p.Cables[0].From, p.Cables[0].To, p.Cables[0].Medium], [added.ID, "gw", "Fiber"]);
    const line = await page.eval<{ cls: string; points: number[][] }>(`(() => {
      const g = document.querySelector(".planCable");
      return { cls: g.getAttribute("class"), points: g.querySelector("polyline.line").getAttribute("points").split(" ").map(s => s.split(",").map(Number)) };
    })()`);
    assert.ok(line.cls.includes("fiber"), line.cls);
    assert.ok(orthogonal(line.points.map(([X, Y]) => ({ X, Y }))), JSON.stringify(line.points));

    // Undo removes the cable; redo brings it back.
    await page.key("z", "KeyZ", 2, 90);
    await waitFor(page, `window.plan.Cables.length === 0`, "undo");
    await page.key("y", "KeyY", 2, 89);
    await waitFor(page, `window.plan.Cables.length === 1`, "redo");

    // Every saved plan stays within the server's rules for the new fields.
    p = await plan();
    for (const d of p.Devices) {
      assert.ok((d.Angle ?? 0) >= 0 && (d.Angle ?? 0) <= 359);
      assert.ok(!d.Size || (d.Size >= 0.5 && d.Size <= 4));
      assert.ok(d.X >= 0 && d.X <= 1000 && d.Y >= 0 && d.Y <= 650);
    }
    const errors = await page.eval<string[]>(`[...document.querySelectorAll("[role=alert]")].map(e => e.innerText)`);
    assert.deepEqual(errors, []);
    page.close();
  });

  test("si: palette and inspector are translated", async () => {
    page = await browser.page(viteUrl(vite, "/regression/designer.html?lang=si"), 1150, 800);
    await waitFor(page, `window.ready && document.querySelector(".paletteItem")`, "designer");
    const text = await page.eval<string>(`document.querySelector(".designer").innerText`);
    for (const s of ["සංරචක", "රවුටරය", "රැහැන් රහිත ප්‍රවේශ ලක්ෂ්‍යය", "ගුණාංග", "සම්බන්ධ කරන්න"])
      assert.ok(text.includes(s), `missing ${s}`);
    // Nothing in the designer is wider than the window at 1150px.
    const overflow = await page.eval<number>(`document.documentElement.scrollWidth - innerWidth`);
    assert.ok(overflow <= 0, `page overflows by ${overflow}px`);
  });
});
