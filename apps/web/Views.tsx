import { Monitor, Wifi, Maximize } from "lucide-react";
import type { Plan } from "./model";
import type { Go } from "./Navigation";
export function Floor({ p, go }: { p: Plan; go: Go }) {
  const example = !p.Background && !p.Walls.length && !p.Devices.length;
  return (
    <div className="floor card">
      <h3>Building Floor Plan · {example ? "Example layout" : p.Site}</h3>
      <div>
        <svg viewBox="0 0 1000 650">
          {example ? (
            <Example />
          ) : (
            <>
              {p.Background && (
                <image href={p.Background} width="1000" height="650" />
              )}
              {p.Walls.map((w, i) => (
                <line
                  key={i}
                  x1={w.A.X}
                  y1={w.A.Y}
                  x2={w.B.X}
                  y2={w.B.Y}
                  stroke="#264176"
                  strokeWidth="9"
                />
              ))}
              {p.Devices.map((d) => (
                <g key={d.ID} transform={`translate(${d.X} ${d.Y})`}>
                  <circle r="16" fill="#007cff" />
                  <text y="43" textAnchor="middle" fontSize="22">
                    {d.Name}
                  </text>
                </g>
              ))}
            </>
          )}
        </svg>
        <div className="controls">
          <button onClick={() => go(2)}>2D</button>
          <button onClick={() => go(5)}>3D</button>
          <button aria-label="Edit floor" onClick={() => go(2)}>
            <Maximize />
          </button>
        </div>
      </div>
    </div>
  );
}
function Example() {
  return (
    <g fontSize="25" fontWeight="600" textAnchor="middle" fill="#122450">
      <defs>
        <linearGradient id="room" x2=".8" y2="1">
          <stop stopColor="#fcfcff" />
          <stop offset="1" stopColor="#a2b7ef" />
        </linearGradient>
      </defs>
      <rect
        x="26"
        y="25"
        width="944"
        height="600"
        fill="url(#room)"
        stroke="#273768"
        strokeWidth="20"
      />
      <path fill="#243e6a" d="M25 25H300V260H25ZM680 420H970V625H680Z" />
      <path fill="#5c6ea0" d="M25 260H970V420H25Z" />
      <path
        d="M25 25H970V625H25ZM300 25V260M690 25V260M25 260H195M265 260H495M565 260H762M832 260H970M25 420H320M390 420H680V625M680 420H770M840 420H970"
        stroke="white"
        strokeWidth="14"
        fill="none"
      />
      <text x="160" y="78" fill="white">
        Server Room
      </text>
      <text x="493" y="78">
        Admin Office
      </text>
      <text x="830" y="78">
        Meeting Room
      </text>
      <text x="480" y="350" fill="white">
        Corridor
      </text>
      <text x="340" y="467">
        Production Floor
      </text>
      <text x="825" y="467" fill="white">
        Security / NVR
      </text>
      {[60, 135, 210].map((x) => (
        <g key={x}>
          <rect x={x} y="100" width="56" height="121" rx="6" fill="#081932" />
          {[112, 136, 160, 184].map((y) => (
            <rect
              key={y}
              x={x + 6}
              y={y}
              width="44"
              height="13"
              fill="#4376a7"
              stroke="#65faff"
            />
          ))}
        </g>
      ))}
      {[330, 415, 500, 585, 710, 795, 880].map((x) => (
        <Monitor
          key={x}
          x={x}
          y={x > 690 ? 492 : 146}
          width="70"
          height="70"
          color="#083c75"
          fill="#15bfff"
        />
      ))}
      {[390, 610].map((x) => (
        <g key={x}>
          <circle cx={x} cy="30" r="58" fill="#51ff57" opacity=".35" />
          <circle cx={x} cy="30" r="37" fill="#20cf46" />
          <Wifi x={x - 24} y="6" width="48" height="48" color="white" />
        </g>
      ))}
      <rect
        x="740"
        y="131"
        width="174"
        height="70"
        rx="28"
        fill="#fafaff"
        stroke="#7789be"
        strokeWidth="6"
      />
      {[763, 815, 867].map((x) => (
        <g key={x} fill="#7c92c3">
          <rect x={x} y="101" width="33" height="24" rx="8" />
          <rect x={x} y="208" width="33" height="24" rx="8" />
        </g>
      ))}
      <path d="M891 305L676 372L771 408Z" fill="#d593ff" opacity=".55" />
      <rect
        x="853"
        y="284"
        width="74"
        height="29"
        fill="white"
        transform="rotate(-17 890 300)"
      />
      <rect x="90" y="530" width="455" height="41" rx="20" fill="#193963" />
      {Array.from({ length: 10 }, (_, i) => (
        <circle key={i} cx={116 + i * 45} cy="550" r="12" fill="#b9dafe" />
      ))}
      <path
        d="M600 580L565 519L610 485L630 519"
        fill="none"
        stroke="#1366ac"
        strokeWidth="22"
        strokeLinejoin="round"
      />
    </g>
  );
}
