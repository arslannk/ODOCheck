// Standard OBD-II definitions (SAE J1979) used by the app.

export type PidDef = {
  pid: number;
  name: string;
  short: string;
  unit: string;
  min?: number;
  max?: number;
  decode: (d: Uint8Array) => number;
};

const ab = (d: Uint8Array) => 256 * d[0] + d[1];
const pct = (x: number) => Math.round((x * 1000) / 255) / 10;
const r1 = (x: number) => Math.round(x * 10) / 10;

export const MODE01: PidDef[] = [
  { pid: 0x04, name: 'Calculated engine load', short: 'Load', unit: '%', min: 0, max: 100, decode: (d) => pct(d[0]) },
  { pid: 0x05, name: 'Coolant temperature', short: 'Coolant', unit: '°C', min: -40, max: 130, decode: (d) => d[0] - 40 },
  { pid: 0x06, name: 'Short term fuel trim B1', short: 'STFT', unit: '%', min: -25, max: 25, decode: (d) => r1(((d[0] - 128) * 100) / 128) },
  { pid: 0x07, name: 'Long term fuel trim B1', short: 'LTFT', unit: '%', min: -25, max: 25, decode: (d) => r1(((d[0] - 128) * 100) / 128) },
  { pid: 0x0b, name: 'Intake manifold pressure', short: 'MAP', unit: 'kPa', min: 0, max: 110, decode: (d) => d[0] },
  { pid: 0x0c, name: 'Engine RPM', short: 'RPM', unit: 'rpm', min: 0, max: 6000, decode: (d) => Math.round(ab(d) / 4) },
  { pid: 0x0d, name: 'Vehicle speed', short: 'Speed', unit: 'km/h', min: 0, max: 200, decode: (d) => d[0] },
  { pid: 0x0e, name: 'Ignition timing advance', short: 'Timing', unit: '°', min: -20, max: 50, decode: (d) => d[0] / 2 - 64 },
  { pid: 0x0f, name: 'Intake air temperature', short: 'IAT', unit: '°C', min: -40, max: 90, decode: (d) => d[0] - 40 },
  { pid: 0x10, name: 'Mass air flow', short: 'MAF', unit: 'g/s', min: 0, max: 150, decode: (d) => r1(ab(d) / 100) },
  { pid: 0x11, name: 'Throttle position', short: 'Throttle', unit: '%', min: 0, max: 100, decode: (d) => pct(d[0]) },
  { pid: 0x1f, name: 'Run time since start', short: 'Run time', unit: 's', decode: (d) => ab(d) },
  { pid: 0x21, name: 'Distance with MIL on', short: 'MIL dist', unit: 'km', decode: (d) => ab(d) },
  { pid: 0x2e, name: 'Commanded EVAP purge', short: 'Purge', unit: '%', decode: (d) => pct(d[0]) },
  { pid: 0x2f, name: 'Fuel tank level', short: 'Fuel', unit: '%', min: 0, max: 100, decode: (d) => pct(d[0]) },
  { pid: 0x30, name: 'Warm-ups since codes cleared', short: 'Warm-ups', unit: '', decode: (d) => d[0] },
  { pid: 0x31, name: 'Distance since codes cleared', short: 'Dist clr', unit: 'km', decode: (d) => ab(d) },
  { pid: 0x33, name: 'Barometric pressure', short: 'Baro', unit: 'kPa', decode: (d) => d[0] },
  { pid: 0x3c, name: 'Catalyst temp B1S1', short: 'Cat temp', unit: '°C', min: 0, max: 900, decode: (d) => r1(ab(d) / 10 - 40) },
  { pid: 0x42, name: 'Control module voltage', short: 'ECU V', unit: 'V', min: 10, max: 16, decode: (d) => Math.round(ab(d)) / 1000 },
  { pid: 0x43, name: 'Absolute load', short: 'Abs load', unit: '%', decode: (d) => pct(ab(d)) },
  { pid: 0x44, name: 'Commanded lambda', short: 'Cmd λ', unit: 'λ', decode: (d) => Math.round((ab(d) * 2 * 10000) / 65536) / 10000 },
  { pid: 0x45, name: 'Relative throttle', short: 'Rel thr', unit: '%', decode: (d) => pct(d[0]) },
  { pid: 0x46, name: 'Ambient air temperature', short: 'Ambient', unit: '°C', min: -10, max: 60, decode: (d) => d[0] - 40 },
  { pid: 0x47, name: 'Absolute throttle B', short: 'Thr B', unit: '%', decode: (d) => pct(d[0]) },
  { pid: 0x49, name: 'Accelerator pedal D', short: 'Pedal D', unit: '%', min: 0, max: 100, decode: (d) => pct(d[0]) },
  { pid: 0x4a, name: 'Accelerator pedal E', short: 'Pedal E', unit: '%', decode: (d) => pct(d[0]) },
  { pid: 0x4c, name: 'Commanded throttle actuator', short: 'Thr cmd', unit: '%', decode: (d) => pct(d[0]) },
  { pid: 0x4d, name: 'Time run with MIL on', short: 'MIL time', unit: 'min', decode: (d) => ab(d) },
  { pid: 0x4e, name: 'Time since codes cleared', short: 'Time clr', unit: 'min', decode: (d) => ab(d) },
  { pid: 0x5b, name: 'Hybrid battery remaining life', short: 'HV life', unit: '%', min: 0, max: 100, decode: (d) => pct(d[0]) },
  { pid: 0x5c, name: 'Engine oil temperature', short: 'Oil', unit: '°C', min: -40, max: 150, decode: (d) => d[0] - 40 },
  { pid: 0x5e, name: 'Engine fuel rate', short: 'Fuel rate', unit: 'L/h', min: 0, max: 20, decode: (d) => r1(ab(d) / 20) },
  { pid: 0x15, name: 'O2 sensor B1S2 voltage', short: 'O2 S2', unit: 'V', min: 0, max: 1.1, decode: (d) => d[0] / 200 },
  { pid: 0x24, name: 'A/F sensor B1S1 lambda', short: 'AF λ', unit: 'λ', decode: (d) => Math.round((ab(d) * 2 * 10000) / 65536) / 10000 },
  { pid: 0x34, name: 'A/F sensor B1S1 lambda', short: 'AF λ', unit: 'λ', decode: (d) => Math.round((ab(d) * 2 * 10000) / 65536) / 10000 },
];

export const PID_MAP: Record<number, PidDef> = Object.fromEntries(MODE01.map((p) => [p.pid, p]));

/** Default gauges for a Camry HEV, used when supported */
export const DEFAULT_LIVE = [0x0c, 0x0d, 0x05, 0x04, 0x0e, 0x06, 0x07, 0x10, 0x0f, 0x42, 0x5b, 0x11];

export function bitmapPids(base: number, four: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < 32; i++) if (four[i >> 3] & (0x80 >> (i & 7))) out.push(base + i + 1);
  return out;
}

export function decodeDtcs(body: Uint8Array): string[] {
  let b = body;
  if (b.length % 2 === 1) b = b.slice(1); // CAN: leading count byte
  const out: string[] = [];
  for (let i = 0; i + 1 < b.length; i += 2) {
    const a = b[i], c = b[i + 1];
    if (a === 0 && c === 0) continue;
    out.push('PCBU'[a >> 6] + ((a >> 4) & 3) + (a & 0xf).toString(16).toUpperCase() + c.toString(16).toUpperCase().padStart(2, '0'));
  }
  return out;
}

export function monitorStatus(d: Uint8Array) {
  return { mil: (d[0] & 0x80) !== 0, count: d[0] & 0x7f };
}
