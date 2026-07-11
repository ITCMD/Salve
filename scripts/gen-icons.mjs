// Generates the PWA PNG icons (ember glow on ink) with zero dependencies.
// Run: node scripts/gen-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'public');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = (crc ^ buf[i]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function lerp(a, b, t) { return a + (b - a) * Math.min(1, Math.max(0, t)); }

function makeIcon(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = size * 0.5, cy = size * 0.5;
  const orbR = size * 0.24, haloR = size * 0.44;
  const hx = size * 0.46, hy = size * 0.44; // highlight offset inside orb
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - cx, y - cy);
      // base: ink
      let r = 16, g = 21, b = 28;
      // halo
      if (d < haloR) {
        const t = 1 - d / haloR;
        const a = 0.4 * t * t;
        r = lerp(r, 224, a); g = lerp(g, 142, a); b = lerp(b, 77, a);
      }
      // orb with soft edge + highlight toward (hx, hy)
      if (d < orbR * 1.12) {
        const edge = Math.min(1, Math.max(0, (orbR * 1.12 - d) / (orbR * 0.24)));
        const hd = Math.hypot(x - hx, y - hy) / (orbR * 1.7);
        const or_ = lerp(247, 197, hd), og = lerp(217, 115, hd), ob = lerp(184, 47, hd);
        r = lerp(r, or_, edge); g = lerp(g, og, edge); b = lerp(b, ob, edge);
      }
      const off = y * (size * 4 + 1) + 1 + x * 4;
      raw[off] = r; raw[off + 1] = g; raw[off + 2] = b; raw[off + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [192, 512]) {
  writeFileSync(join(outDir, `icon-${size}.png`), makeIcon(size));
  console.log(`icon-${size}.png written`);
}
