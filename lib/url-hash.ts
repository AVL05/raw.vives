/**
 * The anchor a URL fragment names, or null when it is not valid percent-encoding
 * (`#%`, `#%FF`). The browser keeps such a fragment as typed, but decoding it
 * throws, here and inside Next's router, and takes the whole page down.
 */
export function decodeHash(hash: string): string | null {
  try {
    return decodeURIComponent(hash.replace(/^#/, ""));
  } catch {
    return null;
  }
}
