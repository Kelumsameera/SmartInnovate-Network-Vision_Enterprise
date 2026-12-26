import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
// Regenerates the installer art, the application icon and the web logo, login and start images.
// The mark is a watched link: a lens whose tips are two network nodes, with the monitored node as its iris.
// Colours follow fibre patch cords: OM3 aqua and OM4 violet on a petrol ground.
const base = fileURLToPath(new URL("../../assets/branding/", import.meta.url)),
  pub = fileURLToPath(new URL("./public/brand/", import.meta.url));
for (const d of [base + "icons", base + "installer", pub])
  await mkdir(d, { recursive: true });
const save = (file, b) => writeFile(base + file, b);

const aqua = "#2CC5BE",
  violet = "#9A7BFF",
  petrol = "#0A1A23",
  mist = "#B9CDD6";
const defs = `<defs>
<linearGradient id="fibre" x1="0" y1="0" x2="1" y2="0"><stop stop-color="${aqua}"/><stop offset="1" stop-color="${violet}"/></linearGradient>
<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#12313D"/><stop offset="1" stop-color="${petrol}"/></linearGradient>
<radialGradient id="glow" cx=".72" cy=".38" r=".7"><stop stop-color="#123B45"/><stop offset="1" stop-color="${petrol}"/></radialGradient>
</defs>`;
const svg = (w, h, s) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${s}</svg>`;

// The mark on a 64-unit grid, without a background.
const glyph = `<path d="M6 32C15.5 14 48.5 14 58 32C48.5 50 15.5 50 6 32Z" fill="none" stroke="url(#fibre)" stroke-width="4.6" stroke-linejoin="round"/>
<path d="M12 32H20M44 32H52" stroke="${mist}" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
<circle cx="32" cy="32" r="10.5" fill="none" stroke="${violet}" stroke-width="4.4"/>
<circle cx="32" cy="32" r="4.8" fill="${aqua}"/>
<circle cx="6" cy="32" r="4.4" fill="${aqua}"/>
<circle cx="58" cy="32" r="4.4" fill="${violet}"/>`;
const mark = (x, y, size) =>
  `<g transform="translate(${x} ${y}) scale(${size / 64})">${glyph}</g>`;
// The mark on its petrol tile, used for the app icon and in the interface.
const tiled = (x, y, size) =>
  `<g transform="translate(${x} ${y}) scale(${size / 64})"><rect width="64" height="64" rx="15" fill="url(#tile)"/><rect x=".5" y=".5" width="63" height="63" rx="14.5" fill="none" stroke="#ffffff" stroke-opacity=".08"/><g transform="translate(3 3) scale(${58 / 64})">${glyph}</g></g>`;
const text = (x, y, size, value, color = "white", weight = 600, spacing = 0) =>
  `<text x="${x}" y="${y}" font-family="Segoe UI Variable Display,Segoe UI,Arial,sans-serif" font-weight="${weight}" font-size="${size}" letter-spacing="${spacing}" fill="${color}">${value}</text>`;

// Petrol ground with a faint schematic grid and a sparse topology, deterministic so builds are reproducible.
function field(w, h) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const step = Math.max(18, Math.round(w / 48));
  let dots = "";
  for (let y = step / 2; y < h; y += step)
    for (let x = step / 2; x < w; x += step)
      dots += `M${x.toFixed(1)} ${y.toFixed(1)}h.01`;
  const nodes = Array.from({ length: Math.round((w * h) / 90000) + 4 }, () => [
    w * (0.45 + rand() * 0.55),
    h * rand(),
  ]);
  let links = "";
  for (const [i, [x, y]] of nodes.entries()) {
    const [nx, ny] = nodes[(i + 1 + Math.floor(rand() * 2)) % nodes.length];
    links += `M${x.toFixed(1)} ${y.toFixed(1)}L${nx.toFixed(1)} ${ny.toFixed(1)}`;
  }
  const r = Math.max(1.6, w / 700);
  return (
    `<rect width="${w}" height="${h}" fill="url(#glow)"/>` +
    `<path d="${dots}" stroke="${mist}" stroke-opacity=".13" stroke-width="${r * 1.3}" stroke-linecap="round"/>` +
    `<path d="${links}" stroke="${aqua}" stroke-opacity=".09" stroke-width="${r * 0.6}"/>` +
    nodes
      .map(
        ([x, y], i) =>
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * (i % 3 ? 1.6 : 2.6)).toFixed(1)}" fill="${i % 4 ? aqua : violet}" fill-opacity="${i % 3 ? 0.35 : 0.6}"/>`,
      )
      .join("")
  );
}

await writeFile(pub + "mark.svg", svg(64, 64, tiled(0, 0, 64)));

const icon = svg(512, 512, tiled(0, 0, 512));
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256],
  header = Buffer.alloc(6 + 16 * sizes.length),
  parts = [header];
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
for (const [i, size] of sizes.entries()) {
  const data = await sharp(Buffer.from(icon)).resize(size).png().toBuffer(),
    j = 6 + i * 16;
  header[j] = header[j + 1] = size % 256;
  header.writeUInt16LE(1, j + 4);
  header.writeUInt16LE(32, j + 6);
  header.writeUInt32LE(data.length, j + 8);
  header.writeUInt32LE(offset, j + 12);
  offset += data.length;
  parts.push(data);
}
await save("icons/vision.ico", Buffer.concat(parts));
async function bmp(name, w, h, body) {
  const data = await sharp(Buffer.from(svg(w, h, body)))
      .removeAlpha()
      .raw()
      .toBuffer(),
    stride = (w * 3 + 3) & ~3,
    b = Buffer.alloc(54 + stride * h);
  b.write("BM");
  b.writeUInt32LE(b.length, 2);
  b.writeUInt32LE(54, 10);
  b.writeUInt32LE(40, 14);
  b.writeUInt32LE(w, 18);
  b.writeUInt32LE(h, 22);
  b.writeUInt16LE(1, 26);
  b.writeUInt16LE(24, 28);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let k = 0; k < 3; k++)
        b[54 + (h - 1 - y) * stride + 3 * x + k] =
          data[3 * (y * w + x) + 2 - k];
  await save("installer/" + name + ".bmp", b);
}
for (const [name, label] of [
  ["welcome", "Enterprise setup"],
  ["uninstall", "Uninstall"],
])
  await bmp(
    name,
    164,
    314,
    field(164, 314) +
      mark(18, 40, 128) +
      text(16, 176, 19, "SmartInnovate") +
      text(16, 199, 15, "Network Vision", mist, 400) +
      text(16, 222, 12, label, aqua, 600),
  );
await bmp(
  "header",
  150,
  57,
  `<rect width="150" height="57" fill="${petrol}"/>` +
    mark(4, 4, 49) +
    text(56, 27, 13, "SmartInnovate") +
    text(56, 42, 10.5, "Network Vision", mist, 400),
);
await writeFile(pub + "login.svg", svg(1600, 900, field(1600, 900)));
await writeFile(
  pub + "start.svg",
  svg(
    720,
    360,
    field(720, 360) +
      tiled(72, 112, 136) +
      text(236, 172, 50, "SmartInnovate", "white", 600, -0.5) +
      text(238, 214, 26, "Network Vision Enterprise", mist, 400),
  ),
);
