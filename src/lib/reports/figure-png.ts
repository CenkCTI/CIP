import { inflateSync, deflateSync } from "node:zlib";
import { figuresSchema, type Figure } from "./visuals";
// Accept only non-interlaced 8-bit RGB/RGBA. Rebuild the PNG, dropping ancillary
// chunks (EXIF, ICC, text, APNG). No filesystem path or URL is ever decoded.
const magic = Buffer.from("89504e470d0a1a0a", "hex");
const crcTable = Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let n = 0; n < 8; n++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc(b: Buffer) {
  let c = -1;
  for (const byte of b) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length);
  out.write(type, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, -4)), out.length - 4);
  return out;
}
export function cleanPng(value: string) {
  if (!value.startsWith("data:image/png;base64,") || value.length > 1100000)
    throw Error("Invalid image.");
  const buf = Buffer.from(value.slice(22), "base64");
  if (buf.toString("base64") !== value.slice(22))
    throw Error("Noncanonical PNG encoding.");
  if (!buf.subarray(0, 8).equals(magic) || buf.length < 57)
    throw Error("PNG required.");
  let offset = 8,
    head: Buffer | undefined,
    done = false,
    count = 0;
  const parts: Buffer[] = [];
  while (offset + 12 <= buf.length) {
    const size = buf.readUInt32BE(offset),
      end = offset + 8 + size;
    if (
      end + 4 > buf.length ||
      ++count > 512 ||
      crc(buf.subarray(offset + 4, end)) !== buf.readUInt32BE(end)
    )
      throw Error("Invalid PNG chunk.");
    const type = buf.toString("latin1", offset + 4, offset + 8),
      data = buf.subarray(offset + 8, end);
    offset = end + 4;
    if (type === "IHDR" && !head && count === 1 && size === 13) head = data;
    else if (type === "IDAT" && head) parts.push(data);
    else if (type === "IEND" && !size) {
      done = true;
      break;
    } else if (!/^[a-z][A-Za-z]{3}$/.test(type) || type === "acTL")
      throw Error("Unsupported PNG.");
  }
  if (!done || offset !== buf.length || !head || !parts.length)
    throw Error("Incomplete PNG.");
  const w = head.readUInt32BE(0),
    h = head.readUInt32BE(4);
  if (
    !w ||
    !h ||
    w > 2400 ||
    h > 2400 ||
    w * h > 3000000 ||
    head[8] !== 8 ||
    ![2, 6].includes(head[9]) ||
    head[10] ||
    head[11] ||
    head[12]
  )
    throw Error("Unsupported dimensions or encoding.");
  const stride = 1 + w * (head[9] === 6 ? 4 : 3);
  const bytes = inflateSync(Buffer.concat(parts), {
    maxOutputLength: stride * h,
  });
  if (bytes.length !== stride * h) throw Error("Invalid PNG dimensions.");
  for (let i = 0; i < bytes.length; i += stride)
    if (bytes[i] > 4) throw Error("Invalid PNG filter.");
  const safe = Buffer.concat([
    magic,
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(bytes)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return "data:image/png;base64," + safe.toString("base64");
}
export function validatedFigures(input: unknown): Figure[] {
  const list = figuresSchema.parse(input ?? []);
  if (JSON.stringify(list).length > 4000000)
    throw Error("Attachment limit exceeded.");
  return figuresSchema.parse(
    list.map((x) => ({ ...x, data: cleanPng(x.data) })),
  );
}

// A corrupt draft attachment must not lock an analyst out of the text editor.
export function readFigures(input: unknown) {
  try {
    return { figures: validatedFigures(input), invalid: false };
  } catch {
    return { figures: [], invalid: true };
  }
}
