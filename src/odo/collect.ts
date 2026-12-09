// Collects odometer-related evidence from any OBD-II (CAN or legacy) vehicle through an ELM327.
import { Elm } from '../core/elm';
import { bitmapPids } from '../core/obd';
import { toHex } from '../core/isotp';

export type Evidence = {
  at: string;
  adapter: string;
  protocol: string;
  vin?: string;
  modelYear?: number;
  responders: string[];
  supported: Record<string, number[]>;
  odometerA6: { ecu: string; km: number }[];
  distSinceClear: { ecu: string; km: number }[];
  distWithMil: { ecu: string; km: number }[];
  timeSinceClearMin: { ecu: string; min: number }[];
  warmups: { ecu: string; n: number }[];
  runtime: { ecu: string; totalSec: number; idleSec: number | null }[];
  ignition: { ecu: string; ignCycles: number; obdCond: number; source: string }[];
  freeze: { ecu: string; pid: string; km: number }[];
  raw: Record<string, string>;
  errors: string[];
};

export type Step = 'connect' | 'pids' | 'vin' | 'odometer' | 'counters' | 'runtime' | 'freeze' | 'done';

const u32 = (d: Uint8Array, i: number) => ((d[i] << 24) >>> 0) + (d[i + 1] << 16) + (d[i + 2] << 8) + d[i + 3];
const u16 = (d: Uint8Array, i: number) => (d[i] << 8) + d[i + 1];
const h2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

const YEAR_CODES = 'ABCDEFGHJKLMNPRSTVWXY123456789';
export function modelYearFromVin(vin: string | undefined, nowYear = new Date().getFullYear()): number | undefined {
  if (!vin || vin.length !== 17) return undefined;
  const idx = YEAR_CODES.indexOf(vin[9].toUpperCase());
  if (idx < 0) return undefined;
  let best: number | undefined;
  for (const base of [1980, 2010, 2040]) {
    const y = base + idx;
    if (y <= nowYear + 1) best = y;
  }
  return best;
}

