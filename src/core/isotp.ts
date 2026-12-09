// ISO-TP reassembly of ELM327 output (headers ON, spaces OFF, CAF ON)

const HEX = /^[0-9A-F]+$/;

export type Frames = Record<string, Uint8Array[]>;

export function hexToBytes(h: string): Uint8Array {
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
}

export function toHex(b: Uint8Array | number[], sep = ''): string {
  return Array.from(b, (x) => x.toString(16).toUpperCase().padStart(2, '0')).join(sep);
}

export function reassemble(frames: Uint8Array[]): Uint8Array[] {
  const msgs: Uint8Array[] = [];
  let cur: number[] | null = null;
  let need = 0;
  for (const f of frames) {
    if (!f.length) continue;
    const t = f[0] >> 4;
    if (t === 0) {
      const len = f[0] & 0x0f;
      msgs.push(f.slice(1, 1 + len));
      cur = null;
    } else if (t === 1 && f.length >= 2) {
      need = ((f[0] & 0x0f) << 8) | f[1];
      cur = Array.from(f.slice(2));
      if (cur.length >= need) {
        msgs.push(Uint8Array.from(cur.slice(0, need)));
        cur = null;
      }
    } else if (t === 2 && cur) {
      cur.push(...Array.from(f.slice(1)));
      if (cur.length >= need) {
        msgs.push(Uint8Array.from(cur.slice(0, need)));
        cur = null;
      }
    }
  }
  if (cur && cur.length) msgs.push(Uint8Array.from(cur));
  return msgs;
}

/** Lines from the adapter -> { responseHeader: [messages] } */
export function parseFrames(lines: string[], headerLen = 3, ext = false): Record<string, Uint8Array[]> {
  const groups: Frames = {};
  for (const ln of lines) {
    const s = ln.replace(/\s/g, '').toUpperCase();
    if (!s || !HEX.test(s) || s.length < headerLen + 2) continue;
    const hdr = s.slice(0, headerLen);
    const data = s.slice(headerLen);
    if (data.length % 2) continue;
    let b = hexToBytes(data);
    if (ext) b = b.slice(1);
    (groups[hdr] ||= []).push(b);
  }
  const out: Record<string, Uint8Array[]> = {};
  for (const h of Object.keys(groups)) out[h] = reassemble(groups[h]);
  return out;
}
