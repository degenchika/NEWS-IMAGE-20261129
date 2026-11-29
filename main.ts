// news-image-20261129 — "Sum up 29 November's world news in one image"
// Drawn entirely in code (Node 22+ standard library only: no network, no fonts,
// no packages): a 1024x1024 cream broadsheet with a navy masthead band —
// Spain-votes hero with a poll bar chart, DAY IN NUMBERS strip, 3x3
// illustrated tiles, world map with numbered pins, 27 region-grouped briefs,
// UTC timeline, three-row DATE CHECK box, source-policy footer.
// Every fact comes from the research brief (verified 29 Nov 2026, evening
// top-up 23:11 WIB). No winner, score or result is printed for anything
// still open (Spain result, Davis Cup, Qatar GP, OPEC+ communique).
// Output: /output/entry.png (or $MAKEFUN_OUTPUT_DIR).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

// ---- palette (0xRRGGBB) ----
const PAPER = 0xf7f1e3; // cream page
const PAPER2 = 0xefe7d2; // tile panel
const INK = 0x1c1a16; // headline ink
const NAVY = 0x0e2a4d; // masthead + hero panel
const NAVY2 = 0x143a66; // map sea dark / panel
const GOLD = 0xc9960a; // accents, stat numbers, pins
const GOLD_LT = 0xe8b93a;
const RED = 0xb3271e; // tolls, CLAIM
const BLUE = 0x1f5fa8; // CONFIRMED badge
const GREEN = 0x1e7a46; // OFFICIAL badge
const AMBER = 0xd97b06; // REPORTED badge
const GREY = 0x5a564a; // secondary text on cream
const GREY_LT = 0x8a8578; // tertiary text on cream
const GREY_NV = 0xc9d4e3; // secondary text on navy
const GREY_NV2 = 0x8ba0b8; // tertiary text on navy
const LINE = 0xc9bfa4; // hairlines on cream
const WHITE = 0xffffff;
const SKY = 0xcfe4f2;
const SEA = 0xd7e5ee;
const LAND = 0x86a08a;
const LAND_LN = 0x5a7a68;

// ---- framebuffer (RGBA) ----
const fb = new Uint8Array(W * H * 4);

function setPx(x: number, y: number, c: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  fb[i] = (c >> 16) & 255;
  fb[i + 1] = (c >> 8) & 255;
  fb[i + 2] = c & 255;
  fb[i + 3] = 255;
}

function fillRect(x: number, y: number, w: number, h: number, c: number): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 4;
    for (let xx = x0; xx < x1; xx++) {
      fb[i] = (c >> 16) & 255;
      fb[i + 1] = (c >> 8) & 255;
      fb[i + 2] = c & 255;
      fb[i + 3] = 255;
      i += 4;
    }
  }
}

function hline(x: number, y: number, w: number, c: number): void {
  fillRect(x, y, w, 1, c);
}

function vline(x: number, y: number, h: number, c: number): void {
  fillRect(x, y, 1, h, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: number): void {
  let dx = Math.abs(x1 - x0);
  let dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPx(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: number): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    fillRect(cx - dx, cy + dy, dx * 2 + 1, 1, c);
  }
}

function circleOutline(cx: number, cy: number, r: number, c: number): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    setPx(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
  }
}

// Even-odd scanline polygon fill.
function fillPoly(pts: Array<[number, number]>, c: number): void {
  let minY = H;
  let maxY = 0;
  for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  minY = Math.max(0, Math.floor(minY));
  maxY = Math.min(H - 1, Math.ceil(maxY));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i]!;
      const [x2, y2] = pts[(i + 1) % pts.length]!;
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      fillRect(Math.floor(xs[k]!), y, Math.ceil(xs[k + 1]!) - Math.floor(xs[k]!), 1, c);
    }
  }
}

function lerpColor(c1: number, c2: number, t: number): number {
  const r = Math.round(((c1 >> 16) & 255) + (((c2 >> 16) & 255) - ((c1 >> 16) & 255)) * t);
  const g = Math.round(((c1 >> 8) & 255) + (((c2 >> 8) & 255) - ((c1 >> 8) & 255)) * t);
  const b = Math.round((c1 & 255) + ((c2 & 255) - (c1 & 255)) * t);
  return (r << 16) | (g << 8) | b;
}

function vGrad(x: number, y: number, w: number, h: number, cTop: number, cBot: number): void {
  for (let i = 0; i < h; i++) fillRect(x, y + i, w, 1, lerpColor(cTop, cBot, i / Math.max(1, h - 1)));
}

