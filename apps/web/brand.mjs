import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
// Regenerates the installer art, the application icon and the web logo, login and start images.
const base = fileURLToPath(new URL("../../assets/branding/", import.meta.url)),
  pub = fileURLToPath(new URL("./public/brand/", import.meta.url));
for (const d of [base + "icons", base + "installer", pub])
  await mkdir(d, { recursive: true });
const save = (file, b) => writeFile(base + file, b);
const svg = (w, h, s) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="ink" x2=".7" y2="1"><stop stop-color="#38f8ff"/><stop offset=".52" stop-color="#0577ff"/><stop offset="1" stop-color="#35eaff"/></linearGradient><linearGradient id="night" x2=".75" y2="1"><stop stop-color="#061938"/><stop offset=".55" stop-color="#113378"/><stop offset="1" stop-color="#5422c1"/></linearGradient></defs>${s}</svg>`;
const mark = (x, y, size) =>
  `<g transform="translate(${x} ${y}) scale(${size / 64})"><path d="M53 12C44 -1 4 29 20 36Q26 39 38 31M11 52C20 65 60 35 44 28Q38 25 26 33" stroke="url(#ink)" fill="none" stroke-width="9" stroke-linecap="round"/></g>`;
const text = (x, y, size, value, color = "white", weight = 700) =>
  `<text x="${x}" y="${y}" font-family="Segoe UI,Arial,sans-serif" font-weight="${weight}" font-size="${size}" fill="${color}">${value}</text>`;
function field(w, h) {
  return (
    `<rect width="${w}" height="${h}" fill="url(#night)"/>` +
    Array.from(
      { length: 24 },
      (_, i) =>
        `<path d="M0 ${h * (0.6 + i * 0.012)} Q${w * 0.3} ${h * (1.22 - i * 0.015)} ${w * 0.57} ${h * 0.67} T${w * 1.1} ${h * (0.43 + i * 0.012)}" fill="none" stroke="#56ebff" stroke-opacity=".22" stroke-width="${w / 900 + 0.6}"/>`,
    ).join("")
  );
}
await writeFile(pub + "mark.svg", svg(512, 512, mark(0, 0, 512)));
const icon = svg(
  512,
  512,
  '<rect width="512" height="512" rx="115" fill="url(#night)"/>' +
    mark(22, 22, 468),
);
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
  ["welcome", "Enterprise"],
  ["uninstall", "Uninstall"],
])
  await bmp(
    name,
    164,
    314,
    field(164, 314) +
      mark(30, 33, 104) +
      text(13, 163, 19, "SmartInnovate") +
      text(14, 185, 16, "Network Vision") +
      text(14, 203, 13, label, "#6cfaff", 500),
  );
await bmp(
  "header",
  150,
  57,
  field(150, 57) +
    mark(4, 5, 46) +
    text(53, 26, 13, "SmartInnovate") +
    text(54, 41, 11, "Network Vision", "#abedff", 500),
);
await writeFile(pub + "login.svg", svg(1600, 900, field(1600, 900)));
await writeFile(
  pub + "start.svg",
  svg(
    720,
    360,
    field(720, 360) +
      mark(64, 102, 152) +
      text(234, 166, 52, "SmartInnovate") +
      text(237, 211, 29, "Network Vision Enterprise", "#adfaff", 500),
  ),
);
