import { cellColor } from './view.mjs';

// Dependency-free PNG export of a real exposure frame. Same 468x290 grid and
// palette as the on-screen canvas, so exported light maps match the bench view.
const WIDTH = 468, HEIGHT = 290;
const BACKGROUND = [29, 39, 42];
const BORDER = [130, 150, 140];

async function deflate(bytes) {
  if (globalThis.CompressionStream) {
    const body = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(body).arrayBuffer());
  }
  const { deflateSync } = await import('node:zlib');
  return new Uint8Array(deflateSync(bytes));
}

function join(chunks) {
  const total = chunks.reduce((n, chunk) => n + chunk.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
  return out;
}

const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const head = new TextEncoder().encode(type);
  const body = new Uint8Array(4 + data.length);
  body.set(head, 0);
  body.set(data, 4);
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(body, 4);
  view.setUint32(8 + data.length, crc32(body));
  return out;
}

export async function framePng(frame) {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  const set = (x, y, [r, g, b]) => {
    const p = (y * WIDTH + x) * 4;
    pixels[p] = r; pixels[p + 1] = g; pixels[p + 2] = b; pixels[p + 3] = 255;
  };
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) set(x, y, BACKGROUND);
  for (let i = 0; i < 8; i++) {
    const x0 = 25 + 107 * (i % 4), y0 = 50 + 105 * Math.floor(i / 4);
    const rgb = cellColor(frame, i);
    for (let y = y0; y < y0 + 94; y++) for (let x = x0; x < x0 + 97; x++) set(x, y, rgb);
    for (let x = x0; x < x0 + 97; x++) { set(x, y0, BORDER); set(x, y0 + 93, BORDER); }
    for (let y = y0; y < y0 + 94; y++) { set(x0, y, BORDER); set(x0 + 96, y, BORDER); }
  }
  const stride = WIDTH * 4 + 1;
  const raw = new Uint8Array(HEIGHT * stride);
  for (let y = 0; y < HEIGHT; y++) {
    raw[y * stride] = 0;
    raw.set(pixels.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4), y * stride + 1);
  }
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, WIDTH); view.setUint32(4, HEIGHT);
  ihdr[8] = 8; ihdr[9] = 6;
  return join([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', await deflate(raw)),
    chunk('IEND', new Uint8Array(0)),
  ]);
}
