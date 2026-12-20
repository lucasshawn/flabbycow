import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

// Precomputed CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRgba(hex) {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const a = clean.length === 8 ? Number.parseInt(clean.slice(6, 8), 16) : 255;
  return [r, g, b, a];
}

function createCanvas(width, height) {
  const buf = Buffer.alloc(width * height * 4);

  function setPixel(x, y, rgba) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= width || iy >= height) return;
    const idx = (iy * width + ix) * 4;
    const srcA = rgba[3] / 255;
    if (srcA <= 0) return;
    if (srcA >= 1 || buf[idx + 3] === 0) {
      buf[idx] = rgba[0];
      buf[idx + 1] = rgba[1];
      buf[idx + 2] = rgba[2];
      buf[idx + 3] = rgba[3];
      return;
    }
    const dstA = buf[idx + 3] / 255;
    const outA = srcA + dstA * (1 - srcA);
    buf[idx] = Math.round((rgba[0] * srcA + buf[idx] * dstA * (1 - srcA)) / outA);
    buf[idx + 1] = Math.round((rgba[1] * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
    buf[idx + 2] = Math.round((rgba[2] * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
    buf[idx + 3] = Math.round(outA * 255);
  }

  function fillRect(x, y, w, h, hex) {
    const rgba = hexToRgba(hex);
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        setPixel(px, py, rgba);
      }
    }
  }

  function fillEllipse(cx, cy, rx, ry, hex) {
    const rgba = hexToRgba(hex);
    for (let py = Math.floor(cy - ry - 1); py <= Math.ceil(cy + ry + 1); py++) {
      for (let px = Math.floor(cx - rx - 1); px <= Math.ceil(cx + rx + 1); px++) {
        const dx = (px + 0.5 - cx) / rx;
        const dy = (py + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          setPixel(px, py, rgba);
        }
      }
    }
  }

  function scaleNearest(factor) {
    const outW = width * factor;
    const outH = height * factor;
    const out = Buffer.alloc(outW * outH * 4);
    for (let y = 0; y < outH; y++) {
      const sy = Math.floor(y / factor);
      for (let x = 0; x < outW; x++) {
        const sx = Math.floor(x / factor);
        const srcIdx = (sy * width + sx) * 4;
        const dstIdx = (y * outW + x) * 4;
        out[dstIdx] = buf[srcIdx];
        out[dstIdx + 1] = buf[srcIdx + 1];
        out[dstIdx + 2] = buf[srcIdx + 2];
        out[dstIdx + 3] = buf[srcIdx + 3];
      }
    }
    return { width: outW, height: outH, buf: out };
  }

  return { width, height, buf, setPixel, fillRect, fillEllipse, scaleNearest };
}

function addOutline(canvas, outlineHex = '#231814') {
  const { width, height, buf } = canvas;
  const copy = Buffer.from(buf);
  const outline = hexToRgba(outlineHex);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (copy[idx + 3] !== 0) continue;

      let touchesOpaque = false;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < width && ny < height) {
          if (copy[(ny * width + nx) * 4 + 3] > 0) {
            touchesOpaque = true;
            break;
          }
        }
      }
      if (touchesOpaque) {
        buf[idx] = outline[0];
        buf[idx + 1] = outline[1];
        buf[idx + 2] = outline[2];
        buf[idx + 3] = outline[3];
      }
    }
  }
}

