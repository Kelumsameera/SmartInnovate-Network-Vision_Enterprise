import type { Plan, Adapter } from "./model";
export const desktop = typeof window !== "undefined" && !!window.go;
type Bridge = Window["go"];
class HttpTransport {
  private site = 0;
  private token = "";
  private async call<T>(path: string, body: object = {}): Promise<T> {
    const response = await fetch("/api/" + path, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + this.token,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok)
      throw Error(
        (
          {
            401: "Invalid access token",
            403: "Permission denied",
            409: "Invalid edit, missing site or revision conflict. Reload the site.",
            429: "Server busy",
          } as Record<number, string>
        )[response.status] ?? "Server request failed",
      );
    return response.json();
  }
  subscribe(site: number, onFrame: (a: Adapter[]) => void) {
    let stopped = false,
      ws: WebSocket | undefined,
      retry = 0;
    const connect = () => {
      if (stopped || site !== this.site) return;
      // Plain ws only when the page itself is plain HTTP, which is the localhost dev server.
      ws = new WebSocket(
        (location.protocol === "http:" ? "ws://" : "wss://") +
          location.host +
          "/api/stream",
      );
      ws.onopen = () => {
        if (!stopped && site === this.site)
          ws?.send(JSON.stringify({ Token: this.token, ID: site }));
      };
      ws.onmessage = (e) => {
        if (!stopped && site === this.site) onFrame(JSON.parse(e.data));
      };
      ws.onclose = () => {
        if (!stopped) retry = window.setTimeout(connect, 5000);
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      ws?.close();
    };
  }
  private temporary = false;
  async logout() {
    try {
      if (this.temporary) await this.call("logout");
    } finally {
      this.token = "";
      location.reload();
    }
  }
  async login(token: string, code: string) {
    this.token = token;
    try {
      this.temporary = !!code;
      if (code) this.token = await this.call<string>("session", { Code: code });
      await this.select("load", {});
    } catch (e) {
      this.token = "";
      throw e;
    }
  }
  private async select(path: string, body: object) {
    const p = await this.call<Plan>(path, body);
    this.site = p.SiteID;
    return p;
  }
  private async readings(path: string) {
    const ID = this.site;
    const a = await this.call<Adapter[][] | Adapter[]>(path, { ID });
    return ID === this.site ? a : [];
  }
  readonly bridge: Bridge = {
    application: {
      Workspace: {
        Load: () => this.select("load", { ID: this.site }),
        OpenSite: (ID) => this.select("load", { ID }),
        CreateSite: (Name) => this.select("create", { Name }),
        Sites: () => this.call("sites"),
        Pools: (ID) => this.call("pools", { ID }),
        Patch: (ID, Revision, Patch) =>
          this.call("edit", { ID, Revision, Patch }),
      },
    },
    monitoring: {
      Monitor: {
        Health: async () => ({
          CPU: null,
          RAM: null,
          Storage: null,
          Uptime: null,
        }),
        History: async () => (await this.readings("history")) as Adapter[][],
        Interfaces: async () =>
          this.site ? ((await this.readings("latest")) as Adapter[]) : [],
        Recording: async () => {
          throw Error("Server history is managed by the site agent");
        },
      },
    },
    advisor: {
      Advisor: {
        Review: async () => {
          throw Error("Desktop only");
        },
      },
    },
    discovery: {
      Service: {
        Observe: async () => {
          throw Error("Neighbour cache is available on Windows desktop only");
        },
        Scan: async () => {
          throw Error("Active scans run from the Windows desktop app only");
        },
        Flows: async () => {
          throw Error("Connection insight is available on Windows desktop only");
        },
        Cancel: async () => {},
      },
    },
  };
}
export const http = new HttpTransport();
export const bridge = desktop ? window.go : http.bridge;
