// Writes a PNG contact sheet of every character animation: node tools/render-sprite-preview.mjs out.png [scale]
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { SPRITE_KEYS, getCharacterSprites } from "../client/character-sprites.js";
import { PixelBuffer, rgb } from "../client/pixel-art.js";

const out = process.argv[2] || "sprite-preview.png";
const scale = Number(process.argv[3] || 4);
const only = process.argv[4] ? process.argv[4].split(",") : SPRITE_KEYS;
const bg = rgb("#1b1f2b"), bg2 = rgb("#232838");

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const rows = [];
for (const key of only) {
  const sprites = getCharacterSprites(key);
  for (const [name, frames] of Object.entries(sprites.animations)) rows.push({ key, name, frames, w: sprites.width, h: sprites.height });
}
const cell = Math.max(...rows.map(r => r.w)), cellH = Math.max(...rows.map(r => r.h));
const cols = Math.max(...rows.map(r => r.frames.length));
const sheet = new PixelBuffer(cols * cell, rows.length * cellH);
rows.forEach((row, ry) => {
  for (let c = 0; c < cols; c++) sheet.rect(c * cell, ry * cellH, cell, cellH, (c + ry) % 2 ? bg : bg2);
  row.frames.forEach((frame, c) => sheet.blit(frame, c * cell, ry * cellH));
});
const scaled = new Uint8ClampedArray(sheet.width * scale * sheet.height * scale * 4);
for (let y = 0; y < sheet.height * scale; y++) for (let x = 0; x < sheet.width * scale; x++) {
  const si = (Math.floor(y / scale) * sheet.width + Math.floor(x / scale)) * 4, di = (y * sheet.width * scale + x) * 4;
  scaled[di] = sheet.data[si]; scaled[di + 1] = sheet.data[si + 1]; scaled[di + 2] = sheet.data[si + 2]; scaled[di + 3] = 255;
}
writeFileSync(out, png(sheet.width * scale, sheet.height * scale, scaled));
console.log(out, rows.map(r => r.key + ":" + r.name).join(" "));
