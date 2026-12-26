import { useMemo, useState } from "react";
import type { Plan, Edit } from "./model";

export function project(p: Plan, id: string): Plan {
  const f = p.Floors?.find((x) => x.ID === id);
  const Devices = p.Devices.filter((d) => (d.FloorID || "") === (f?.ID || ""));
  const ids = new Set(Devices.map((d) => d.ID));
  return {
    ...p,
    Devices,
    Cables: p.Cables.filter((c) => ids.has(c.From) && ids.has(c.To)),
    ...(f
      ? {
          Walls: f.Walls,
          Marks: f.Marks ?? [],
          Scale: f.Scale,
          Background: "",
          Site: f.Building + " / " + f.Name,
        }
      : {}),
  };
}

function merge(p: Plan, id: string, patch: Partial<Plan>) {
  const result = { ...patch };
  if (patch.Devices) {
    const changes = new Map(patch.Devices.map((d) => [d.ID, d]));
    result.Devices = p.Devices.map((d) => changes.get(d.ID) ?? d);
  }
  if (patch.Cables) {
    const changes = new Map(patch.Cables.map((c) => [c.ID, c]));
    result.Cables = p.Cables.map((c) => changes.get(c.ID) ?? c);
  }
  if (id && (patch.Walls || patch.Marks || patch.Scale !== undefined)) {
    result.Floors = p.Floors?.map((f) =>
      f.ID === id
        ? {
            ...f,
            Walls: patch.Walls ?? f.Walls,
            Marks: patch.Marks ?? f.Marks ?? [],
            Scale: patch.Scale ?? f.Scale,
          }
        : f,
    );
    delete result.Walls;
    delete result.Marks;
    delete result.Scale;
  }
  return result;
}

export function useFloor(plan: Plan | undefined | null, edit: Edit) {
  const [id, select] = useState("");
  const floor = plan?.Floors?.some((f) => f.ID === id) ? id : "";
  const view = useMemo(
    () => (plan ? project(plan, floor) : undefined),
    [plan, floor],
  );
  const save: Edit = (patch) =>
    plan ? edit(merge(plan, floor, patch)) : Promise.resolve(false);
  return { view, floor, save, select };
}

export function Floors({
  p,
  id,
  select,
  edit,
}: {
  p: Plan;
  id: string;
  select: (id: string) => void;
  edit: Edit;
}) {
  const floors = p.Floors ?? [];
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
        marginBlock: 10,
      }}
    >
      <select
        aria-label="Active floor"
        value={id}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">Main building / Ground</option>
        {floors.map((f) => (
          <option key={f.ID} value={f.ID}>
            {f.Building} / {f.Name}
          </option>
        ))}
      </select>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const next = {
            Building: String(data.get("building")).trim(),
            Name: String(data.get("level")).trim(),
            ID: crypto.randomUUID(),
            Walls: [],
            Scale: p.Scale,
          };
          if (await edit({ Floors: [...floors, next] })) {
            form.reset();
            select(next.ID);
          }
        }}
      >
        <input
          required
          name="building"
          placeholder="Building"
          aria-label="Building name"
          maxLength={60}
        />
        <input
          required
          name="level"
          placeholder="Floor"
          aria-label="Floor name"
          maxLength={60}
        />
        <button>Add floor</button>
      </form>
      <select
        aria-label="Move device to active floor"
        value=""
        onChange={(e) => {
          const key = e.target.value;
          void edit({
            Devices: p.Devices.map((d) =>
              d.ID === key ? { ...d, FloorID: id } : d,
            ),
          });
        }}
      >
        <option value="" disabled>
          Move device to this floor…
        </option>
        {p.Devices.filter((d) => (d.FloorID || "") !== id).map((d) => (
          <option key={d.ID} value={d.ID}>
            {d.Name}
          </option>
        ))}
      </select>
    </div>
  );
}
