// Shared helpers for browser regression tests: a Vite server for app modules and a
// headless Chrome driven over the DevTools protocol (no extra dependencies).
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { createServer, type ViteDevServer } from "vite";

export const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

export async function startVite(): Promise<ViteDevServer> {
  // No proxy or dev sign-in token: the harnesses need neither a backend nor readings.
  const vite = await createServer({
    root: webRoot,
    configFile: false,
    plugins: [react()],
    logLevel: "silent",
    server: { port: 0, strictPort: false, host: "127.0.0.1", hmr: false },
  });
  await vite.listen();
  return vite;
}
export const viteUrl = (vite: ViteDevServer, path: string) =>
  `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}${path}`;

export function browserPath() {
  return [
    process.env.VISION_CHROME,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find((p) => p && existsSync(p));
}

export class Page {
  private id = 0;
  private ws: WebSocket;
  private waiting = new Map<number, (m: { result?: any; error?: { message: string } }) => void>();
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
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails)
      throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? "evaluate failed");
    return r.result.value as T;
  }
  /** Real mouse input, so pointer capture and click ordering behave as for a user. */
  async mouse(type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number, y: number, modifiers = 0) {
    await this.send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      modifiers,
      button: type === "mouseMoved" ? "none" : "left",
      buttons: type === "mouseReleased" ? 0 : type === "mousePressed" ? 1 : 1,
      clickCount: type === "mouseMoved" ? 0 : 1,
    });
  }
  async click(x: number, y: number, modifiers = 0) {
    await this.mouse("mouseMoved", x, y, modifiers);
    await this.mouse("mousePressed", x, y, modifiers);
    await this.mouse("mouseReleased", x, y, modifiers);
  }
  async drag(from: [number, number], to: [number, number], steps = 8) {
    await this.mouse("mouseMoved", ...from);
    await this.mouse("mousePressed", ...from);
    for (let i = 1; i <= steps; i++)
      await this.mouse("mouseMoved", from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps);
    await this.mouse("mouseReleased", ...to);
  }
  async key(key: string, code: string, modifiers = 0, keyCode = 0) {
    for (const type of ["keyDown", "keyUp"])
      await this.send("Input.dispatchKeyEvent", { type, key, code, modifiers, windowsVirtualKeyCode: keyCode });
  }
  close() {
    this.ws.close();
  }
}

export class Browser {
  private proc: ChildProcess;
  private profile: string;
  private port: number;
  private constructor(proc: ChildProcess, profile: string, port: number) {
    this.proc = proc;
    this.profile = profile;
    this.port = port;
  }
  static async launch(path: string) {
    const profile = mkdtempSync(join(tmpdir(), "vision-regression-"));
    const proc = spawn(path, [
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
    return new Browser(proc, profile, Number(readFileSync(file, "utf8").split("\n")[0]));
  }
  async page(url: string, width: number, height: number) {
    const target = await (await fetch(`http://127.0.0.1:${this.port}/json/new?about:blank`, { method: "PUT" })).json();
    const page = await Page.open(target.webSocketDebuggerUrl);
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await page.send("Page.navigate", { url });
    return page;
  }
  close() {
    this.proc.kill();
    // Chrome may hold the profile briefly after exit.
    setTimeout(() => rmSync(this.profile, { recursive: true, force: true }), 500).unref();
  }
}

/** Waits for a condition in the page, failing with a message after a timeout. */
export const waitFor = (page: Page, condition: string, what: string, ms = 20000) =>
  page.eval(`new Promise((ok, fail) => {
    const end = Date.now() + ${ms};
    (function wait() {
      let v; try { v = (${condition}); } catch {}
      if (v) ok(true);
      else if (Date.now() > end) fail(new Error(${JSON.stringify("timed out waiting for " + what)}));
      else setTimeout(wait, 50);
    })();
  })`);
