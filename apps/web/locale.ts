import { useSyncExternalStore } from "react";
const si: Record<string, string> = {
  "Local Discovery": "ජාල අතුරුමුහුණත්",
  Neighbours: "අසල්වැසි උපාංග",
  "Live Topology": "සජීවී ජාල සිතියම",
  "Floor Plans": "මහල් සැලසුම්",
  "3D Digital Twin": "ත්‍රිමාණ ආකෘතිය",
  Devices: "උපාංග",
  Servers: "සේවාදායක",
  Routers: "රවුටර්",
  Firewalls: "ගිනිපවුරු",
  Switches: "ස්විච",
  CCTV: "කැමරා",
  Wireless: "රැහැන් රහිත",
  Industrial: "කාර්මික",
  "Cable Management": "කේබල් කළමනාකරණය",
  Racks: "රාක්ක",
  "Port Map": "පෝට් සිතියම",
  Sites: "ස්ථාන",
  IPAM: "IP ලිපින",
  Coverage: "ආවරණය",
  Incidents: "සිදුවීම්",
  "Traffic History": "ජාල ඉතිහාසය",
  Simulation: "අනුකරණය",
  "Cost Report": "පිරිවැය වාර්තාව",
  "Local AI Review": "දේශීය AI සමාලෝචනය",
  Overview: "දළ විශ්ලේෂණය",
  "System Health": "පද්ධති තත්ත්වය",
  "Network Traffic": "ජාල ගමනාගමනය",
  "Top Adapters": "ප්‍රධාන ඇඩැප්ටර",
  Adapters: "ඇඩැප්ටර",
  Cameras: "කැමරා",
  "Total Devices": "මුළු උපාංග",
  "Link Down": "අක්‍රිය",
  Unknown: "නොදනී",
  Cables: "කේබල්",
  Measured: "මැන ඇත",
  "Dark theme": "අඳුරු තේමාව",
  "Light theme": "දීප්තිමත් තේමාව",
  Interfaces: "අතුරුමුහුණත්",
  Inventory: "උපාංග ලේඛනය",
  "Incidents & Maintenance": "සිදුවීම් සහ නඩත්තු",
  "IP Address Management": "IP ලිපින කළමනාකරණය",
  "Coverage Planning": "ආවරණ සැලසුම",
  "Neighbour Inventory": "අසල්වැසි උපාංග",
  "Sign in": "පිවිසෙන්න",
  "Sign out": "ඉවත් වන්න",
  "Access token": "ප්‍රවේශ ටෝකනය",
  "Local workspace": "දේශීය වැඩබිම",
  "View all": "සියල්ල බලන්න",
  "Live Network Topology": "සජීවී ජාලය",
  "Cable Map": "කේබල් සිතියම",
  Alerts: "ඇඟවීම්",
  Online: "සක්‍රිය",
  Warning: "අවවාදයයි",
  Offline: "අක්‍රිය",
  All: "සියල්ල",
  Name: "නම",
  Type: "වර්ගය",
  Status: "තත්ත්වය",
  Links: "සබැඳි",
  Inbound: "ලැබෙන",
  Outbound: "යවන",
  "Pause animation": "සජීවිකරණය නවත්වන්න",
  "Resume animation": "සජීවිකරණය අරඹන්න",
  "Traffic Flow": "දත්ත ප්‍රවාහය",
};
let lang =
  typeof window !== "undefined" && localStorage.getItem("vision-lang") === "si"
    ? "si"
    : "en";
if (typeof document !== "undefined") document.documentElement.lang = lang;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function useLanguage() {
  const current = useSyncExternalStore(subscribe, () => lang);
  return {
    si: current === "si",
    t: (key: string) => (current === "si" ? (si[key] ?? key) : key),
    toggleLanguage: () => {
      lang = lang === "si" ? "en" : "si";
      localStorage.setItem("vision-lang", lang);
      document.documentElement.lang = lang;
      listeners.forEach((fn) => fn());
    },
  };
}
