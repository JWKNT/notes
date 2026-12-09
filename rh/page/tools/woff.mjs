import { deflateSync } from 'node:zlib';

// A font file wrapped as WOFF: the same tables, each compressed. Browsers read it as the same font.
export function woff(font) {
  const count = font.readUInt16BE(4);
  const tables = [];
  for (let i = 0; i < count; i++) {
    const at = 12 + 16 * i;
    const offset = font.readUInt32BE(at + 8), length = font.readUInt32BE(at + 12);
    const raw = font.subarray(offset, offset + length);
    const packed = deflateSync(raw, { level: 9 });
    tables.push({ tag: font.subarray(at, at + 4), checksum: font.readUInt32BE(at + 4), length, data: packed.length < length ? packed : raw });
  }
  const pad = n => (n + 3) & ~3;
  const head = Buffer.alloc(44 + 20 * count);
  let offset = head.length;
  let sfntSize = 12 + 16 * count;
  const parts = [head];
  tables.forEach((table, i) => {
    const at = 44 + 20 * i;
    table.tag.copy(head, at);
    head.writeUInt32BE(offset, at + 4);
    head.writeUInt32BE(table.data.length, at + 8);
    head.writeUInt32BE(table.length, at + 12);
    head.writeUInt32BE(table.checksum, at + 16);
    parts.push(table.data, Buffer.alloc(pad(table.data.length) - table.data.length));
    offset += pad(table.data.length);
    sfntSize += pad(table.length);
  });
  head.write('wOFF', 0, 'latin1');
  font.copy(head, 4, 0, 4);
  head.writeUInt32BE(offset, 8);
  head.writeUInt16BE(count, 12);
  head.writeUInt32BE(sfntSize, 16);
  head.writeUInt16BE(1, 20);
  return Buffer.concat(parts);
}
