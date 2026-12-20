import { state, type Adapter } from "./model";
export type Health = {
  CPU: number | null;
  RAM: number | null;
  Storage: number | null;
  Uptime: number | null;
};
export function totals(frame: Adapter[], now: number) {
  const measured = frame.filter((a) => state(a, now) === "Measured");
  if (!measured.length) return null;
  return measured.reduce((s, a) => ({ rx: s.rx + a.Rx, tx: s.tx + a.Tx }), {
    rx: 0,
    tx: 0,
  });
}
export function rate(n: number) {
  return n >= 1e9
    ? (n / 1e9).toFixed(2) + " Gbps"
    : n >= 1e6
      ? (n / 1e6).toFixed(2) + " Mbps"
      : n >= 1000
        ? (n / 1000).toFixed(1) + " kbps"
        : Math.round(n) + " bps";
}