function buildCowSprite() {
  // 32x32 cute chubby Holstein cow facing right (+X)
  const c = createCanvas(32, 32);

  // Tail on left
  c.fillRect(3, 14, 3, 2, '#fffbf2');
  c.fillRect(2, 13, 2, 3, '#262326');

  // Hooves / stubby legs
  c.fillRect(7, 23, 3, 3, '#dfd6c8');
  c.fillRect(7, 25, 3, 2, '#3a302b');
  c.fillRect(15, 23, 3, 3, '#dfd6c8');
  c.fillRect(15, 25, 3, 2, '#3a302b');

  // Chubby cream-white body
  c.fillEllipse(12, 18, 7.5, 6.2, '#fffbf2');
  // Subtle underside belly shade
  c.fillEllipse(12, 21.5, 5.8, 2.5, '#ebe2d4');

  // Udder peek underneath
  c.fillEllipse(11.5, 23.5, 2.5, 1.5, '#f6a8c3');

  // Holstein black patches on body
  c.fillEllipse(9.5, 15.5, 3.1, 2.6, '#262326');
  c.fillEllipse(14.5, 19.2, 2.3, 2.0, '#262326');
  c.fillRect(12, 13, 2, 2, '#262326');

  // Head on upper-right (slightly isometric)
  c.fillEllipse(21, 13.5, 5.4, 5.0, '#fffbf2');

  // Ears (back & front)
  c.fillRect(16, 8, 3, 2, '#fffbf2');
  c.fillRect(17, 9, 2, 1, '#f496b7');
  c.fillRect(21, 7, 3, 2, '#262326');

  // Horns
  c.fillRect(18, 6, 2, 3, '#e8c273');
  c.fillRect(19, 5, 1, 2, '#f5d996');
  c.fillRect(22, 6, 2, 3, '#e8c273');
  c.fillRect(23, 5, 1, 2, '#f5d996');

  // Head spot around forehead
  c.fillEllipse(18.2, 12.2, 2.0, 2.0, '#262326');

  // Pink snout on right
  c.fillEllipse(25.2, 15.2, 3.5, 2.9, '#f598b8');
  c.fillEllipse(25.5, 14.3, 2.3, 1.2, '#ffb6cf');
  // Nostrils
  c.fillRect(24, 15, 1, 2, '#5c263a');
  c.fillRect(27, 15, 1, 2, '#5c263a');

  // Cute eye with white shine
  c.fillRect(21, 11, 2, 2, '#171416');
  c.fillRect(22, 11, 1, 1, '#ffffff');

  addOutline(c, '#231814');
  return c;
}

function buildPastureTile() {
  // 64x64 seamless grassy pasture tile
  const c = createCanvas(64, 64);
  c.fillRect(0, 0, 64, 64, '#488a38');

  // Deterministic subtle grass patches & clovers that wrap cleanly across 64x64
  const patches = [
    [6, 8, 8, 4, '#428033'],
    [28, 4, 10, 5, '#50943e'],
    [48, 18, 9, 4, '#428033'],
    [14, 32, 10, 5, '#50943e'],
    [38, 44, 8, 4, '#428033'],
    [54, 52, 7, 4, '#50943e'],
  ];
  for (const [x, y, w, h, col] of patches) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        c.setPixel((x + dx) % 64, (y + dy) % 64, hexToRgba(col));
      }
    }
  }

  // Grass tufts
  const tufts = [
    [10, 12],
    [34, 10],
    [56, 8],
    [22, 26],
    [44, 28],
    [8, 46],
    [30, 52],
    [52, 42],
  ];
  for (const [tx, ty] of tufts) {
    c.setPixel(tx % 64, ty % 64, hexToRgba('#346b27'));
    c.setPixel((tx + 1) % 64, ty % 64, hexToRgba('#346b27'));
    c.setPixel(tx % 64, (ty - 1 + 64) % 64, hexToRgba('#66b050'));
    c.setPixel((tx + 2) % 64, (ty - 1 + 64) % 64, hexToRgba('#66b050'));
    c.setPixel((tx + 1) % 64, (ty - 2 + 64) % 64, hexToRgba('#74bf5c'));
  }

  // Clovers + tiny meadow flowers
  const clovers = [
    [18, 16],
    [48, 34],
    [20, 56],
  ];
  for (const [cx, cy] of clovers) {
    c.setPixel(cx, cy, hexToRgba('#2d6122'));
    c.setPixel((cx - 1 + 64) % 64, cy, hexToRgba('#62ad4b'));
    c.setPixel((cx + 1) % 64, cy, hexToRgba('#62ad4b'));
    c.setPixel(cx, (cy - 1 + 64) % 64, hexToRgba('#72bd59'));
  }

  // Tiny wildflower specks
  c.setPixel(40, 20, hexToRgba('#fff5c0'));
  c.setPixel(41, 20, hexToRgba('#f2c94c'));
  c.setPixel(12, 38, hexToRgba('#ffffff'));
  c.setPixel(13, 38, hexToRgba('#f2c94c'));

  return c;
}

function buildFenceTile() {
  // 32x32 warm wooden corral fence post + rail stubs
  const c = createCanvas(32, 32);

  // Horizontal rail stubs
  c.fillRect(1, 13, 30, 6, '#8f5829');
  c.fillRect(1, 13, 30, 2, '#b3743d');
  c.fillRect(1, 18, 30, 1, '#613815');

  // Center wooden post (slightly isometric top-down)
  c.fillRect(10, 5, 12, 22, '#9c6230');
  // Post top cap
  c.fillRect(10, 5, 12, 6, '#c7894c');
  c.fillRect(11, 6, 10, 3, '#dba063');
  // Wood grain shading
  c.fillRect(11, 13, 2, 12, '#7d4a1e');
  c.fillRect(16, 12, 2, 14, '#7d4a1e');
  c.fillRect(19, 12, 2, 14, '#b3743d');
  c.fillRect(10, 25, 12, 2, '#5e3512');

  addOutline(c, '#381e0a');
  return c;
}