// ---- PNG encoder (stdlib only: zlib deflate + hand-rolled CRC32) ----
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    raw.set(fb.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- 5x7 bitmap font (each glyph: 7 rows of 5 chars, '1' = ink) ----
const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  b: ['10000', '10000', '11110', '10001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10000', '10000', '10000', '01110'],
  d: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  f: ['00110', '01001', '01000', '11110', '01000', '01000', '01000'],
  g: ['00000', '01111', '10001', '10001', '01111', '00001', '01110'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  j: ['00010', '00000', '00110', '00010', '00010', '10010', '01100'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  m: ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
  n: ['00000', '00000', '11110', '10001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  p: ['00000', '11110', '10001', '10001', '11110', '10000', '10000'],
  q: ['00000', '01111', '10001', '10001', '01111', '00001', '00001'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['01000', '01000', '11110', '01000', '01000', '01000', '00110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10101', '10101', '10101', '01010'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  y: ['00000', '10001', '10001', '10001', '01111', '00001', '01110'],
  z: ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00000', '01100', '00100'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '–': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '—': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '€': ['01110', '10001', '11110', '10000', '11110', '10001', '01110'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '•': ['00000', '00000', '01100', '01100', '00000', '00000', '00000'],
  '·': ['00000', '00000', '00000', '01100', '01100', '00000', '00000'],
  '×': ['00000', '10001', '01010', '00100', '01010', '10001', '00000'],
  '→': ['00000', '00100', '00010', '11111', '00010', '00100', '00000'],
  ':': ['00000', '00000', '01100', '00000', '00000', '01100', '00000'],
  ';': ['00000', '00000', '01100', '00000', '01100', '01100', '01000'],
  '"': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '°': ['01100', '10010', '10010', '01100', '00000', '00000', '00000'],
  '£': ['00111', '01000', '10000', '11110', '10000', '10000', '11111'],
};

const CHAR_W = 6; // glyph advance in font units (5 + 1 spacing)

function textWidth(s: string, scale: number, spacing = 0): number {
  if (s.length === 0) return 0;
  return s.length * CHAR_W * scale + (s.length - 1) * spacing;
}

function drawChar(x: number, y: number, ch: string, scale: number, c: number): void {
  const g = FONT[ch] ?? FONT[' ']!;
  for (let row = 0; row < 7; row++) {
    const bits = g[row]!;
    for (let col = 0; col < 5; col++) {
      if (bits[col] === '1') fillRect(x + col * scale, y + row * scale, scale, scale, c);
    }
  }
}

// Draw text at (x, y); align 'l' | 'c' | 'r' relative to x. Returns width drawn.
function drawText(x: number, y: number, s: string, scale: number, c: number, align: 'l' | 'c' | 'r' = 'l', spacing = 0): number {
  const w = textWidth(s, scale, spacing);
  let cx = x;
  if (align === 'c') cx = x - Math.floor(w / 2);
  if (align === 'r') cx = x - w;
  for (let i = 0; i < s.length; i++) {
    drawChar(cx + i * (CHAR_W * scale + spacing), y, s[i]!, scale, c);
  }
  return w;
}

// Greedy word wrap to maxW (in px). Returns lines.
function wrapText(s: string, maxW: number, scale: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const test = cur === '' ? word : cur + ' ' + word;
    if (textWidth(test, scale) <= maxW || cur === '') cur = test;
    else { lines.push(cur); cur = word; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// Draw a verification badge chip; returns width used.
function drawBadge(x: number, y: number, label: string): number {
  const bg =
    label === 'OFFICIAL' ? GREEN :
    label === 'CONFIRMED' ? BLUE :
    label === 'REPORTED' ? AMBER :
    label === 'TODAY' || label === 'VOTING TODAY' || label === 'RESULT' ? GOLD :
    RED; // CLAIM
  const fg = label === 'CLAIM' ? WHITE : NAVY;
  const w = textWidth(label, 1) + 8;
  fillRect(x, y, w, 12, bg);
  drawText(x + 4, y + 3, label, 1, fg);
  return w;
}

// Draw a day tag chip (SUN 29 / SAT 28 / FRI 27); returns width used.
function drawDayTag(x: number, y: number, tag: string): number {
  const bg = tag.startsWith('SUN') ? NAVY : tag.startsWith('SAT') ? 0x6b4a2a : 0x5a564a;
  const w = textWidth(tag, 1) + 8;
  fillRect(x, y, w, 12, bg);
  drawText(x + 4, y + 3, tag, 1, WHITE);
  return w;
}

// ---- scenes (all drawn in code, no images) ----

// Hero: a Spanish polling station on election morning — school building
// with columns, Spanish flag, ballot box, and a queue of voters.
function sceneHero(x: number, y: number, w: number, h: number): void {
  vGrad(x, y, w, h, SKY, 0xf2ecd8); // morning sky
  fillCircle(x + w - 52, y + 26, 18, 0xfff6c8); // pale sun
  fillCircle(x + w - 52, y + 26, 12, 0xfffbe0);
  // distant hills
  fillPoly([[x, y + 108], [x + 70, y + 66], [x + 140, y + 106], [x + 220, y + 70], [x + 300, y + 108], [x + w, y + 84], [x + w, y + 128], [x, y + 128]], 0x8fae7a);
  fillPoly([[x, y + 128], [x + 90, y + 92], [x + 180, y + 126], [x + 280, y + 96], [x + w, y + 124], [x + w, y + 146], [x, y + 146]], 0x6e9468);
  // ground
  fillRect(x, y + 142, w, h - 142, 0xd8c9a8);
  fillRect(x, y + 142, w, 3, 0xb8a888);
  // polling-station building (cream walls, terracotta roof, columns)
  const bx = x + 96;
  const by = y + 52;
  fillRect(bx, by, 224, 92, 0xf2e8d5);
  fillPoly([[bx - 12, by], [bx + 112, by - 26], [bx + 236, by], [bx + 236, by + 6], [bx - 12, by + 6]], 0xa63a2e);
  fillRect(bx, by + 92, 224, 4, 0x8a6f4d);
  for (const cx of [bx + 16, bx + 56, bx + 96, bx + 136, bx + 176]) {
    fillRect(cx, by + 12, 8, 80, 0xffffff);
    fillRect(cx - 2, by + 8, 12, 4, 0xffffff);
    fillRect(cx - 2, by + 88, 12, 4, 0xffffff);
  }
  // door
  fillRect(bx + 100, by + 56, 24, 36, 0x5a3a28);
  // sign over the door
  fillRect(bx + 66, by + 22, 92, 14, NAVY);
  drawText(bx + 112, by + 26, 'POLLING STATION', 1, WHITE, 'c');
  // Spanish flag on a pole
  vline(bx + 236, by - 22, 46, 0x3a3a3a);
  fillRect(bx + 238, by - 22, 30, 5, 0xc0392b);
  fillRect(bx + 238, by - 17, 30, 6, 0xf2b705);
  fillRect(bx + 238, by - 11, 30, 5, 0xc0392b);
  // ballot box in front
  fillRect(x + 40, y + 118, 34, 26, 0xffffff);
  fillRect(x + 40, y + 118, 34, 4, 0xc0392b);
  fillRect(x + 52, y + 114, 10, 4, 0x2c3e50);
  fillPoly([[x + 54, y + 102], [x + 62, y + 102], [x + 62, y + 114], [x + 54, y + 114]], 0xffffff);
  line(x + 56, y + 107, x + 58, y + 110, 0x1e7a46);
  line(x + 58, y + 110, x + 62, y + 105, 0x1e7a46);
  // queue of voters (simple figures)
  const voter = (vx: number, vy: number, c: number): void => {
    fillCircle(vx + 5, vy, 5, 0xe8c39a); // head
    fillRect(vx, vy + 6, 10, 16, c); // body
    fillRect(vx + 1, vy + 22, 3, 8, 0x2c3e50); // legs
    fillRect(vx + 6, vy + 22, 3, 8, 0x2c3e50);
  };
  voter(x + 300, y + 128, 0x2e6fb0);
  voter(x + 322, y + 128, 0xc0392b);
  voter(x + 344, y + 128, 0x2e8b57);
  voter(x + 366, y + 128, 0x6b4a8a);
  // a ballot paper in hand
  fillRect(x + 296, y + 138, 8, 10, 0xffffff);
}

// Tile scenes: each draws inside a ~100x92 box at (x, y).
function sceneDrones(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, 0x101e33);
  for (const [sx, sy] of [[12, 12], [40, 26], [70, 10], [84, 34], [26, 44], [58, 48]] as Array<[number, number]>) fillRect(x + sx, y + sy, 2, 2, 0xffffff);
  // city skyline
  fillRect(x, y + h - 26, w, 26, 0x0a1424);
  for (const [bx, bw, bh] of [[4, 14, 18], [22, 10, 24], [36, 16, 14], [56, 12, 22], [72, 14, 16]] as Array<[number, number, number]>) {
    fillRect(x + bx, y + h - 26 - bh + 8, bw, bh, 0x0a1424);
  }
  for (const [wx, wy] of [[8, 66], [26, 62], [42, 70], [60, 64], [78, 68]] as Array<[number, number]>) fillRect(x + wx, y + wy, 3, 3, 0xf2b705);
  // drones (small X silhouettes)
  const drone = (dx: number, dy: number): void => {
    line(x + dx - 5, y + dy - 3, x + dx + 5, y + dy + 3, 0xc9d4e3);
    line(x + dx + 5, y + dy - 3, x + dx - 5, y + dy + 3, 0xc9d4e3);
    fillRect(x + dx - 1, y + dy - 1, 3, 3, 0xc9d4e3);
  };
  drone(24, 22); drone(52, 14); drone(76, 26);
  // explosion bursts
  const burst = (bx: number, by: number, r: number): void => {
    fillCircle(bx, by, r, 0xf28c28);
    fillCircle(bx, by, Math.floor(r * 0.55), 0xf2b705);
    fillCircle(bx, by, Math.floor(r * 0.25), 0xfff6c8);
  };
  burst(x + 44, y + 52, 9);
  burst(x + 70, y + 40, 6);
}

function sceneOdesa(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, 0x16283f);
  for (const [sx, sy] of [[10, 10], [34, 18], [66, 8], [88, 20], [52, 28]] as Array<[number, number]>) fillRect(x + sx, y + sy, 2, 2, 0xffffff);
  // residential block
  fillRect(x + 16, y + 34, 68, 58, 0x2c3e50);
  fillRect(x + 16, y + 34, 68, 4, 0x1a2a3a);
  for (const wy of [44, 56, 68, 80]) {
    for (const wx of [24, 40, 56, 72]) fillRect(x + wx, y + wy, 8, 7, 0xf2b705);
  }
  // fire glow + smoke from a hit flat
  fillCircle(x + 62, y + 44, 10, 0xf28c28);
  fillCircle(x + 62, y + 44, 6, 0xf2b705);
  fillCircle(x + 66, y + 28, 8, 0x8a8a86);
  fillCircle(x + 70, y + 16, 6, 0x9a9a94);
  fillCircle(x + 74, y + 6, 5, 0xaaaaa2);
  // street
  fillRect(x, y + 88, w, 4, 0x0a1424);
}

function sceneKarachi(x: number, y: number, w: number, h: number): void {
  vGrad(x, y, w, h, 0xdce9f5, 0xf2f6fa);
  // collapsed building rubble
  fillPoly([[x + 6, y + 92], [x + 30, y + 52], [x + 55, y + 66], [x + 78, y + 50], [x + 96, y + 92]], 0x8a8a86);
  fillPoly([[x + 24, y + 92], [x + 42, y + 62], [x + 62, y + 92]], 0x6e6e6a);
  fillRect(x + 34, y + 68, 22, 5, 0x9a9a94);
  fillRect(x + 58, y + 76, 18, 5, 0x7a7a74);
  // crane arm
  line(x + 84, y + 10, x + 84, y + 60, 0x3a3a3a);
  line(x + 84, y + 10, x + 40, y + 26, 0x3a3a3a);
  line(x + 40, y + 26, x + 40, y + 40, 0x3a3a3a);
  fillRect(x + 80, y + 8, 8, 6, 0xf2b705);
  // rescue workers with yellow helmets
  const worker = (wx: number, wy: number): void => {
    fillCircle(wx + 4, wy, 4, 0xf2b705);
    fillRect(wx, wy + 5, 8, 12, 0xf28c28);
    fillRect(wx + 1, wy + 17, 2, 6, 0x2c3e50);
    fillRect(wx + 5, wy + 17, 2, 6, 0x2c3e50);
  };
  worker(x + 12, y + 70);
  worker(x + 66, y + 74);
  // dust
  fillCircle(x + 50, y + 48, 8, 0xd8d2c4);
  fillCircle(x + 62, y + 42, 6, 0xe2dccc);
}

function sceneHormuz(x: number, y: number, w: number, h: number): void {
  vGrad(x, y, w, h, 0xf2d8a0, 0xe8c98f);
  // sea
  fillRect(x, y + 56, w, h - 56, 0x1e5a7a);
  for (const wy of [64, 74, 84]) {
    for (let wx = 4; wx < w - 8; wx += 18) line(x + wx, y + wy, x + wx + 9, y + wy - 3, 0x7ab8d8);
  }
  // tanker
  fillRect(x + 12, y + 44, 56, 12, 0x2c3e50);
  fillRect(x + 18, y + 36, 14, 8, 0xffffff);
  fillRect(x + 52, y + 30, 6, 14, 0x8a6f4d);
  // fire + smoke on the tanker
  fillCircle(x + 44, y + 36, 8, 0xf28c28);
  fillCircle(x + 44, y + 36, 4, 0xf2b705);
  fillCircle(x + 48, y + 22, 7, 0x8a8a86);
  fillCircle(x + 52, y + 12, 5, 0x9a9a94);
  // naval mine (spiky ball) floating
  fillCircle(x + 82, y + 70, 7, 0x3a3a3a);
  for (const [mx, my] of [[82, 60], [82, 80], [72, 70], [92, 70], [75, 63], [89, 63], [75, 77], [89, 77]] as Array<[number, number]>) {
    line(x + 82, y + 70, x + mx, y + my, 0x3a3a3a);
  }
}

function sceneTaiwan(x: number, y: number, w: number, h: number): void {
  vGrad(x, y, w, h, 0xdce9f5, 0xf2f6fa);
  // island shape
  fillPoly([[x + 14, y + 78], [x + 22, y + 52], [x + 40, y + 30], [x + 62, y + 22], [x + 80, y + 40], [x + 84, y + 66], [x + 66, y + 84], [x + 34, y + 88]], 0x3e7a4e);
  // ballot box
  fillRect(x + 30, y + 44, 40, 32, 0xffffff);
  fillRect(x + 30, y + 44, 40, 4, 0xc0392b);
  fillRect(x + 42, y + 40, 16, 4, 0x2c3e50);
  // ballot paper going in
  fillPoly([[x + 44, y + 22], [x + 58, y + 22], [x + 58, y + 42], [x + 44, y + 42]], 0xffffff);
  line(x + 48, y + 30, x + 54, y + 36, 0x2ecc71);
  line(x + 54, y + 36, x + 62, y + 26, 0x2ecc71);
  // small flag (red field, blue canton, white sun)
  fillRect(x + 66, y + 8, 24, 16, 0xc0392b);
  fillRect(x + 66, y + 8, 12, 8, 0x1f3a93);
  fillCircle(x + 72, y + 12, 3, 0xffffff);
}

function sceneSwiss(x: number, y: number, w: number, h: number): void {
  vGrad(x, y, w, h, 0xdce9f5, 0xf2f6fa);
  // mountains with snow caps
  fillPoly([[x, y + 70], [x + 25, y + 30], [x + 50, y + 70], [x + 75, y + 38], [x + 100, y + 70], [x + 100, y + 92], [x, y + 92]], 0x6e8fa8);
  fillPoly([[x + 20, y + 40], [x + 25, y + 30], [x + 30, y + 40], [x + 27, y + 43], [x + 23, y + 43]], 0xffffff);
  fillPoly([[x + 70, y + 48], [x + 75, y + 38], [x + 80, y + 48], [x + 77, y + 51], [x + 73, y + 51]], 0xffffff);
  // ballot box
  fillRect(x + 30, y + 58, 40, 28, 0xffffff);
  fillRect(x + 30, y + 58, 40, 4, 0xc0392b);
  fillRect(x + 42, y + 54, 16, 4, 0x2c3e50);
  // Swiss flag (red square, white cross)
  fillRect(x + 72, y + 52, 20, 20, 0xc0392b);
  fillRect(x + 80, y + 56, 4, 12, 0xffffff);
  fillRect(x + 76, y + 60, 12, 4, 0xffffff);
}

function sceneNetanyahu(x: number, y: number, w: number, h: number): void {
  vGrad(x, y, w, h, 0xdce9f5, 0xf2f6fa);
  // Israeli flag behind (white, blue stripes)
  fillRect(x + 8, y + 8, 84, 30, 0xffffff);
  fillRect(x + 8, y + 12, 84, 4, 0x1f5fa8);
  fillRect(x + 8, y + 30, 84, 4, 0x1f5fa8);
  // two figures shaking hands
  const figure = (fx: number, c: number): void => {
    fillCircle(fx + 7, y + 52, 6, 0xe8c39a);
    fillRect(fx, y + 59, 14, 22, c);
    fillRect(fx + 2, y + 81, 4, 11, 0x2c3e50);
    fillRect(fx + 8, y + 81, 4, 11, 0x2c3e50);
  };
  figure(x + 20, 0x2c3e50);
  figure(x + 62, 0x5a5a5a);
  // joined hands
  fillRect(x + 34, y + 66, 28, 5, 0xe8c39a);
  fillCircle(x + 48, y + 68, 4, 0xe8c39a);
}

function sceneLongMarch(x: number, y: number, w: number, h: number): void {
  vGrad(x, y, w, h, 0x9fc4e8, 0xd8ecf6);
  fillCircle(x + 80, y + 14, 9, 0xfff6c8);
  // launch pad
  fillRect(x + 30, y + 78, 40, 6, 0x5a5a5a);
  fillRect(x + 34, y + 84, 4, 8, 0x5a5a5a);
  fillRect(x + 62, y + 84, 4, 8, 0x5a5a5a);
  // rocket body
  fillRect(x + 44, y + 24, 12, 54, 0xffffff);
  fillPoly([[x + 44, y + 24], [x + 50, y + 12], [x + 56, y + 24]], 0xc0392b);
  fillRect(x + 44, y + 40, 12, 4, 0xc0392b);
  // fins
  fillPoly([[x + 44, y + 78], [x + 38, y + 88], [x + 44, y + 88]], 0xc0392b);
  fillPoly([[x + 56, y + 78], [x + 62, y + 88], [x + 56, y + 88]], 0xc0392b);
  // flame + smoke
  fillPoly([[x + 46, y + 88], [x + 50, y + 78], [x + 54, y + 88]], 0xf28c28);
  fillCircle(x + 30, y + 88, 6, 0xd8d2c4);
  fillCircle(x + 70, y + 90, 7, 0xe2dccc);
  fillCircle(x + 22, y + 90, 5, 0xe2dccc);
}

function sceneIranPower(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, 0x1a2436);
  for (const [sx, sy] of [[10, 10], [34, 16], [66, 8], [88, 18], [52, 24]] as Array<[number, number]>) fillRect(x + sx, y + sy, 2, 2, 0xffffff);
  // dark skyline, most windows out
  fillRect(x + 8, y + 52, 14, 40, 0x0a1424);
  fillRect(x + 28, y + 40, 16, 52, 0x0a1424);
  fillRect(x + 50, y + 58, 14, 34, 0x0a1424);
  fillRect(x + 70, y + 46, 14, 46, 0x0a1424);
  // a few lit windows
  for (const [wx, wy] of [[12, 60], [32, 52], [74, 56], [36, 70]] as Array<[number, number]>) fillRect(x + wx, y + wy, 3, 4, 0xf2b705);
  // power pylon
  line(x + 88, y + 92, x + 88, y + 40, 0x3a3a3a);
  line(x + 88, y + 40, x + 78, y + 56, 0x3a3a3a);
  line(x + 88, y + 40, x + 98, y + 56, 0x3a3a3a);
  line(x + 80, y + 52, x + 96, y + 52, 0x3a3a3a);
  // candle flame in front (light in the dark)
  fillRect(x + 40, y + 82, 8, 10, 0xffffff);
  fillPoly([[x + 44, y + 74], [x + 48, y + 82], [x + 40, y + 82]], 0xf2b705);
  fillCircle(x + 44, y + 78, 3, 0xfff6c8);
}

// ---- world map (simplified equirectangular, lon -170..190, lat 75..-55) ----
const MAP_X = 8;
const MAP_Y = 680;
const MAP_W = 292;
const MAP_H = 208;
const LON0 = -170;
const LAT0 = 75;

function mapXY(lon: number, lat: number): [number, number] {
  const x = MAP_X + ((lon - LON0) / 360) * MAP_W;
  const y = MAP_Y + ((LAT0 - lat) / 130) * MAP_H;
  return [Math.round(x), Math.round(y)];
}

const CONTINENTS: Array<Array<[number, number]>> = [
  // North America
  [[-168, 66], [-140, 70], [-110, 72], [-95, 80], [-70, 72], [-55, 52], [-60, 45], [-70, 42], [-75, 35], [-81, 26], [-90, 20], [-97, 16], [-92, 14], [-83, 9], [-79, 9], [-83, 10], [-90, 14], [-97, 16], [-105, 20], [-112, 26], [-120, 34], [-124, 42], [-125, 49], [-135, 58], [-155, 58], [-165, 60]],
  // South America
  [[-80, 9], [-70, 11], [-62, 9], [-52, 5], [-50, 0], [-44, -3], [-35, -8], [-38, -15], [-40, -22], [-48, -27], [-52, -33], [-58, -38], [-65, -41], [-68, -50], [-70, -54], [-73, -44], [-73, -37], [-70, -30], [-70, -18], [-77, -12], [-80, -5], [-81, 1]],
  // Europe
  [[-10, 37], [-9, 43], [-2, 44], [-4, 48], [0, 50], [5, 53], [8, 57], [10, 58], [12, 56], [18, 56], [21, 55], [24, 58], [28, 62], [30, 70], [35, 68], [40, 67], [44, 66], [45, 62], [42, 58], [40, 52], [38, 47], [35, 45], [30, 46], [28, 44], [25, 40], [23, 36], [20, 39], [15, 44], [12, 44], [8, 44], [3, 42], [0, 38]],
  // Africa
  [[-17, 15], [-16, 20], [-15, 27], [-10, 30], [-6, 34], [0, 36], [10, 37], [15, 32], [20, 32], [25, 31], [30, 31], [33, 28], [35, 23], [37, 18], [39, 15], [43, 11], [46, 11], [51, 11], [50, 5], [48, 0], [42, -4], [40, -10], [38, -15], [35, -20], [33, -25], [30, -30], [26, -34], [20, -35], [16, -30], [14, -25], [12, -18], [12, -10], [10, -5], [9, 4], [4, 6], [-4, 5], [-8, 4], [-13, 8], [-17, 12]],
  // Asia
  [[35, 42], [38, 44], [41, 46], [45, 48], [48, 50], [50, 52], [55, 55], [60, 58], [65, 60], [68, 66], [70, 68], [75, 72], [85, 75], [95, 76], [105, 77], [115, 74], [125, 73], [135, 72], [145, 72], [155, 70], [162, 66], [170, 66], [178, 65], [178, 62], [170, 60], [162, 58], [158, 52], [155, 50], [150, 45], [145, 42], [140, 40], [135, 35], [130, 33], [127, 30], [124, 28], [122, 25], [120, 22], [115, 20], [110, 18], [108, 12], [105, 9], [102, 8], [100, 6], [98, 10], [95, 16], [92, 21], [90, 22], [88, 22], [86, 20], [83, 18], [80, 15], [80, 8], [77, 8], [75, 12], [73, 18], [70, 22], [66, 25], [62, 25], [58, 26], [55, 27], [52, 28], [50, 30], [48, 30], [46, 32], [44, 36], [42, 38], [40, 40], [38, 41], [36, 42]],
  // Australia
  [[113, -22], [114, -28], [115, -33], [118, -35], [124, -33], [129, -32], [132, -32], [135, -35], [137, -35], [140, -38], [145, -38], [150, -37], [153, -32], [153, -27], [151, -24], [149, -20], [146, -19], [144, -15], [142, -11], [140, -11], [137, -12], [135, -12], [132, -12], [130, -13], [127, -14], [124, -15], [122, -17], [119, -20], [116, -21], [114, -22]],
];

// Pins: [lon, lat, number] — 1 hero (Spain), 2-10 the nine tiles in order.
function drawMap(): void {
  fillRect(MAP_X, MAP_Y, MAP_W, MAP_H, SEA);
  // graticule
  for (let gx = MAP_X + 36; gx < MAP_X + MAP_W; gx += 36) vline(gx, MAP_Y, MAP_H, 0xbfd2de);
  for (let gy = MAP_Y + 26; gy < MAP_Y + MAP_H; gy += 26) hline(MAP_X, gy, MAP_W, 0xbfd2de);
  for (const cont of CONTINENTS) {
    const pts = cont.map(([lo, la]) => mapXY(lo, la));
    fillPoly(pts, LAND);
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i]!;
      const [x2, y2] = pts[(i + 1) % pts.length]!;
      line(x1, y1, x2, y2, LAND_LN);
    }
  }
  const pins: Array<[number, number, string, number, number]> = [
    [-3, 40, '1', 0, 0], // Spain (hero)
    [32, 50, '2', 0, 0], // Ukraine drones
    [30, 46, '3', -12, 18], // Odesa — nudged down-left (leader line)
    [67, 25, '4', 0, 0], // Karachi
    [57, 26, '5', -2, 16], // Hormuz — nudged (leader line)
    [121, 24, '6', 0, 0], // Taiwan
    [8, 47, '7', 0, 0], // Switzerland
    [35, 31, '8', 0, 0], // Israel
    [112, 38, '9', 0, 0], // Taiyuan
    [51, 35, '10', 0, 0], // Iran
  ];
  for (const [lo, la, n, ox, oy] of pins) {
    const [px, py] = mapXY(lo, la);
    const qx = px + ox;
    const qy = py + oy;
    if (qx !== px || qy !== py) line(px, py, qx, qy, NAVY);
    const r = n.length > 1 ? 8 : 7;
    fillCircle(qx, qy, r, GOLD);
    circleOutline(qx, qy, r, NAVY);
    drawText(qx, qy - 3, n, 1, NAVY, 'c');
  }
}

// ---- content (verified facts from the research brief; no invented numbers) ----

const STATS: Array<[string, string, string]> = [
  ['38.7M', 'SPANIARDS', 'VOTE TODAY'],
  ['140 / 101', 'DRONES', 'LAUNCHED / DOWNED'],
  ['15', 'KARACHI', 'TOLL'],
  ['7,434,677', 'TAIWAN', 'YES VOTES'],
  ['683rd', 'LONG MARCH', 'FLIGHT'],
  ['M6.7', 'KAMCHATKA', 'QUAKE'],
];

type Tile = {
  head: string;
  sub1: string;
  sub2: string;
  badge: string;
  src: string;
  day: string;
  band: number;
  scene: (x: number, y: number, w: number, h: number) => void;
};

const TILES: Tile[] = [
  { head: '140 DRONES FIRED', sub1: '101 downed; strikes at 27 sites', sub2: 'Overnight barrage, to 07:30', badge: 'OFFICIAL', src: 'UKR AIR FORCE', day: 'SUN 29', band: 0xd97b06, scene: sceneDrones },
  { head: 'ODESA FLAT HIT', sub1: '1 killed, 5 hurt overnight', sub2: 'Homes, a farm, warehouses hit', badge: 'CONFIRMED', src: 'ODESA ADMIN', day: 'SUN 29', band: 0xb3271e, scene: sceneOdesa },
  { head: 'KARACHI TOLL RISES TO 15', sub1: '2 more bodies found in rubble', sub2: 'Collapse was Wed; 2 still missing', badge: 'OFFICIAL', src: 'AFP', day: 'SUN 29', band: 0x9c6b30, scene: sceneKarachi },
  { head: 'IRAN: TANKER HITS MINE', sub1: 'Iran says tanker caught fire', sub2: 'No name, flag or casualties given', badge: 'CLAIM', src: 'IRAN NAVY', day: 'SAT 28', band: 0x5a6b7a, scene: sceneHormuz },
  { head: 'TAIWAN: KMT 11, DPP 10', sub1: 'Nuclear vote passes: 7.43m yes', sub2: 'Count finalised Sunday 00:14 UTC', badge: 'CONFIRMED', src: 'FOCUS TAIWAN', day: 'SUN 29', band: 0x1f5fa8, scene: sceneTaiwan },
  { head: 'SWISS VOTE ON ARMS SALES', sub1: '49% for, 48% against in polls', sub2: 'Ukraine still blocked from arms', badge: 'TODAY', src: 'REUTERS', day: 'SUN 29', band: 0x1e7a46, scene: sceneSwiss },
  { head: 'NETANYAHU MEETS RIVAL TODAY', sub1: 'Unity offer: Eisenkot first as PM', sub2: '24 hours to prove it is serious', badge: 'TODAY', src: 'CNN · REUTERS', day: 'SUN 29', band: 0xb8860b, scene: sceneNetanyahu },
  { head: 'LONG MARCH 6C LIFTS 4 SATS', sub1: '683rd Long March flight; new pad', sub2: 'Launched 10:53 WIB from Taiyuan', badge: 'CONFIRMED', src: 'XINHUA', day: 'SUN 29', band: 0x2e5a8a, scene: sceneLongMarch },
  { head: 'IRAN POWER CUTS BEGIN', sub1: '2 hours a day as gas runs short', sub2: 'Rial at record low; inflation 88.7%', badge: 'CONFIRMED', src: 'BNE', day: 'SUN 29', band: 0x7a3b6e, scene: sceneIranPower },
];

// 27 one-line briefs, region-grouped, each with a day tag (from the brief).
const BRIEF_COLS: Array<[string, Array<[string, string]>]> = [
  ['EUROPE & MIDDLE EAST', [
    ['SUN', 'OPEC+: Q1 FREEZE IN PRINCIPLE'],
    ['SUN', 'DAVIS CUP FINAL UNDER WAY'],
    ['SUN', 'GAZA: 4 KILLED SAT, TOLL 1,580'],
    ['SUN', 'UK BENEFIT SITES STILL OFFLINE'],
    ['FRI', 'FRANCE: Q3 GDP -0.2%, 3RD FALL'],
    ['SAT', 'IRAN RIAL NEAR 3M PER DOLLAR'],
    ['SUN', 'KUWAIT SUMMONS IRAN ENVOY'],
    ['SAT', 'ALGERIA VOTES; TURNOUT 34.5%'],
    ['SUN', 'ESTONIA SHUTS 5 BORDER POSTS'],
  ]],
  ['ASIA & PACIFIC', [
    ['SUN', 'CYGNUS LAUNCHED: 4,990 KG UP'],
    ['SUN', 'KAMCHATKA M6.7, NO DAMAGE'],
    ['SUN', 'GYEONGJU FIRE CONTAINED, 7 HRS'],
    ['SUN', 'BRISBANE CRASH: 4 TEENS KILLED'],
    ['SUN', 'WILSON: 1ST ELECTED WOMAN PREMIER'],
    ['SAT', 'MYANMAR TOLL 60+; 21 AT WEDDING'],
    ['SUN', 'MARSA VIRGO FREED; 19 SAFE'],
    ['SAT', 'USSF-380 SCRUBBED; MON WINDOW'],
    ['SUN', 'THAILAND FLOODS HIT 6.8M'],
  ]],
  ['AMERICAS · SPORT · MARKETS', [
    ['SUN', 'QATAR GP: RUSSELL POLE, 23:00'],
    ['FRI', 'MARKETS: S&P +1.6%, GOLD $3,669'],
    ['SUN', 'BTC UNDER $60K; FEAR AT 10'],
    ['FRI', 'OPENAI COUNTERSUES APPLE'],
    ['SUN', 'POLLS SPLIT: CIS ALONE PSOE 1ST'],
    ['SUN', 'SWISS ARMS EXPORTS +43% IN 2025'],
    ['SUN', 'MOTOGP VALENCIA FINALE TONIGHT'],
    ['SUN', 'MAN CITY VS ARSENAL TONIGHT'],
    ['SUN', 'SPAIN: EXIT POLLS MON 02:00'],
  ]],
];

// ---- layout ----

function masthead(): void {
  fillRect(0, 0, W, 104, NAVY);
  drawText(512, 10, 'THE WORLD TODAY', 2, GOLD_LT, 'c', 2);
  drawText(512, 34, 'SUNDAY 29 NOVEMBER 2026', 4, WHITE, 'c');
  fillRect(8, 78, 1008, 2, GOLD);
  drawText(8, 86, 'REPORTS THROUGH 16:00 UTC', 1, GREY_NV);
  drawText(512, 86, '37 STORIES · 10 REGIONS · 9 FIELDS', 1, WHITE, 'c');
  drawText(1016, 86, 'LATE EDITION', 1, GREY_NV, 'r');
}

function statStrip(): void {
  const cellW = 170;
  for (let i = 0; i < STATS.length; i++) {
    const cx = 8 + i * cellW + cellW / 2;
    const [num, l1, l2] = STATS[i]!;
    drawText(cx, 110, num, 3, NAVY, 'c');
    drawText(cx, 133, l1, 1, INK, 'c');
    drawText(cx, 142, l2, 1, GREY, 'c');
    if (i > 0) vline(8 + i * cellW, 108, 40, LINE);
  }
  hline(8, 150, 1008, NAVY);
  hline(8, 152, 1008, GOLD);
}

function hero(): void {
  // Left: polling-station scene.
  sceneHero(8, 156, 416, 166);
  fillRect(8, 156, 416, 1, NAVY);
  fillRect(8, 321, 416, 1, NAVY);
  // Right: navy panel with headline, sub and poll bar chart.
  const px = 432;
  const pw = 584;
  fillRect(px, 156, pw, 166, NAVY);
  fillRect(px, 156, pw, 2, GOLD);
  drawText(px + 16, 164, 'SPAIN · SNAP GENERAL ELECTION', 1, GOLD_LT);
  drawBadge(px + pw - 16 - (textWidth('VOTING TODAY', 1) + 8), 162, 'VOTING TODAY');
  drawText(px + 16, 180, 'SPAIN VOTES', 5, WHITE);
  drawText(px + 16, 220, '38.7M TO DECIDE', 3, GOLD_LT);
  drawText(px + 16, 246, 'PP ahead but needs Vox for 176; result due overnight.', 1, GREY_NV);
  drawText(px + 16, 256, '45.7% by 14:00 — record at that hour; polls close 20:00 CET.', 1, GREY_NV);
  // Poll bar chart (final pre-election polls, El Pais average 24 Nov).
  drawText(px + 16, 272, 'FINAL PRE-ELECTION POLLS — EL PAIS AVG, 24 NOV', 1, GOLD_LT);
  const bars: Array<[string, number, number]> = [
    ['PP', 31.4, 0x3d9be9],
    ['PSOE', 29.1, 0xc0392b],
    ['VOX', 17.9, 0x2ecc71],
  ];
  const barX = px + 16 + 34;
  const barMax = 400;
  bars.forEach(([label, val, col], i) => {
    const by = 286 + i * 12;
    drawText(px + 16, by + 1, label, 1, WHITE);
    const bw = Math.round((val / 31.4) * barMax);
    fillRect(barX, by, bw, 9, col);
    drawText(barX + bw + 6, by + 1, `${val}%`, 1, WHITE);
  });
}

function tiles(): void {
  const xs = [8, 348, 688];
  const ys = [328, 440, 552];
  for (let i = 0; i < 9; i++) {
    const tx = xs[i % 3]!;
    const ty = ys[Math.floor(i / 3)]!;
    const t = TILES[i]!;
    fillRect(tx, ty, 328, 108, PAPER2);
    fillRect(tx, ty, 328, 4, t.band);
    hline(tx, ty + 107, 328, LINE);
    t.scene(tx + 4, ty + 8, 100, 92);
    vline(tx + 108, ty + 8, 92, LINE);
    const x = tx + 116;
    const headLines = wrapText(t.head, 204, 2);
    headLines.slice(0, 2).forEach((ln, j) => drawText(x, ty + 10 + j * 16, ln, 2, INK));
    drawText(x, ty + 48, t.sub1, 1, GREY);
    drawText(x, ty + 57, t.sub2, 1, GREY);
    const bw = drawBadge(x, ty + 86, t.badge);
    drawText(x + bw + 6, ty + 89, t.src, 1, GREY_LT);
    const tw = textWidth(t.day, 1) + 8;
    drawDayTag(tx + 328 - 8 - tw, ty + 86, t.day);
  }
}

function bottomSection(): void {
  drawText(8, 666, 'WHERE IT HAPPENED', 1, NAVY);
  drawText(316, 664, 'ALSO ON SUNDAY 29 NOVEMBER', 2, INK);
  drawMap();
  const colX = [316, 548, 780];
  for (let c = 0; c < 3; c++) {
    const [title, items] = BRIEF_COLS[c]!;
    const bx = colX[c]!;
    drawText(bx, 682, title, 1, NAVY);
    hline(bx, 692, 228, LINE);
    for (let r = 0; r < items.length; r++) {
      const [tag, text] = items[r]!;
      const by = 698 + r * 21;
      const tagC = tag === 'SUN' ? NAVY : tag === 'SAT' ? RED : GREY;
      drawText(bx, by, tag, 1, tagC);
      drawText(bx + 24, by, text, 1, INK);
    }
  }
}

function timelineStrip(): void {
  hline(8, 894, 1008, NAVY);
  drawText(8, 900, 'UTC TIMELINE:', 1, NAVY);
  drawText(96, 900, '03:53 LONG MARCH · OVERNIGHT DRONE FIGURES · 13:00 OPEC+ MEETS · 14:00 DAVIS CUP · 15:47 CYGNUS LAUNCHES · 16:00 QATAR GP', 1, INK);
  hline(8, 912, 1008, GOLD);
}

function dateCheck(): void {
  fillRect(8, 918, 1008, 60, NAVY);
  drawText(16, 924, 'DATE CHECK', 2, GOLD_LT);
  const rows: Array<[string, string]> = [
    ['SAT 28 NOV — LEFT OUT: ', 'Kunar school blast · Libertadores final · LA M5.0 quake · Macy\'s parade · USAF breach'],
    ['SUN 29 NOV — INCLUDED: ', 'Spain votes · Taiwan count finalised · Cygnus launched · OPEC+ agreed in principle · Karachi toll 15'],
    ['STILL OPEN — NOT YET KNOWN: ', 'Spain result · Davis Cup champion · Qatar GP winner · OPEC+ communique wording'],
  ];
  rows.forEach(([pre, rest], i) => {
    const ry = 942 + i * 12;
    const pw = drawText(16, ry, pre, 1, GOLD_LT);
    drawText(16 + pw, ry, rest, 1, WHITE);
  });
}

function footer(): void {
  drawText(512, 986, 'Sources: Reuters · AP · AFP · CNN · BBC · Al Jazeera · El Pais · Le Monde · Focus Taiwan · AAP · ABC · Xinhua · Spaceflight Now · USGS · BNE IntelliNews', 1, GREY, 'c');
  drawText(512, 998, 'Named outlets only. Every item dated to its day by its own article text. Nothing merged or reworded. Claims labelled CLAIM.', 1, GREY_LT, 'c');
}

function main(): void {
  fillRect(0, 0, W, H, PAPER);
  masthead();
  statStrip();
  hero();
  tiles();
  bottomSection();
  timelineStrip();
  dateCheck();
  footer();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const png = encodePNG();
  writeFileSync(join(outDir, 'entry.png'), png);
  console.error(`wrote entry.png: ${png.length} bytes, ${W}x${H}`);
}

main();
