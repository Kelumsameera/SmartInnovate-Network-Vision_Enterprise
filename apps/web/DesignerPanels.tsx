// Floor Plan Designer panels: component palette, placement dialog and properties inspector.
import { useState } from "react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Copy,
  Lock,
  LockOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Trash2,
} from "lucide-react";
import {
  categoryOf,
  cableStyle,
  findDuplicate,
  media,
  palette,
  searchPalette,
  watch,
  watchText,
  type Alignment,
  type PaletteEntry,
  type PlaceMode,
} from "./designer";
import { categoryIcon } from "./icons";
import { useLanguage } from "./locale";
import type { Cable, Device, Point } from "./model";
import type { Snapshot } from "./Operations";

/** dataTransfer type for palette drags. */
export const DRAG_TYPE = "application/x-vision-component";

export function Palette({
  open,
  toggle,
  armed,
  arm,
}: {
  open: boolean;
  toggle: () => void;
  armed: string;
  arm: (id: string) => void;
}) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const list = searchPalette(query, t);
  return (
    <aside className={"palette" + (open ? "" : " closed")} aria-label={t("Components")}>
      <div className="paletteHead">
        <button
          className="icon"
          aria-expanded={open}
          title={t(open ? "Hide components" : "Show components")}
          aria-label={t(open ? "Hide components" : "Show components")}
          onClick={toggle}
        >
          {open ? <PanelLeftClose /> : <PanelLeftOpen />}
        </button>
        {open && <b>{t("Components")}</b>}
      </div>
      {open && (
        <>
          <label className="paletteSearch">
            <Search aria-hidden="true" />
            <input
              type="search"
              value={query}
              placeholder={t("Search components")}
              aria-label={t("Search components")}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <p className="paletteHint">{t("Drag onto the plan, or select one and click the plan.")}</p>
          <ul role="listbox" aria-label={t("Components")}>
            {list.map((e) => {
              const Icon = categoryIcon[categoryOf(e)];
              return (
                <li
                  key={e.id}
                  role="option"
                  aria-selected={armed === e.id}
                  tabIndex={0}
                  draggable
                  data-component={e.id}
                  className={"paletteItem cat-" + categoryOf(e) + (armed === e.id ? " armed" : "")}
                  onDragStart={(ev) => {
                    ev.dataTransfer.setData(DRAG_TYPE, e.id);
                    ev.dataTransfer.setData("text/plain", e.label);
                    ev.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => arm(armed === e.id ? "" : e.id)}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter" || ev.key === " ") {
                      ev.preventDefault();
                      arm(armed === e.id ? "" : e.id);
                    }
                  }}
                >
                  <span className="tile">
                    <Icon aria-hidden="true" />
                  </span>
                  {t(e.label)}
                </li>
              );
            })}
            {!list.length && <li className="empty">{t("No matching components")}</li>}
          </ul>
        </>
      )}
    </aside>
  );
}