export async function collectEvidence(elm: Elm, onStep: (s: Step) => void = () => {}): Promise<Evidence> {
  const ev: Evidence = {
    at: new Date().toISOString(),
    adapter: elm.info.version,
    protocol: elm.info.protocol,
    responders: [],
    supported: {},
    odometerA6: [],
    distSinceClear: [],
    distWithMil: [],
    timeSinceClearMin: [],
    warmups: [],
    runtime: [],
    ignition: [],
    freeze: [],
    raw: {},
    errors: [],
  };
  const req = async (p: string, t = 5000) => {
    try {
      const r = await elm.request(p, t);
      for (const [h, m] of Object.entries(r.msgs)) ev.raw[`${p}@${h}`] = toHex(m);
      if (r.error && r.error !== 'NO DATA') ev.errors.push(`${p}: ${r.error}`);
      return r.msgs;
    } catch (e) {
      ev.errors.push(`${p}: ${e instanceof Error ? e.message : String(e)}`);
      return {};
    }
  };

  await elm.broadcast();

  // 1. Supported Mode 01 PIDs per ECU (up to 0xE0 so that A6 is covered)
  onStep('pids');
  for (let base = 0; base <= 0xe0; base += 0x20) {
    const msgs = await req('01' + h2(base));
    let more = false;
    for (const [h, m] of Object.entries(msgs)) {
      if (m.length >= 6 && m[0] === 0x41 && m[1] === base) {
        const p = bitmapPids(base, m.slice(2, 6));
        ev.supported[h] = [...(ev.supported[h] || []), ...p];
        if (p.includes(base + 0x20)) more = true;
      }
    }
    if (!more) break;
  }
  ev.responders = Object.keys(ev.supported).sort();
  const anySupports = (pid: number) => ev.responders.some((h) => ev.supported[h].includes(pid));
  const read01 = async (pid: number) => {
    const out: { ecu: string; d: Uint8Array }[] = [];
    if (!anySupports(pid)) return out;
    const msgs = await req('01' + h2(pid));
    for (const [h, m] of Object.entries(msgs)) if (m.length >= 3 && m[0] === 0x41 && m[1] === pid) out.push({ ecu: h, d: m.slice(2) });
    return out;
  };

  // 2. VIN
  onStep('vin');
  const vinMsgs = await req('0902', 8000);
  for (const m of Object.values(vinMsgs)) {
    if (m[0] === 0x49 && m[1] === 0x02) {
      const s = String.fromCharCode(...Array.from(m.slice(2)).filter((c) => c >= 0x30 && c <= 0x5a)).replace(/[^A-HJ-NPR-Z0-9]/g, '');
      if (s.length >= 17) ev.vin = s.slice(-17);
    }
  }
  ev.modelYear = modelYearFromVin(ev.vin);

  // 3. Odometer (PID A6, 0.1 km) and distance counters
  onStep('odometer');
  for (const { ecu, d } of await read01(0xa6)) if (d.length >= 4) ev.odometerA6.push({ ecu, km: Math.round(u32(d, 0) / 10) });
  for (const { ecu, d } of await read01(0x31)) if (d.length >= 2) ev.distSinceClear.push({ ecu, km: u16(d, 0) });
  for (const { ecu, d } of await read01(0x21)) if (d.length >= 2) ev.distWithMil.push({ ecu, km: u16(d, 0) });
  for (const { ecu, d } of await read01(0x4e)) if (d.length >= 2) ev.timeSinceClearMin.push({ ecu, min: u16(d, 0) });
  for (const { ecu, d } of await read01(0x30)) if (d.length >= 1) ev.warmups.push({ ecu, n: d[0] });

  // 4. Ignition cycle counters from in-use performance tracking (Mode 09 08 spark / 0B diesel)
  onStep('counters');
  for (const info of ['08', '0B']) {
    const msgs = await req('09' + info, 8000);
    for (const [h, m] of Object.entries(msgs)) {
      if (m[0] !== 0x49 || m[1] !== parseInt(info, 16)) continue;
      let body = m.slice(2);
      if (body.length % 2 === 1) body = body.slice(1); // CAN: NODI count byte
      if (body.length >= 4) {
        const obdCond = u16(body, 0), ign = u16(body, 2);
        if (ign > 0 && !ev.ignition.some((x) => x.ecu === h)) ev.ignition.push({ ecu: h, ignCycles: ign, obdCond, source: '09' + info });
      }
    }
  }

  // 5. Engine run time (PID 7F, seconds)
  onStep('runtime');
  for (const { ecu, d } of await read01(0x7f)) {
    if (d.length >= 13) {
      const total = (d[0] & 0x01) || d[0] === 0 ? u32(d, 1) : 0;
      const idle = d[0] & 0x02 ? u32(d, 5) : null;
      if (total > 0) ev.runtime.push({ ecu, totalSec: total, idleSec: idle });
    }
  }

  // 6. Freeze frame copies of distance values (stored at the moment a fault happened)
  onStep('freeze');
  const ff = await req('020000');
  const ffSup: Record<string, number[]> = {};
  for (const [h, m] of Object.entries(ff)) if (m[0] === 0x42 && m.length >= 7) ffSup[h] = bitmapPids(0, m.slice(3, 7));
  if (Object.keys(ffSup).length) {
    for (const pid of [0x31, 0x21, 0xa6]) {
      const msgs = await req('02' + h2(pid) + '00');
      for (const [h, m] of Object.entries(msgs)) {
        if (m[0] !== 0x42 || m[1] !== pid) continue;
        const d = m.slice(3);
        const km = pid === 0xa6 ? (d.length >= 4 ? Math.round(u32(d, 0) / 10) : NaN) : d.length >= 2 ? u16(d, 0) : NaN;
        if (!isNaN(km) && km > 0) ev.freeze.push({ ecu: h, pid: h2(pid), km });
      }
    }
  }
  onStep('done');
  return ev;
}
