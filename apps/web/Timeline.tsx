import { useState, useEffect } from "react";
import { Topology } from "./Topology";
import type { Adapter, Plan } from "./model";
import type { Go } from "./Navigation";
import { bridge } from "./transport";

export function Timeline({
  p,
  frames,
  now,
  go,
}: {
  p: Plan;
  frames: Adapter[][];
  now: number;
  go: Go;
}) {
  const [recording, set] = useState<Adapter[][]>();
  const [index, seek] = useState(0);
  const [playing, play] = useState(false);
  const [message, notify] = useState("");
  function load(rows: Adapter[][]) {
    const valid = rows.filter((r) => r.length);
    if (!valid.length) {
      notify("No samples available");
      return;
    }
    notify("");
    play(false);
    seek(0);
    set(valid);
  }
  useEffect(() => {
    if (!recording || !playing) return;
    if (index === recording.length - 1) {
      play(false);
      return;
    }
    const gap = recording[index + 1][0].At - recording[index][0].At;
    const timer = setTimeout(
      () => seek(index + 1),
      Math.max(100, Math.min(5000, gap)),
    );
    return () => clearTimeout(timer);
  }, [index, playing, recording]);
  const frame = recording?.[index];
  return (
    <>
      <div className="row">
        {recording && frame ? (
          <>
            <b>
              Replay · current plan · {new Date(frame[0].At).toLocaleString()}
            </b>
            <input
              type="range"
              aria-label="Topology sample"
              min={0}
              max={recording.length - 1}
              value={index}
              onChange={(e) => {
                play(false);
                seek(Number(e.target.value));
              }}
            />
            {recording.length > 1 && (
              <button
                onClick={() => {
                  if (index === recording.length - 1) seek(0);
                  play(!playing);
                }}
              >
                {playing ? "Pause" : "Play"}
              </button>
            )}
            <button
              onClick={() => {
                play(false);
                set(undefined);
              }}
            >
              Return to live
            </button>
          </>
        ) : (
          <>
            <button
              disabled={!frames.some((f) => f.length)}
              onClick={() => load(frames)}
            >
              Replay session
            </button>
            <button
              onClick={async () => {
                try {
                  load(await bridge.monitoring.Monitor.History());
                } catch {
                  notify("History unavailable");
                }
              }}
            >
              Replay saved samples
            </button>
          </>
        )}
        {message}
      </div>
      <Topology
        large
        p={p}
        items={frame ?? frames.at(-1) ?? []}
        now={frame?.[0].At ?? now}
        go={go}
      />
    </>
  );
}
