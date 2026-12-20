import type { Adapter } from "./model";
export function decodeRecording(raw: string): Adapter[][] {
  const bad = () => {
    throw Error("Invalid SmartInnovate recording");
  };
  if (raw.length > 8 * 1024 * 1024) bad();
  const data = JSON.parse(raw);
  if (
    data?.Version !== 1 ||
    !Array.isArray(data.Frames) ||
    data.Frames.length < 2 ||
    data.Frames.length > 300
  )
    bad();
  let previous = 0;
  for (const frame of data.Frames) {
    if (!Array.isArray(frame) || !frame.length || frame.length > 128) bad();
    const names = new Set();
    const at = frame[0]?.At;
    if (!Number.isSafeInteger(at) || at <= previous || at > 8640000000000000)
      bad();
    previous = at;
    for (const a of frame) {
      if (
        !a ||
        a.At !== at ||
        typeof a.Name !== "string" ||
        !a.Name ||
        a.Name.length > 512 ||
        names.has(a.Name) ||
        typeof a.MAC !== "string" ||
        typeof a.Up !== "boolean" ||
        typeof a.Measured !== "boolean" ||
        !Array.isArray(a.Addresses) ||
        a.Addresses.length > 512 ||
        a.Addresses.some((v: unknown) => typeof v !== "string") ||
        ![a.Rx, a.Tx].every((x) => Number.isFinite(x) && x >= 0)
      )
        bad();
      names.add(a.Name);
    }
  }
  return data.Frames;
}