function buildMilkBottle() {
  // 32x32 crisp pixel-art glass milk bottle
  const c = createCanvas(32, 32);

  // Cap / stopper
  c.fillRect(12, 3, 8, 3, '#52a7e0');
  c.fillRect(13, 3, 3, 2, '#86ccf7');
  c.fillRect(11, 6, 10, 2, '#d6eefc');

  // Bottle neck (glass)
  c.fillRect(12, 8, 8, 4, '#cde9f8');
  c.fillRect(13, 8, 2, 4, '#ffffff');

  // Bottle shoulders & body (glass outer shell)
  c.fillRect(10, 12, 12, 2, '#cde9f8');
  c.fillRect(9, 14, 14, 14, '#cde9f8');
  c.fillRect(10, 28, 12, 1, '#a9d3eb');

  // Creamy white milk inside
  c.fillRect(10, 15, 12, 12, '#fffef7');
  c.fillRect(11, 14, 10, 1, '#fffef7');
  // Milk subtle cool shadow on right
  c.fillRect(19, 15, 3, 12, '#e8f1f5');
  // Glass specular highlight on left
  c.fillRect(11, 13, 2, 13, '#ffffff');

  // Cute dairy label stripe
  c.fillRect(11, 19, 10, 4, '#52a7e0');
  c.fillRect(12, 20, 8, 2, '#86ccf7');

  addOutline(c, '#213547');
  return c;
}

function buildBarnChest() {
  // 32x32 wooden treasure chest with gold clasp
  const c = createCanvas(32, 32);

  // Lid (curved top)
  c.fillRect(6, 7, 20, 2, '#ba6d34');
  c.fillRect(5, 9, 22, 6, '#9c5624');
  c.fillRect(7, 8, 18, 2, '#d48546');

  // Lower chest body
  c.fillRect(5, 15, 22, 11, '#7d4118');
  c.fillRect(6, 17, 20, 8, '#8f4d1e');
  // Plank grooves
  c.fillRect(5, 20, 22, 1, '#5e2e0e');
  c.fillRect(5, 25, 22, 1, '#54290b');

  // Gold / brass bands on left & right
  c.fillRect(7, 7, 3, 19, '#e0a319');
  c.fillRect(8, 8, 1, 17, '#ffd859');
  c.fillRect(22, 7, 3, 19, '#e0a319');
  c.fillRect(23, 8, 1, 17, '#ffd859');

  // Lid rim band
  c.fillRect(5, 14, 22, 2, '#d99b16');
  c.fillRect(6, 14, 20, 1, '#ffe066');

  // Center gold clasp & keyhole
  c.fillRect(13, 12, 6, 7, '#ffd447');
  c.fillRect(14, 13, 4, 2, '#fff3a8');
  c.fillRect(13, 18, 6, 1, '#c4840e');
  c.fillRect(15, 15, 2, 2, '#3d220a');

  addOutline(c, '#29160a');
  return c;
}

function buildCowPortrait() {
  const fg = createCanvas(48, 48);
  // Ears
  fg.fillEllipse(12, 18, 4.2, 2.5, '#fffbf2');
  fg.fillEllipse(12, 18.5, 2.5, 1.3, '#f496b7');
  fg.fillEllipse(36, 18, 4.2, 2.5, '#262326');
  fg.fillEllipse(36, 18.5, 2.5, 1.3, '#f496b7');

  // Horns
  fg.fillRect(14, 9, 4, 5, '#e8c273');
  fg.fillRect(15, 8, 2, 3, '#f7dc9c');
  fg.fillRect(30, 9, 4, 5, '#e8c273');
  fg.fillRect(31, 8, 2, 3, '#f7dc9c');

  // Chubby cow head/body
  fg.fillEllipse(24, 24, 12.5, 12.0, '#fffbf2');
  // Holstein spots
  fg.fillEllipse(17.5, 18.5, 4.5, 4.0, '#262326');
  fg.fillEllipse(30.5, 21.0, 3.6, 3.2, '#262326');

  // Expressive eyes
  fg.fillRect(17, 20, 3, 3, '#171416');
  fg.fillRect(17, 20, 1, 1, '#ffffff');
  fg.fillRect(28, 20, 3, 3, '#171416');
  fg.fillRect(28, 20, 1, 1, '#ffffff');

  // Big pink snout
  fg.fillEllipse(24, 30.5, 8.8, 5.4, '#f598b8');
  fg.fillEllipse(24, 28.5, 6.4, 2.2, '#ffb6cf');
  // Nostrils
  fg.fillRect(19, 29, 2, 3, '#63283d');
  fg.fillRect(27, 29, 2, 3, '#63283d');
  // Cute smile
  fg.fillRect(22, 33, 4, 1, '#63283d');

  addOutline(fg, '#231814');
  return fg;
}