export interface Pending {
  entry: PaletteEntry;
  at: Point;
}
/** Asks how a dropped component enters the plan. Nothing is saved until the user confirms. */
export function PlaceDialog({
  pending,
  all,
  floor,
  cancel,
  place,
}: {
  pending: Pending;
  all: readonly Device[];
  floor: string;
  cancel: () => void;
  place: (mode: PlaceMode, v: { Name: string; IP: string; MAC: string; link: string }) => void;
}) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<PlaceMode>("planned"),
    [Name, setName] = useState(""),
    [IP, setIP] = useState(""),
    [MAC, setMAC] = useState(""),
    [link, setLink] = useState("");
  const dup = mode === "create" ? findDuplicate(all, { Name, IP, MAC }) : undefined;
  const linkable = all.filter((d) => !d.Locked);
  const target = all.find((d) => d.ID === link);
  const ready =
    mode === "planned" ||
    (mode === "link" && !!target) ||
    (mode === "create" && !!Name.trim() && !dup);
  return (
    <div className="placeDialog" role="dialog" aria-modal="true" aria-labelledby="place-title">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) place(mode, { Name, IP, MAC, link });
        }}
      >
        <h3 id="place-title">
          {t("Add")} {t(pending.entry.label)}
        </h3>
        <fieldset>
          <legend>{t("How should this component be added?")}</legend>
          <label className="choice">
            <input type="radio" name="mode" checked={mode === "planned"} onChange={() => setMode("planned")} />
            <span>
              <b>{t("Planning-only component")}</b>
              <small>{t("Drawn on the plan as Proposed. No monitoring and no inventory identity.")}</small>
            </span>
          </label>
          <label className="choice">
            <input type="radio" name="mode" checked={mode === "link"} onChange={() => setMode("link")} />
            <span>
              <b>{t("Link an existing device")}</b>
              <small>{t("Places a device that is already in inventory. No new record is created.")}</small>
            </span>
          </label>
          <label className="choice">
            <input type="radio" name="mode" checked={mode === "create"} onChange={() => setMode("create")} />
            <span>
              <b>{t("Create a new inventory device")}</b>
              <small>{t("Adds an Existing device record. Monitoring starts only when an adapter or SNMPv3 source is bound.")}</small>
            </span>
          </label>
        </fieldset>
        {mode === "link" && (
          <label>
            {t("Device")}
            <select value={link} onChange={(e) => setLink(e.target.value)} required>
              <option value="">{t("Choose a device")}</option>
              {linkable.map((d) => (
                <option key={d.ID} value={d.ID}>
                  {d.Name}
                  {d.IP ? " · " + d.IP : ""}
                  {(d.FloorID || "") === floor ? " · " + t("on this floor") : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        {mode === "create" && (
          <div className="fields">
            <label>
              {t("Name")}
              <input value={Name} maxLength={120} required onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              {t("IP address")}
              <input value={IP} maxLength={45} placeholder="192.168.1.10" onChange={(e) => setIP(e.target.value)} />
            </label>
            <label>
              MAC
              <input value={MAC} maxLength={32} placeholder="00:11:22:33:44:55" onChange={(e) => setMAC(e.target.value)} />
            </label>
            {dup && (
              <p className="warn" role="alert">
                {t("Matches an existing device by")} {dup.field}: <b>{dup.device.Name}</b>.{" "}
                {t("Link it instead to avoid a duplicate record.")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("link");
                    setLink(dup.device.ID);
                  }}
                >
                  {t("Link this device")}
                </button>
              </p>
            )}
          </div>
        )}
        <div className="actions">
          <button type="button" onClick={cancel}>
            {t("Cancel")}
          </button>
          <button className="primary" disabled={!ready}>
            {mode === "create"
              ? t("Confirm and create device")
              : mode === "link"
                ? t("Place linked device")
                : t("Add planned component")}
          </button>
        </div>
      </form>
    </div>
  );
}

const alignments: [Alignment, typeof Copy, string][] = [
  ["left", AlignStartVertical, "Align left"],
  ["center", AlignCenterVertical, "Align centres horizontally"],
  ["right", AlignEndVertical, "Align right"],
  ["top", AlignStartHorizontal, "Align top"],
  ["middle", AlignCenterHorizontal, "Align middles vertically"],
  ["bottom", AlignEndHorizontal, "Align bottom"],
  ["distribute-x", AlignHorizontalDistributeCenter, "Distribute horizontally"],
  ["distribute-y", AlignVerticalDistributeCenter, "Distribute vertically"],
];

export function Inspector({
  devices,
  cable,
  nodes,
  live,
  planLength,
  update,
  updateCable,
  alignTo,
  lock,
  duplicateSelected,
  remove,
  removeCable,
}: {
  devices: Device[];
  cable?: Cable;
  nodes: ReadonlyMap<string, Device>;
  live: Snapshot;
  planLength?: number;
  update: (id: string, patch: Partial<Device>) => void;
  updateCable: (patch: Partial<Cable>) => void;
  alignTo: (how: Alignment) => void;
  lock: (locked: boolean) => void;
  duplicateSelected: () => void;
  remove: () => void;
  removeCable: () => void;
}) {
  const { t } = useLanguage();
  if (cable) {
    const style = cableStyle(cable.Medium);
    return (
      <aside className="inspector" aria-label={t("Properties")}>
        <h3>{t("Connection")}</h3>
        <p className="muted">
          {nodes.get(cable.From)?.Name} → {nodes.get(cable.To)?.Name}
        </p>
        <label>
          {t("Type")}
          <select value={media.find((m) => cableStyle(m) === style) ?? "Ethernet"} onChange={(e) => updateCable({ Medium: e.target.value })}>
            {media.map((m) => (
              <option key={m} value={m}>
                {t(m)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Label")}
          <input
            key={cable.ID + (cable.Label ?? "")}
            defaultValue={cable.Label ?? ""}
            maxLength={60}
            onBlur={(e) => e.target.value !== (cable.Label ?? "") && updateCable({ Label: e.target.value.trim() })}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </label>
        {planLength !== undefined && (
          <p className="muted">
            {t("Plan length")} {planLength.toFixed(2)} m · {cable.Route?.length ? t("manual bends") : t("automatic route")}
          </p>
        )}
        <p className="muted">{t("Connection status is not measured on the floor plan.")}</p>
        <div className="actions">
          {!!cable.Route?.length && <button onClick={() => updateCable({ Route: [] })}>{t("Use automatic route")}</button>}
          <button className="danger" onClick={removeCable}>
            <Trash2 aria-hidden="true" /> {t("Delete connection")}
          </button>
        </div>
      </aside>
    );
  }
  if (!devices.length)
    return (
      <aside className="inspector" aria-label={t("Properties")}>
        <h3>{t("Properties")}</h3>
        <p className="muted">{t("Select a component to edit it. Shift-click or drag a box to select several.")}</p>
      </aside>
    );
  const locked = devices.every((d) => d.Locked);
  const tools = (
    <>
      {devices.length > 1 && (
        <div className="alignTools" role="group" aria-label={t("Alignment")}>
          {alignments.map(([how, Icon, label]) => (
            <button key={how} className="icon" title={t(label)} aria-label={t(label)} onClick={() => alignTo(how)}>
              <Icon />
            </button>
          ))}
        </div>
      )}
      <div className="actions">
        <button onClick={() => lock(!locked)}>
          {locked ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />} {t(locked ? "Unlock" : "Lock position")}
        </button>
        <button onClick={duplicateSelected} title="Ctrl+D">
          <Copy aria-hidden="true" /> {t("Duplicate")}
        </button>
        <button className="danger" onClick={remove} disabled={locked}>
          <Trash2 aria-hidden="true" /> {t("Delete")}
        </button>
      </div>
    </>
  );
  if (devices.length > 1)
    return (
      <aside className="inspector" aria-label={t("Properties")}>
        <h3>
          {devices.length} {t("selected")}
        </h3>
        {tools}
      </aside>
    );
  const d = devices[0];
  const w = watch(d, live);
  const Icon = categoryIcon[categoryOf({ id: "", label: "", kind: d.Kind })];
  return (
    <aside className="inspector" aria-label={t("Properties")}>
      <h3>
        <Icon aria-hidden="true" /> {d.Name}
      </h3>
      <p className={"watch " + w.kind} role="status">
        {t(watchText[w.kind])}
        {"adapter" in w ? " · " + w.adapter.split(" | ")[0] : ""}
      </p>
      <label>
        {t("Name")}
        <input
          key={d.ID + d.Name}
          defaultValue={d.Name}
          maxLength={120}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== d.Name) update(d.ID, { Name: v });
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </label>
      <label>
        {t("Type")}
        <select value={palette.find((e) => e.kind === d.Kind)?.kind ?? d.Kind} onChange={(e) => update(d.ID, { Kind: e.target.value })}>
          {!palette.some((e) => e.kind === d.Kind) && <option value={d.Kind}>{d.Kind}</option>}
          {palette.map((e) => (
            <option key={e.id} value={e.kind}>
              {t(e.label)}
            </option>
          ))}
        </select>
      </label>
      <p className="muted">
        {t("Record")}: {d.Status === "Proposed" ? t("Planned (Proposed)") : t("Inventory (Existing)")}
        {d.IP ? " · " + d.IP : ""}
      </p>
      <div className="pair">
        <label>
          {t("Rotation")} (°)
          <input
            type="number"
            min={0}
            max={359}
            step={15}
            disabled={d.Locked}
            value={d.Angle ?? 0}
            onChange={(e) => update(d.ID, { Angle: ((Math.round(+e.target.value) % 360) + 360) % 360 })}
          />
        </label>
        <label>
          {t("Size")} (%)
          <input
            type="number"
            min={50}
            max={400}
            step={25}
            disabled={d.Locked}
            value={Math.round((d.Size || 1) * 100)}
            onChange={(e) => update(d.ID, { Size: Math.min(4, Math.max(0.5, +e.target.value / 100 || 1)) })}
          />
        </label>
      </div>
      <div className="pair">
        <label>
          X
          <input
            type="number"
            min={0}
            max={1000}
            disabled={d.Locked}
            value={d.X}
            onChange={(e) => update(d.ID, { X: Math.min(1000, Math.max(0, +e.target.value)) })}
          />
        </label>
        <label>
          Y
          <input
            type="number"
            min={0}
            max={650}
            disabled={d.Locked}
            value={d.Y}
            onChange={(e) => update(d.ID, { Y: Math.min(650, Math.max(0, +e.target.value)) })}
          />
        </label>
      </div>
      {tools}
    </aside>
  );
}
