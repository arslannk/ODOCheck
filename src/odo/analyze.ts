// Turns collected evidence + user input into a transparent risk assessment.
import type { Evidence } from './collect';

export type Level = 'ok' | 'info' | 'warn' | 'bad';
export type Finding = { id: string; level: Level; weight: number; params: Record<string, string | number> };
export type Verdict = 'low' | 'medium' | 'high' | 'inconclusive';

export type WearLevel = 0 | 1 | 2; // none / light / heavy
export const WEAR_ITEMS = ['steering', 'seat', 'pedals', 'gearKnob', 'buttons', 'carpet'] as const;
export type WearItem = (typeof WEAR_ITEMS)[number];

export type UserInput = {
  claimed: number; // dashboard reading as entered
  unit: 'km' | 'mi';
  serviceRecordsKm: number[]; // highest km seen on stickers / invoices / online history (already in km)
  wear: Partial<Record<WearItem, WearLevel>>;
  nowYear?: number;
};

export type Report = {
  verdict: Verdict;
  claimedKm: number;
  findings: Finding[];
  strongChecks: number; // how many electronic cross-checks were available
};

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const MI = 1.609344;

export function analyze(ev: Evidence, input: UserInput): Report {
  const claimedKm = input.unit === 'mi' ? input.claimed * MI : input.claimed;
  const f: Finding[] = [];
  const tol = Math.max(1000, claimedKm * 0.05);
  let strong = 0;

  // 1. ECU odometer (PID A6)
  if (ev.odometerA6.length) {
    strong++;
    const ecuKm = Math.max(...ev.odometerA6.map((x) => x.km));
    const diff = ecuKm - claimedKm;
    const p = { ecuKm: fmt(ecuKm), claimed: fmt(claimedKm), diff: fmt(Math.abs(diff)) };
    if (diff > tol) f.push({ id: 'odo_ecu_higher', level: 'bad', weight: 10, params: p });
    else if (diff < -tol) f.push({ id: 'odo_ecu_lower', level: 'warn', weight: 1, params: p });
    else f.push({ id: 'odo_match', level: 'ok', weight: 0, params: p });
  } else f.push({ id: 'odo_not_supported', level: 'info', weight: 0, params: {} });

  // 2. Distance since codes cleared (PID 31) cannot exceed the real total
  if (ev.distSinceClear.length) {
    strong++;
    const d = Math.max(...ev.distSinceClear.map((x) => x.km));
    const p = { km: fmt(d), claimed: fmt(claimedKm) };
    if (d >= 65535 && claimedKm < 65535) f.push({ id: 'dist_clear_saturated', level: 'bad', weight: 10, params: p });
    else if (d > claimedKm + 100) f.push({ id: 'dist_clear_exceeds', level: 'bad', weight: 10, params: p });
    else f.push({ id: 'dist_clear_ok', level: 'ok', weight: 0, params: p });
  }
  if (ev.distWithMil.length) {
    const d = Math.max(...ev.distWithMil.map((x) => x.km));
    if (d > claimedKm + 100) f.push({ id: 'dist_mil_exceeds', level: 'bad', weight: 10, params: { km: fmt(d), claimed: fmt(claimedKm) } });
  }

  // 3. Freeze frame copies
  for (const x of ev.freeze) {
    if (x.km > claimedKm + 100) f.push({ id: 'freeze_exceeds', level: 'bad', weight: 10, params: { km: fmt(x.km), pid: x.pid, ecu: x.ecu, claimed: fmt(claimedKm) } });
  }

  // 4. Ignition cycles vs distance
  if (ev.ignition.length) {
    strong++;
    const ign = Math.max(...ev.ignition.map((x) => x.ignCycles));
    if (ign >= 65535) {
      f.push({ id: 'ign_saturated', level: claimedKm < 200000 ? 'warn' : 'info', weight: claimedKm < 200000 ? 2 : 0, params: { ign: fmt(ign) } });
    } else {
      const kpc = claimedKm / ign;
      const p = { ign: fmt(ign), kpc: kpc.toFixed(1), claimed: fmt(claimedKm), lo: fmt(ign * 8), hi: fmt(ign * 20) };
      if (ign < 50) f.push({ id: 'ign_low_count', level: 'info', weight: 0, params: p });
      else if (kpc < 3) f.push({ id: 'ign_ratio_very_low', level: 'warn', weight: 3, params: p });
      else if (kpc < 5) f.push({ id: 'ign_ratio_low', level: 'warn', weight: 1, params: p });
      else if (kpc < 8) f.push({ id: 'ign_below_typical', level: 'warn', weight: 1, params: p });
      else f.push({ id: 'ign_ratio_ok', level: 'ok', weight: 0, params: p });
    }
  }

  // 5. Engine running hours vs distance
  if (ev.runtime.length) {
    const sec = Math.max(...ev.runtime.map((x) => x.totalSec));
    const hours = sec / 3600;
    if (hours >= 20) {
      strong++;
      const avg = claimedKm / hours;
      const p = { hours: fmt(hours), avg: avg.toFixed(1), claimed: fmt(claimedKm), lo: fmt(hours * 20), hi: fmt(hours * 45) };
      if (avg < 10) f.push({ id: 'runtime_very_low_speed', level: 'warn', weight: 3, params: p });
      else if (avg < 15) f.push({ id: 'runtime_low_speed', level: 'warn', weight: 1, params: p });
      else if (avg < 20) f.push({ id: 'runtime_below_typical', level: 'warn', weight: 1, params: p });
      else f.push({ id: 'runtime_ok', level: 'ok', weight: 0, params: p });
    }
  }

  // 6. Service records / online history
  const maxRec = input.serviceRecordsKm.length ? Math.max(...input.serviceRecordsKm) : 0;
  if (maxRec > claimedKm + 100) f.push({ id: 'records_exceed', level: 'bad', weight: 10, params: { km: fmt(maxRec), claimed: fmt(claimedKm) } });
  else if (maxRec > 0) f.push({ id: 'records_ok', level: 'ok', weight: 0, params: { km: fmt(maxRec) } });

  // 7. Age of the car
  const nowYear = input.nowYear ?? new Date().getFullYear();
  if (ev.modelYear) {
    const age = Math.max(0.5, nowYear - ev.modelYear + 0.5);
    const perYear = claimedKm / age;
    const p = { year: ev.modelYear, perYear: fmt(perYear) };
    if (age >= 3 && perYear < 6000) f.push({ id: 'age_low_usage', level: 'warn', weight: 1, params: p });
    else f.push({ id: 'age_usage', level: 'info', weight: 0, params: p });
  }

  // 8. Physical wear vs claimed distance
  const wearVals = Object.values(input.wear).filter((v): v is WearLevel => v !== undefined);
  if (wearVals.length) {
    const score = wearVals.reduce<number>((a, b) => a + b, 0);
    const heavy = wearVals.filter((v) => v === 2).length;
    const p = { score, heavy, claimed: fmt(claimedKm) };
    if (claimedKm < 80000 && (score >= 6 || heavy >= 3)) f.push({ id: 'wear_high', level: 'warn', weight: 2, params: p });
    else if (claimedKm < 120000 && (score >= 8 || heavy >= 4)) f.push({ id: 'wear_high', level: 'warn', weight: 2, params: p });
    else if (claimedKm < 60000 && score >= 4) f.push({ id: 'wear_some', level: 'warn', weight: 1, params: p });
    else f.push({ id: 'wear_ok', level: 'ok', weight: 0, params: p });
  }

  // Verdict
  const hasBad = f.some((x) => x.level === 'bad');
  const warnWeight = f.filter((x) => x.level === 'warn').reduce((a, b) => a + b.weight, 0);
  let verdict: Verdict;
  if (hasBad) verdict = 'high';
  else if (warnWeight >= 2) verdict = 'medium';
  else if (strong === 0 && maxRec === 0) verdict = 'inconclusive';
  else verdict = 'low';
  if (strong === 0) f.push({ id: 'limited_data', level: 'info', weight: 0, params: {} });

  const order: Record<Level, number> = { bad: 0, warn: 1, ok: 2, info: 3 };
  f.sort((a, b) => order[a.level] - order[b.level] || b.weight - a.weight);
  return { verdict, claimedKm: Math.round(claimedKm), findings: f, strongChecks: strong };
}
