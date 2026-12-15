// Tiny DOM-free pixel-art toolkit. Sprites are drawn into plain RGBA buffers so the same
// code runs in the browser (via ImageData) and in Node (tests, PNG previews).
export const TRANSPARENT = Object.freeze([0, 0, 0, 0]);

export function rgb(hex) {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map(ch => ch + ch).join("") : value;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16), 255];
}

export function shade(color, factor) {
  return [
    Math.max(0, Math.min(255, Math.round(color[0] * factor))),
    Math.max(0, Math.min(255, Math.round(color[1] * factor))),
    Math.max(0, Math.min(255, Math.round(color[2] * factor))),
    color[3] ?? 255,
  ];
}

export class PixelBuffer {
  constructor(width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new RangeError("Pixel buffer needs positive integer dimensions");
    }
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  inside(x, y) { return x >= 0 && y >= 0 && x < this.width && y < this.height; }

  set(x, y, color) {
    x = Math.round(x); y = Math.round(y);
    if (!this.inside(x, y)) return;
    const i = (y * this.width + x) * 4;
    this.data[i] = color[0]; this.data[i + 1] = color[1]; this.data[i + 2] = color[2];
    this.data[i + 3] = color[3] ?? 255;
  }

  alphaAt(x, y) { return this.inside(x, y) ? this.data[(y * this.width + x) * 4 + 3] : 0; }

  get(x, y) {
    if (!this.inside(x, y)) return TRANSPARENT;
    const i = (y * this.width + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  rect(x, y, w, h, color) {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) this.set(x + xx, y + yy, color);
  }

  ellipse(cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / (rx + 0.35), ny = (y - cy) / (ry + 0.35);
        if (nx * nx + ny * ny <= 1) this.set(x, y, color);
      }
    }
  }

  // Bresenham line drawn with a square brush of `thickness` pixels.
  line(x0, y0, x1, y1, color, thickness = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.rect(x0 - Math.floor((thickness - 1) / 2), y0 - Math.floor((thickness - 1) / 2), thickness, thickness, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // 1px outline on transparent pixels that touch an opaque one (4-neighbourhood).
  outline(color) {
    const marks = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.alphaAt(x, y) > 0) continue;
        if (this.alphaAt(x - 1, y) > 0 || this.alphaAt(x + 1, y) > 0 ||
            this.alphaAt(x, y - 1) > 0 || this.alphaAt(x, y + 1) > 0) marks.push([x, y]);
      }
    }
    for (const [x, y] of marks) this.set(x, y, color);
    return this;
  }

  // Every opaque pixel becomes `color` (used for the white hit-flash overlay).
  silhouette(color) {
    const out = new PixelBuffer(this.width, this.height);
    for (let i = 0; i < this.data.length; i += 4) {
      if (this.data[i + 3] === 0) continue;
      out.data[i] = color[0]; out.data[i + 1] = color[1]; out.data[i + 2] = color[2]; out.data[i + 3] = this.data[i + 3];
    }
    return out;
  }

  blit(other, dx = 0, dy = 0) {
    for (let y = 0; y < other.height; y++) {
      for (let x = 0; x < other.width; x++) {
        const i = (y * other.width + x) * 4;
        if (other.data[i + 3] === 0) continue;
        this.set(x + dx, y + dy, [other.data[i], other.data[i + 1], other.data[i + 2], other.data[i + 3]]);
      }
    }
  }

  opaqueCount() {
    let count = 0;
    for (let i = 3; i < this.data.length; i += 4) if (this.data[i] > 0) count++;
    return count;
  }

  bounds() {
    let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      if (this.alphaAt(x, y) === 0) continue;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    return maxX < 0 ? null : { minX, minY, maxX, maxY };
  }
}
