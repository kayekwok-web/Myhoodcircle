export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
/** Largest side we accept before resizing; guards against decompression bombs. */
export const AVATAR_MAX_SIDE = 4096;
export const AVATAR_SIZE = 256;
export const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type AvatarType = (typeof AVATAR_TYPES)[number];

/** The type named by the file's own first bytes, never by its name or header. */
export function sniffImageType(b: Uint8Array): AvatarType | null {
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return "image/png";
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

const u32be = (b: Uint8Array, o: number) =>
  ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u16be = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const u24le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);

/** Pixel size read from the header, or null if it can't be parsed. */
export function imageSize(
  b: Uint8Array,
  type: AvatarType,
): { width: number; height: number } | null {
  if (type === "image/png") {
    if (b.length < 24) return null;
    return { width: u32be(b, 16), height: u32be(b, 20) };
  }
  if (type === "image/jpeg") {
    let o = 2;
    while (o + 9 < b.length) {
      if (b[o] !== 0xff) return null;
      const marker = b[o + 1];
      if (marker === 0xff) {
        o += 1;
        continue;
      }
      const isSof =
        marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { height: u16be(b, o + 5), width: u16be(b, o + 7) };
      if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        o += 2;
        continue;
      }
      o += 2 + u16be(b, o + 2);
    }
    return null;
  }
  if (b.length < 30) return null;
  const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
  if (chunk === "VP8X") return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
  if (chunk === "VP8 ") return { width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
  if (chunk === "VP8L" && b[20] === 0x2f) {
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

export type AvatarCheck =
  | { ok: true; type: AvatarType }
  | { ok: false; error: string };

/** Content type and magic bytes must agree; SVG and everything else is refused. */
export function checkAvatarUpload(declaredType: string, bytes: Uint8Array): AvatarCheck {
  if (!(AVATAR_TYPES as readonly string[]).includes(declaredType)) {
    return { ok: false, error: "Use a PNG, JPEG or WebP image." };
  }
  if (bytes.length === 0) return { ok: false, error: "That file is empty." };
  if (bytes.length > AVATAR_MAX_BYTES) {
    return { ok: false, error: "That image is too large. The limit is 2 MB." };
  }
  const sniffed = sniffImageType(bytes);
  if (!sniffed || sniffed !== declaredType) {
    return { ok: false, error: "That file isn't a valid PNG, JPEG or WebP image." };
  }
  const size = imageSize(bytes, sniffed);
  if (!size || size.width < 1 || size.height < 1) {
    return { ok: false, error: "That image couldn't be read." };
  }
  if (size.width > AVATAR_MAX_SIDE || size.height > AVATAR_MAX_SIDE) {
    return { ok: false, error: `That image is too big. Use one up to ${AVATAR_MAX_SIDE} pixels wide or tall.` };
  }
  return { ok: true, type: sniffed };
}