function compositeCanvas(dst, src, offsetX = 0, offsetY = 0) {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const idx = (y * src.width + x) * 4;
      if (src.buf[idx + 3] > 0) {
        dst.setPixel(x + offsetX, y + offsetY, [
          src.buf[idx],
          src.buf[idx + 1],
          src.buf[idx + 2],
          src.buf[idx + 3],
        ]);
      }
    }
  }
}

function buildAppIconMaster() {
  // 48x48 master pixel-art icon (scales 4x -> 192x192)
  const c = createCanvas(48, 48);

  // Lush meadow background with wooden corral frame
  c.fillRect(0, 0, 48, 48, '#1e3f1a');
  c.fillRect(2, 2, 44, 44, '#2d5a27');
  c.fillRect(4, 4, 40, 40, '#438034');

  c.fillRect(3, 3, 42, 2, '#a86c36');
  c.fillRect(3, 43, 42, 2, '#7d4b20');
  c.fillRect(3, 3, 2, 42, '#965c29');
  c.fillRect(43, 3, 2, 42, '#7d4b20');

  compositeCanvas(c, buildCowPortrait(), 0, 0);
  return c;
}

function buildIcon512() {
  // Scale 64x64 master by 8 => 512x512 crisp pixel art
  const master = createCanvas(64, 64);

  master.fillRect(0, 0, 64, 64, '#1e3f1a');
  master.fillRect(3, 3, 58, 58, '#2d5a27');
  master.fillRect(6, 6, 52, 52, '#438034');
  master.fillRect(4, 4, 56, 3, '#a86c36');
  master.fillRect(4, 57, 56, 3, '#7d4b20');
  master.fillRect(4, 4, 3, 56, '#965c29');
  master.fillRect(57, 4, 3, 56, '#7d4b20');

  compositeCanvas(master, buildCowPortrait(), 8, 8);

  // Little golden sparkle stars in top corners
  master.fillRect(12, 12, 3, 1, '#ffe57f');
  master.fillRect(13, 11, 1, 3, '#ffe57f');
  master.fillRect(49, 13, 3, 1, '#ffe57f');
  master.fillRect(50, 12, 1, 3, '#ffe57f');

  return master.scaleNearest(8);
}

function writePng(relativePath, width, height, buf) {
  const fullPath = path.join(ROOT_DIR, relativePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  const png = encodePngRgba(width, height, buf);
  fs.writeFileSync(fullPath, png);
  return { fullPath, bytes: png.length };
}

function main() {
  const outputs = [];

  const cow = buildCowSprite();
  outputs.push(writePng('public/sprites/cow-standard.png', cow.width, cow.height, cow.buf));

  const pasture = buildPastureTile();
  outputs.push(writePng('public/sprites/pasture-bg.png', pasture.width, pasture.height, pasture.buf));

  const fence = buildFenceTile();
  outputs.push(writePng('public/sprites/fence-tile.png', fence.width, fence.height, fence.buf));

  const milk = buildMilkBottle();
  outputs.push(writePng('public/sprites/milk-bottle.png', milk.width, milk.height, milk.buf));

  const chest = buildBarnChest();
  outputs.push(writePng('public/sprites/barn-chest.png', chest.width, chest.height, chest.buf));

  const icon192 = buildAppIconMaster().scaleNearest(4);
  outputs.push(writePng('public/icons/icon-192.png', icon192.width, icon192.height, icon192.buf));

  const icon512 = buildIcon512();
  outputs.push(writePng('public/icons/icon-512.png', icon512.width, icon512.height, icon512.buf));

  for (const out of outputs) {
    console.log(`Generated ${path.relative(ROOT_DIR, out.fullPath)} (${out.bytes} bytes)`);
  }
}

main();
