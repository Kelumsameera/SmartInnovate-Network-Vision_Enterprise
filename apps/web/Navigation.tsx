import { useLanguage } from "./locale";
import { bridge, desktop, http } from "./transport";
import { useEffect, useRef, useState } from "react";
import {
  House,
  ScanSearch,
  Network,
  Building2,
  Box,
  Monitor,
  Server,
  Router,
  Shield,
  EthernetPort,
  Cctv,
  Wifi,
  Factory,
  Cable,
  Layers,
  GitBranch,
  ClipboardList,
  Sun,
  Moon,
  Search,
  Maximize,
  Bell,
  HelpCircle,
  UserRound,
  Activity,
  Gauge,
  PanelLeft,
} from "lucide-react";
import type { Plan, Site } from "./model";
import { age, feedGuidance, feedLabel, type Feed } from "./telemetry";
export const pages = [
  "Interfaces",
  "Inventory",
  "Floor Plans",
  "Cable Management",
  "Racks",
  "3D Digital Twin",
  "Simulation",
  "Cost Report",
  "Overview",
  "Live Topology",
  "Sites",
  "Port Map",
  "Incidents & Maintenance",
  "IP Address Management",
  "Coverage Planning",
  "Network Discovery",
  "Local AI Review",
];
export type Go = (i: number, q?: string) => void;
const entries: [string, typeof House, number, string?][] = [
  ["Overview", House, 8],
  ["Interfaces", Gauge, 0],
  ["Network Discovery", ScanSearch, 15],
  ["Live Topology", Network, 9],
  ["Floor Plans", Building2, 2],
  ["3D Digital Twin", Box, 5],
  ["Devices", Monitor, 1],
  ["Servers", Server, 1, "server"],
  ["Routers", Router, 1, "router"],
  ["Firewalls", Shield, 1, "firewall"],
  ["Switches", EthernetPort, 1, "switch"],
  ["CCTV", Cctv, 1, "camera"],
  ["Wireless", Wifi, 1, "access point"],
  ["Industrial", Factory, 1, "PLC"],
  ["Cable Management", Cable, 3],
  ["Racks", Layers, 4],
  ["Port Map", Network, 11],
  ["Sites", Building2, 10],
  ["IPAM", Network, 13],
  ["Coverage", Wifi, 14],
  ["Incidents", Bell, 12],
  ["Traffic History", Activity, 0],
  ["Simulation", GitBranch, 6],
  ["Cost Report", ClipboardList, 7],
  ["Local AI Review", HelpCircle, 16],
];
export function Sidebar({
  go,
  page,
  filter,
  busy,
}: {
  go: Go;
  page: number;
  filter: string;
  busy: boolean;
}) {
  const { t, si, toggleLanguage } = useLanguage();
  return (
    <aside className="rail">
      <div className="brand">
        <img src="/brand/mark.svg" width="46" height="46" alt="" />
        <div>
          SmartInnovate<sup>™</sup>
          <small>Network Vision Enterprise</small>
        </div>
      </div>
      <nav>
        {entries
          .filter((x) => desktop || (x[2] !== 15 && x[2] !== 16))
          .map(([name, Icon, i, q]) => (
            <button
              key={name}
              title={name}
              disabled={busy}
              className={
                page === i &&
                (filter === (q ?? "") ||
                  (i === 1 && !q && !entries.some((x) => x[3] === filter))) &&
                name !== "Traffic History"
                  ? "current"
                  : ""
              }
              onClick={() => go(i, name === "Traffic History" ? "history" : q)}
            >
              <Icon />
              <span>{t(name)}</span>
            </button>
          ))}
        <button onClick={toggleLanguage}>
          {si ? "English" : "\u0dc3\u0dd2\u0d82\u0dc4\u0dbd"}
        </button>
      </nav>
      <div className="identity">
        <UserRound />
        <div>
          {desktop ? (
            <>
              Sameera Kelum<small>{t("Local workspace")}</small>
            </>
          ) : (
            <button onClick={() => void http.logout()}>{t("Sign out")}</button>
          )}
        </div>
      </div>
    </aside>
  );
}
export function Toolbar({
  p,
  go,
  feed,
  collapse,
  open,
  busy,
  light,
  toggle,
  range,
  span,
}: {
  p: Plan;
  go: Go;
  feed: Feed;
  collapse: () => void;
  open: (id: number) => void;
  busy: boolean;
  light: boolean;
  toggle: () => void;
  range: number;
  span: (ms: number) => void;
}) {
  const { t, f } = useLanguage();
  const live = feed.state === "live";
  const [sites, list] = useState<Site[]>([]);
  useEffect(() => {
    let alive = true;
    bridge.application.Workspace.Sites()
      .then((s) => alive && list(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [p.SiteID]);
  const input = useRef<HTMLInputElement>(null),
    [query, set] = useState(""),
    [panel, show] = useState("");
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "Escape") {
        show("");
        set("");
      }
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const results = p.Devices.filter((d) =>
    [d.Name, d.Kind, d.IP, d.Serial, d.MAC]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  ).slice(0, 6);
  return (
    <div className="toolbar">
      <button aria-label="Toggle navigation" onClick={collapse}>
        <PanelLeft />
      </button>
      <div className="lookup">
        <Search />
        <input
          ref={input}
          placeholder="Search devices, IP, serial, MAC…"
          value={query}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && query.trim()) {
              go(1, query.trim());
              set("");
            }
          }}
        />
        <kbd>Ctrl + K</kbd>
        {query && (
          <div className="popover">
            {results.map((d) => (
              <button
                key={d.ID}
                onClick={() => {
                  go(1, d.IP || d.Name);
                  set("");
                }}
              >
                {d.Name} {d.IP}
              </button>
            ))}
            {!results.length && "No matching devices"}
          </div>
        )}
      </div>
      <button
        aria-label="Monitoring status"
        onClick={() => show(panel === "status" ? "" : "status")}
      >
        <Bell />
      </button>
      <button
        aria-label="Help"
        onClick={() => show(panel === "help" ? "" : "help")}
      >
        <HelpCircle />
      </button>
      <button
        aria-label="Fullscreen"
        onClick={() => {
          if (document.fullscreenElement) document.exitFullscreen();
          else
            document.documentElement
              .requestFullscreen()
              .catch(() => show("fullscreen"));
        }}
      >
        <Maximize />
      </button>
      <button
        aria-label={t(light ? "Dark theme" : "Light theme")}
        title={t(light ? "Dark theme" : "Light theme")}
        onClick={toggle}
      >
        {light ? <Moon /> : <Sun />}
      </button>
      <select
        className="range"
        aria-label="Time range"
        value={range}
        onChange={(e) => span(Number(e.target.value))}
      >
        {[1, 5, 10].map((m) => (
          <option key={m} value={m * 60000}>
            Last {m} min
          </option>
        ))}
      </select>
      <select
        className="site"
        aria-label="Site"
        value={p.SiteID}
        disabled={busy}
        onChange={(e) => open(Number(e.target.value))}
      >
        {(sites.some((s) => s.ID === p.SiteID)
          ? sites
          : [{ ID: p.SiteID, Name: p.Site }, ...sites]
        ).map((s) => (
          <option key={s.ID} value={s.ID}>
            {s.Name}
          </option>
        ))}
      </select>
      <b className={live ? "online" : ""}>
        <i aria-hidden="true" />
        {t(feedLabel(feed))}
      </b>
      {panel && (
        <div className="popover tools">
          {panel === "help"
            ? "Use Ctrl + K to find a device. Document devices in Inventory, connect cables and place devices on Floor Plans."
            : panel === "fullscreen"
              ? "Fullscreen unavailable in this window."
              : live
                ? "Measured host traffic is available. Device availability is not inferred."
                : f(feedGuidance(feed), {
                    age: feed.last ? age(Date.now() - feed.last) : "",
                  })}
          <button onClick={() => show("")}>Close</button>
        </div>
      )}
    </div>
  );
}
